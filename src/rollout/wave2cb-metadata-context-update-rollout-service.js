import crypto from "node:crypto";
import { nowIso } from "../authority/common.js";
import { CorrelationPersistenceStore } from "./correlation-persistence-store.js";
import { getWave2cbOperation } from "./wave2cb-context-update-capabilities.js";
import {
  digestContextMetadataPatch,
  digestContextSnapshot,
  validateContextMetadataUpdateEnvelope,
  validateMetadataUpdatePatch
} from "./wave2cb-context-update-envelope.js";

function futureIso(minutes) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function toSubject(principal) {
  return {
    principalId: principal.principalId,
    issuer: principal.issuer,
    type: principal.type
  };
}

function stableHash(payload) {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function requiresApprovalForClassification(classification) {
  return classification === "confidential" || classification === "restricted";
}

export class Wave2cbMetadataContextUpdateRolloutService {
  constructor(options = {}) {
    if (!options.securityAuthority) {
      throw new Error("securityAuthority is required.");
    }
    this.securityAuthority = options.securityAuthority;
    this.correlationStore =
      options.correlationStore ??
      new CorrelationPersistenceStore({
        storagePath: options.correlationStoragePath
      });
    this.contexts = new Map();
  }

  seedContext(record) {
    const snapshot = clone(record.snapshot ?? {});
    const entry = this.#seedHistoryEntry(snapshot);
    this.contexts.set(record.resourceId, {
      resourceId: record.resourceId,
      ownerId: record.ownerId,
      creatorId: record.creatorId ?? record.ownerId,
      classification: record.classification ?? "internal",
      lifecycleState: record.lifecycleState ?? "Draft",
      currentVersion: record.version ?? 1,
      delegates: Array.isArray(record.delegates) ? clone(record.delegates) : [],
      versions: new Map([[record.version ?? 1, { ...snapshot, version: record.version ?? 1, updatedAt: nowIso() }]]),
      history: [entry]
    });
  }

  createMetadataUpdateEnvelope(input) {
    const operation = getWave2cbOperation("context.update.metadata");
    const contextRecord = this.contexts.get(input.resourceId);
    if (!contextRecord) {
      throw new Error("Context does not exist.");
    }

    const patchValidation = validateMetadataUpdatePatch(input.metadataPatch);
    if (!patchValidation.valid) {
      this.#recordEnvelopeDenial(input, patchValidation.errors.join("; "));
      throw new Error(`Metadata update patch validation failed: ${patchValidation.errors.join("; ")}`);
    }

    const correlationId = input.correlationId ?? `wave2cb-${Date.now()}`;
    const requestDigest = input.requestDigest ?? digestContextMetadataPatch(input.requestPayload ?? input.metadataPatch);
    const baseVersion = input.baseVersion;
    const baseSnapshot = contextRecord.versions.get(baseVersion);
    if (!baseSnapshot) {
      throw new Error("Base version does not exist for context metadata update.");
    }
    const baseDigest = input.baseDigest ?? digestContextSnapshot(baseSnapshot);
    const machineId = input.machineId ?? "maestro-shell";
    const requiresApproval = requiresApprovalForClassification(contextRecord.classification);
    const subject = toSubject(input.principal);
    const authorizationRequest = {
      contractVersion: "1.0.0",
      subject,
      resource: input.resourceId,
      action: operation.operationType,
      capability: operation.capability,
      scope: {
        resourcePath: input.resourceId,
        machineId,
        ownerId: contextRecord.ownerId,
        version: baseVersion,
        operationType: operation.operationType,
        patchFields: patchValidation.allowedFields
      },
      reason: "Phase 0U metadata-only context update envelope issuance.",
      correlationId,
      requestedAt: nowIso(),
      extensions: {
        requiresApproval
      }
    };

    const decision = this.securityAuthority.authorize(input.principal, authorizationRequest);
    if (decision.outcome === "denied") {
      throw new Error(`Authorization denied: ${decision.reason}`);
    }

    if (decision.outcome === "conditional") {
      if (!input.approvalArtifact) {
        throw new Error("Approval artifact is required for this metadata update request.");
      }
      const approvalValidation = this.securityAuthority.validateApproval(input.approvalArtifact, {
        expectedDigest: input.approvalArtifact.digest,
        expectedIssuer: input.approvalArtifact.issuingAuthority
      });
      if (!approvalValidation.valid) {
        throw new Error(`Approval validation failed: ${approvalValidation.reason}`);
      }
    }

    const forceExpiredGrant = input.forceExpiredGrant === true;
    const issuedAt = forceExpiredGrant ? futureIso(-20) : nowIso();
    const expiresAt = forceExpiredGrant ? futureIso(-5) : futureIso(20);
    const grant = this.securityAuthority.issueGrant({
      contractVersion: "1.0.0",
      issuer: "capability-authority",
      subject,
      resource: input.resourceId,
      capability: operation.capability,
      scope: authorizationRequest.scope,
      issuedAt,
      expiresAt
    });

    const envelope = {
      principal: clone(input.principal),
      ownerId: contextRecord.ownerId,
      resourceId: input.resourceId,
      baseVersion,
      expectedVersion: baseVersion + 1,
      targetOperation: operation.operationType,
      grantId: grant.grantId,
      correlationId,
      requestDigest,
      baseDigest,
      patchFields: patchValidation.allowedFields,
      machineId,
      authorityReferences: {
        authorizationRequestId: authorizationRequest.correlationId,
        policyReferences: decision.policyReferences
      }
    };
    this.#recordCorrelation("envelope.issued", envelope, {
      operation: operation.operationType
    });
    return envelope;
  }

  updateContextMetadata(input) {
    const envelope = this.#validateEnvelopeAndGrant(input.envelope, input.machineId);
    const record = this.contexts.get(envelope.resourceId);
    if (!record) {
      return this.#denyUpdate(envelope, "Context does not exist.");
    }
    if (record.lifecycleState !== "Draft") {
      return this.#denyUpdate(envelope, "Only Draft contexts may be updated.");
    }
    if (!this.#isHistoryChainValid(record.history)) {
      return this.#denyUpdate(envelope, "Lineage integrity validation failed.");
    }
    if (record.currentVersion !== envelope.baseVersion) {
      return this.#denyUpdate(
        envelope,
        `Stale metadata update detected: expected ${record.currentVersion}, received ${envelope.baseVersion}.`
      );
    }

    const currentSnapshot = record.versions.get(record.currentVersion);
    const currentDigest = digestContextSnapshot(currentSnapshot);
    if (currentDigest.value !== envelope.baseDigest.value) {
      return this.#denyUpdate(envelope, "Base digest mismatch.");
    }

    const actorRoleResult = this.#resolveActorRole(record, envelope, input.metadataPatch);
    if (!actorRoleResult.allowed) {
      return this.#denyUpdate(envelope, actorRoleResult.reason);
    }

    const patchValidation = validateMetadataUpdatePatch(input.metadataPatch);
    if (!patchValidation.valid) {
      return this.#denyUpdate(envelope, patchValidation.errors.join("; "));
    }

    const previousVersion = record.currentVersion;
    const previousSnapshot = clone(record.versions.get(previousVersion));
    const nextVersion = previousVersion + 1;
    const nextSnapshot = this.#applyMetadataPatch(previousSnapshot, input.metadataPatch);
    nextSnapshot.version = nextVersion;
    nextSnapshot.updatedAt = nowIso();
    record.versions.set(nextVersion, nextSnapshot);
    record.currentVersion = nextVersion;
    const historyEntry = this.#buildHistoryEntry(
      record.history[record.history.length - 1],
      envelope,
      previousVersion,
      nextVersion,
      {
        restoreVersion: previousVersion,
        snapshot: previousSnapshot
      }
    );
    record.history.push(historyEntry);
    this.contexts.set(envelope.resourceId, record);
    this.#recordUpdateAudit(envelope, "success", {
      modifierId: envelope.principal.principalId,
      modifierRole: actorRoleResult.role,
      fromVersion: previousVersion,
      toVersion: nextVersion,
      mutationResult: "updated",
      rollbackLineage: this.#toRollbackLineage(historyEntry)
    });
    return {
      allowed: true,
      resourceId: envelope.resourceId,
      version: nextVersion,
      rollbackMetadata: historyEntry.rollbackMetadata
    };
  }

  getContext(resourceId) {
    const record = this.contexts.get(resourceId);
    if (!record) {
      return null;
    }
    const snapshot = record.versions.get(record.currentVersion);
    return {
      resourceId: record.resourceId,
      ownerId: record.ownerId,
      creatorId: record.creatorId,
      classification: record.classification,
      lifecycleState: record.lifecycleState,
      version: record.currentVersion,
      delegates: clone(record.delegates),
      snapshot: clone(snapshot),
      history: record.history.map((entry) => clone(entry))
    };
  }

  getCorrelationRecords(filter = {}) {
    return this.correlationStore.query(filter);
  }

  #applyMetadataPatch(snapshot, metadataPatch) {
    const next = clone(snapshot);
    if (Object.prototype.hasOwnProperty.call(metadataPatch, "contextName")) {
      next.contextName = metadataPatch.contextName;
    }
    if (Object.prototype.hasOwnProperty.call(metadataPatch, "freshnessTimestamp")) {
      next.freshnessTimestamp = metadataPatch.freshnessTimestamp;
    }
    if (metadataPatch.document && Object.prototype.hasOwnProperty.call(metadataPatch.document, "pageNumber")) {
      next.document = next.document ?? {};
      next.document.pageNumber = metadataPatch.document.pageNumber;
    }
    return next;
  }

  #resolveActorRole(record, envelope, metadataPatch) {
    if (envelope.ownerId !== record.ownerId) {
      return { allowed: false, reason: "Owner mismatch." };
    }

    const actorId = envelope.principal.principalId;
    if (actorId === record.ownerId) {
      return { allowed: true, role: "owner" };
    }

    const fields = validateMetadataUpdatePatch(metadataPatch).allowedFields;
    const delegate = (record.delegates ?? []).find((entry) => entry.principalId === actorId);
    if (!delegate) {
      return { allowed: false, reason: "Unauthorized principal for metadata update." };
    }
    if (delegate.active !== true) {
      return { allowed: false, reason: "Delegated principal is inactive." };
    }
    if (delegate.role !== "maintainer" && delegate.role !== "delegate") {
      return { allowed: false, reason: "Delegated principal role is not permitted for metadata update." };
    }
    if (delegate.metadataUpdate !== true) {
      return { allowed: false, reason: "Delegated principal lacks metadata update permission." };
    }
    const allowedFields = Array.isArray(delegate.allowedFields) ? delegate.allowedFields : [];
    for (const field of fields) {
      if (!allowedFields.includes(field)) {
        return { allowed: false, reason: `Delegated principal cannot modify field '${field}'.` };
      }
    }
    return { allowed: true, role: delegate.role };
  }

  #validateEnvelopeAndGrant(envelope, machineId) {
    const validation = validateContextMetadataUpdateEnvelope(envelope);
    if (!validation.valid) {
      throw new Error(`Context metadata update envelope validation failed: ${validation.errors.join("; ")}`);
    }
    if (envelope.targetOperation !== "context.update.metadata") {
      throw new Error("Context metadata update envelope target operation mismatch.");
    }

    const operation = getWave2cbOperation("context.update.metadata");
    const grantValidation = this.securityAuthority.validateGrant(envelope.grantId, {
      subjectPrincipalId: envelope.principal.principalId,
      resource: envelope.resourceId,
      capability: operation.capability
    });
    if (!grantValidation.valid) {
      throw new Error(`Grant validation failed: ${grantValidation.reason}`);
    }

    const scope = grantValidation.grant.scope ?? {};
    if (scope.ownerId !== envelope.ownerId) {
      throw new Error("Grant scope ownerId mismatch.");
    }
    if (scope.version !== envelope.baseVersion) {
      throw new Error("Grant scope version mismatch.");
    }
    if (scope.operationType !== envelope.targetOperation) {
      throw new Error("Grant scope operationType mismatch.");
    }
    const scopePatchFields = Array.isArray(scope.patchFields) ? scope.patchFields : [];
    for (const field of envelope.patchFields) {
      if (!scopePatchFields.includes(field)) {
        throw new Error(`Grant scope patch field mismatch for '${field}'.`);
      }
    }
    const effectiveMachine = machineId ?? envelope.machineId ?? "maestro-shell";
    if (scope.machineId && scope.machineId !== effectiveMachine) {
      throw new Error("Grant machine scope mismatch.");
    }
    return envelope;
  }

  #recordEnvelopeDenial(input, reason) {
    const principal = input.principal ?? { principalId: "unknown", issuer: "unknown", type: "unknown" };
    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who: toSubject(principal),
      what: "wave2cb.context.update.metadata.envelope.denied",
      when: nowIso(),
      where: "wave2cb-metadata-context-update-rollout-service",
      why: reason,
      outcome: "denied",
      correlationId: input.correlationId ?? null,
      details: {
        resourceId: input.resourceId ?? null,
        reason
      }
    });
  }

  #denyUpdate(envelope, reason) {
    this.#recordUpdateAudit(envelope, "denied", {
      modifierId: envelope.principal.principalId,
      modifierRole: "unknown",
      mutationResult: "denied",
      reason
    });
    return {
      allowed: false,
      reason
    };
  }

  #recordUpdateAudit(envelope, outcome, details) {
    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who: toSubject(envelope.principal),
      what: outcome === "success" ? "wave2cb.context.update.metadata.allowed" : "wave2cb.context.update.metadata.denied",
      when: nowIso(),
      where: "wave2cb-metadata-context-update-rollout-service",
      why: details.reason ?? "Context metadata update processed by authority.",
      outcome,
      correlationId: envelope.correlationId,
      details: {
        ownerId: envelope.ownerId,
        modifierId: details.modifierId,
        modifierRole: details.modifierRole,
        grantId: envelope.grantId,
        digest: envelope.requestDigest,
        baseDigest: envelope.baseDigest,
        correlationId: envelope.correlationId,
        resourceId: envelope.resourceId,
        targetOperation: envelope.targetOperation,
        fromVersion: details.fromVersion ?? null,
        toVersion: details.toVersion ?? null,
        baseVersion: envelope.baseVersion,
        expectedVersion: envelope.expectedVersion,
        authorityReferences: envelope.authorityReferences,
        patchFields: envelope.patchFields,
        mutationResult: details.mutationResult,
        rollbackLineage: details.rollbackLineage ?? null
      }
    });

    this.#recordCorrelation(
      outcome === "success" ? "wave2cb.context.update.metadata.allowed" : "wave2cb.context.update.metadata.denied",
      envelope,
      {
        outcome,
        reason: details.reason ?? null,
        fromVersion: details.fromVersion ?? null,
        toVersion: details.toVersion ?? null,
        rollbackLineage: details.rollbackLineage ?? null
      }
    );
  }

  #recordCorrelation(eventType, envelope, details = {}) {
    this.correlationStore.append({
      eventType,
      correlationId: envelope.correlationId,
      grantId: envelope.grantId,
      principal: toSubject(envelope.principal),
      machineId: envelope.machineId ?? null,
      digest: envelope.requestDigest,
      operation: envelope.targetOperation,
      resourceId: envelope.resourceId,
      ownerId: envelope.ownerId,
      details
    });
  }

  #buildHistoryEntry(previousEntry, envelope, fromVersion, toVersion, rollbackMetadata) {
    const entryId = `lineage-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const previousHash = previousEntry?.chainHash ?? "chain-start";
    const chainHash = stableHash({
      previousHash,
      operationType: envelope.targetOperation,
      fromVersion,
      toVersion,
      grantId: envelope.grantId,
      digest: envelope.requestDigest.value
    });
    return {
      entryId,
      previousEntryId: previousEntry?.entryId ?? null,
      chainHash,
      operationType: envelope.targetOperation,
      grantId: envelope.grantId,
      correlationId: envelope.correlationId,
      fromVersion,
      toVersion,
      rollbackMetadata: clone(rollbackMetadata)
    };
  }

  #seedHistoryEntry(snapshot) {
    return {
      entryId: `seed-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      previousEntryId: null,
      chainHash: stableHash({
        previousHash: "chain-start",
        operationType: "context.seed",
        fromVersion: 0,
        toVersion: 1,
        grantId: "seed-grant",
        digest: digestContextSnapshot(snapshot).value
      }),
      operationType: "context.seed",
      grantId: "seed-grant",
      correlationId: "seed-correlation",
      fromVersion: 0,
      toVersion: 1,
      rollbackMetadata: {
        restoreVersion: 0,
        snapshot: null
      }
    };
  }

  #isHistoryChainValid(history = []) {
    for (let index = 0; index < history.length; index += 1) {
      const current = history[index];
      const previous = index > 0 ? history[index - 1] : null;
      if (previous && current.previousEntryId !== previous.entryId) {
        return false;
      }
      if (!previous && current.previousEntryId !== null) {
        return false;
      }
      if (typeof current.chainHash !== "string" || current.chainHash.length === 0) {
        return false;
      }
    }
    return true;
  }

  #toRollbackLineage(historyEntry) {
    return {
      entryId: historyEntry.entryId,
      previousEntryId: historyEntry.previousEntryId,
      chainHash: historyEntry.chainHash,
      fromVersion: historyEntry.fromVersion,
      toVersion: historyEntry.toVersion
    };
  }
}
