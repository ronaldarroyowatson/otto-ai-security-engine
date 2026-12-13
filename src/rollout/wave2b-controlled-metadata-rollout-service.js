import crypto from "node:crypto";
import { nowIso } from "../authority/common.js";
import { CorrelationPersistenceStore } from "./correlation-persistence-store.js";
import { getWave2bOperation } from "./wave2b-capabilities.js";
import { digestMutationRequest, validateMutationEnvelope } from "./wave2a-mutation-envelope.js";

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

export class Wave2bControlledMetadataRolloutService {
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
    this.workflowDrafts = new Map();
    this.workbenchMetadata = new Map();
  }

  seedWorkflowDraft(resourceId, ownerId, metadata = {}) {
    const entry = this.#seedHistoryEntry("workflow.seed", 0, 1, metadata);
    this.workflowDrafts.set(resourceId, {
      resourceId,
      ownerId,
      currentVersion: 1,
      versions: new Map([[1, { metadata: clone(metadata), version: 1, updatedAt: nowIso() }]]),
      history: [entry]
    });
  }

  seedWorkbenchMetadata(resourceId, ownerId, metadata = {}) {
    const entry = this.#seedHistoryEntry("workbench.seed", 0, 1, metadata);
    this.workbenchMetadata.set(resourceId, {
      resourceId,
      ownerId,
      currentVersion: 1,
      versions: new Map([[1, { metadata: clone(metadata), version: 1, updatedAt: nowIso() }]]),
      history: [entry]
    });
  }

  createMetadataMutationEnvelope(input) {
    const operation = getWave2bOperation(input.targetOperation);
    if (!operation) {
      throw new Error(`Unknown Wave 2B operation '${input.targetOperation}'.`);
    }

    const correlationId = input.correlationId ?? `wave2b-${Date.now()}`;
    const requestDigest = input.requestDigest ?? digestMutationRequest(input.requestPayload);
    const machineId = input.machineId ?? "maestro-shell";
    const subject = toSubject(input.principal);
    const authorizationRequest = {
      contractVersion: "1.0.0",
      subject,
      resource: input.resourceId,
      action: input.targetOperation,
      capability: operation.capability,
      scope: {
        resourcePath: input.resourceId,
        machineId,
        ownerId: input.ownerId,
        version: input.baseVersion,
        operationType: input.targetOperation
      },
      reason: `Phase 0N metadata mutation envelope issuance for '${input.targetOperation}'.`,
      correlationId,
      requestedAt: nowIso(),
      extensions: {
        requiresApproval: operation.requiresApproval
      }
    };

    const decision = this.securityAuthority.authorize(input.principal, authorizationRequest);
    if (decision.outcome === "denied") {
      throw new Error(`Authorization denied: ${decision.reason}`);
    }

    if (decision.outcome === "conditional") {
      if (!input.approvalArtifact) {
        throw new Error("Approval artifact is required for this metadata mutation operation.");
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
      scope: {
        ...authorizationRequest.scope,
        metadataDomain: operation.metadataDomain
      },
      issuedAt,
      expiresAt
    });

    const envelope = {
      principal: clone(input.principal),
      resourceId: input.resourceId,
      ownerId: input.ownerId,
      baseVersion: input.baseVersion,
      targetOperation: input.targetOperation,
      grantId: grant.grantId,
      correlationId,
      requestDigest,
      machineId,
      metadataDomain: operation.metadataDomain
    };
    this.#recordCorrelation("envelope.issued", envelope, {
      operation: input.targetOperation
    });
    return envelope;
  }

  updateWorkflowDraftMetadata(input) {
    return this.#applyMetadataUpdate({
      store: this.workflowDrafts,
      envelope: input.envelope,
      machineId: input.machineId,
      expectedOperation: "workflow.draft.update",
      metadataPatch: input.metadataPatch ?? {},
      successEvent: "wave2b.workflow.update.allowed",
      denyEvent: "wave2b.workflow.update.denied"
    });
  }

  updateWorkbenchMetadata(input) {
    return this.#applyMetadataUpdate({
      store: this.workbenchMetadata,
      envelope: input.envelope,
      machineId: input.machineId,
      expectedOperation: "workbench.update",
      metadataPatch: input.metadataPatch ?? {},
      successEvent: "wave2b.workbench.update.allowed",
      denyEvent: "wave2b.workbench.update.denied"
    });
  }

  rollbackWorkflowDraftMetadata(input) {
    return this.#rollbackMetadata({
      store: this.workflowDrafts,
      envelope: input.envelope,
      machineId: input.machineId,
      expectedOperation: "workflow.draft.rollback",
      targetVersion: input.targetVersion,
      successEvent: "wave2b.workflow.rollback.allowed",
      denyEvent: "wave2b.workflow.rollback.denied"
    });
  }

  rollbackWorkbenchMetadata(input) {
    return this.#rollbackMetadata({
      store: this.workbenchMetadata,
      envelope: input.envelope,
      machineId: input.machineId,
      expectedOperation: "workbench.rollback",
      targetVersion: input.targetVersion,
      successEvent: "wave2b.workbench.rollback.allowed",
      denyEvent: "wave2b.workbench.rollback.denied"
    });
  }

  getWorkflowDraft(resourceId) {
    return this.#readRecord(this.workflowDrafts, resourceId);
  }

  getWorkbenchMetadata(resourceId) {
    return this.#readRecord(this.workbenchMetadata, resourceId);
  }

  getCorrelationRecords(filter = {}) {
    return this.correlationStore.query(filter);
  }

  #applyMetadataUpdate(config) {
    const envelope = this.#validateEnvelopeAndGrant(config.envelope, config.expectedOperation, config.machineId);
    const record = config.store.get(envelope.resourceId);
    if (!record) {
      return this.#denyMutation(envelope, "Metadata draft does not exist.", config.denyEvent);
    }
    if (record.ownerId !== envelope.ownerId || envelope.ownerId !== envelope.principal.principalId) {
      return this.#denyMutation(envelope, "Metadata ownership validation failed.", config.denyEvent);
    }
    if (!this.#isHistoryChainValid(record.history)) {
      return this.#denyMutation(envelope, "Rollback lineage integrity check failed.", config.denyEvent);
    }
    if (record.currentVersion !== envelope.baseVersion) {
      return this.#denyMutation(
        envelope,
        `Metadata stale base detected: expected ${record.currentVersion}, received ${envelope.baseVersion}.`,
        "wave2b.stale-base.denied"
      );
    }

    const previousVersion = record.currentVersion;
    const previousSnapshot = clone(record.versions.get(previousVersion));
    const nextVersion = previousVersion + 1;
    const nextSnapshot = {
      metadata: {
        ...clone(previousSnapshot.metadata),
        ...clone(config.metadataPatch)
      },
      version: nextVersion,
      updatedAt: nowIso()
    };
    record.versions.set(nextVersion, nextSnapshot);
    record.currentVersion = nextVersion;
    const historyEntry = this.#buildHistoryEntry(
      record.history[record.history.length - 1],
      envelope,
      config.expectedOperation,
      previousVersion,
      nextVersion,
      {
        restoreVersion: previousVersion,
        snapshot: previousSnapshot
      }
    );
    record.history.push(historyEntry);
    config.store.set(envelope.resourceId, record);
    this.#recordMutationAudit(envelope, config.successEvent, "success", {
      fromVersion: previousVersion,
      toVersion: nextVersion,
      result: "updated",
      rollbackLineage: this.#toRollbackLineage(historyEntry)
    });
    return {
      allowed: true,
      resourceId: envelope.resourceId,
      version: nextVersion,
      rollbackMetadata: historyEntry.rollbackMetadata
    };
  }

  #rollbackMetadata(config) {
    const envelope = this.#validateEnvelopeAndGrant(config.envelope, config.expectedOperation, config.machineId);
    const record = config.store.get(envelope.resourceId);
    if (!record) {
      return this.#denyMutation(envelope, "Metadata draft does not exist.", config.denyEvent);
    }
    if (!this.#isHistoryChainValid(record.history)) {
      return this.#denyMutation(envelope, "Rollback lineage integrity check failed.", config.denyEvent);
    }
    const targetSnapshot = record.versions.get(config.targetVersion);
    if (!targetSnapshot) {
      return this.#denyMutation(envelope, "Target rollback version does not exist.", config.denyEvent);
    }

    const previousVersion = record.currentVersion;
    const previousSnapshot = clone(record.versions.get(previousVersion));
    const nextVersion = previousVersion + 1;
    const restoredSnapshot = {
      ...clone(targetSnapshot),
      version: nextVersion,
      restoredFromVersion: config.targetVersion,
      updatedAt: nowIso()
    };
    record.versions.set(nextVersion, restoredSnapshot);
    record.currentVersion = nextVersion;
    const historyEntry = this.#buildHistoryEntry(
      record.history[record.history.length - 1],
      envelope,
      config.expectedOperation,
      previousVersion,
      nextVersion,
      {
        restoreVersion: previousVersion,
        snapshot: previousSnapshot
      }
    );
    record.history.push(historyEntry);
    config.store.set(envelope.resourceId, record);

    this.#recordMutationAudit(envelope, config.successEvent, "success", {
      fromVersion: previousVersion,
      toVersion: nextVersion,
      restoredFromVersion: config.targetVersion,
      result: "rolled-back",
      rollbackLineage: this.#toRollbackLineage(historyEntry)
    });
    return {
      allowed: true,
      resourceId: envelope.resourceId,
      version: nextVersion,
      restoredFromVersion: config.targetVersion,
      rollbackMetadata: historyEntry.rollbackMetadata
    };
  }

  #readRecord(store, resourceId) {
    const record = store.get(resourceId);
    if (!record) {
      return null;
    }
    const snapshot = record.versions.get(record.currentVersion);
    return {
      resourceId: record.resourceId,
      ownerId: record.ownerId,
      version: record.currentVersion,
      snapshot: clone(snapshot),
      history: record.history.map((entry) => clone(entry))
    };
  }

  #validateEnvelopeAndGrant(envelope, expectedOperation, machineId) {
    const envelopeValidation = validateMutationEnvelope(envelope);
    if (!envelopeValidation.valid) {
      throw new Error(`Mutation envelope validation failed: ${envelopeValidation.errors.join("; ")}`);
    }
    if (envelope.targetOperation !== expectedOperation) {
      throw new Error(`Mutation envelope target operation mismatch. Expected '${expectedOperation}'.`);
    }

    const operation = getWave2bOperation(expectedOperation);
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
    const effectiveMachine = machineId ?? envelope.machineId ?? "maestro-shell";
    if (scope.machineId && scope.machineId !== effectiveMachine) {
      throw new Error("Grant machine scope mismatch.");
    }

    return envelope;
  }

  #denyMutation(envelope, reason, what) {
    this.#recordMutationAudit(envelope, what, "denied", {
      result: "denied",
      reason
    });
    return {
      allowed: false,
      reason
    };
  }

  #recordMutationAudit(envelope, what, outcome, details) {
    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who: toSubject(envelope.principal),
      what,
      when: nowIso(),
      where: "wave2b-controlled-metadata-rollout-service",
      why: details.reason ?? `Wave 2B metadata mutation outcome for '${envelope.targetOperation}'.`,
      outcome,
      correlationId: envelope.correlationId,
      details: {
        grantId: envelope.grantId,
        correlationId: envelope.correlationId,
        resourceId: envelope.resourceId,
        ownerId: envelope.ownerId,
        baseVersion: envelope.baseVersion,
        targetOperation: envelope.targetOperation,
        mutationResult: details.result,
        fromVersion: details.fromVersion ?? null,
        toVersion: details.toVersion ?? null,
        restoredFromVersion: details.restoredFromVersion ?? null,
        requestDigest: envelope.requestDigest,
        machineId: envelope.machineId,
        rollbackLineage: details.rollbackLineage ?? null
      }
    });

    this.#recordCorrelation(what, envelope, {
      outcome,
      fromVersion: details.fromVersion ?? null,
      toVersion: details.toVersion ?? null,
      restoredFromVersion: details.restoredFromVersion ?? null,
      rollbackLineage: details.rollbackLineage ?? null,
      reason: details.reason ?? null
    });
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

  #buildHistoryEntry(previousEntry, envelope, operationType, fromVersion, toVersion, rollbackMetadata) {
    const entryId = `lineage-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const previousHash = previousEntry?.chainHash ?? "chain-start";
    const chainHash = stableHash({
      previousHash,
      operationType,
      fromVersion,
      toVersion,
      grantId: envelope.grantId,
      digest: envelope.requestDigest.value
    });
    return {
      entryId,
      previousEntryId: previousEntry?.entryId ?? null,
      chainHash,
      operationType,
      grantId: envelope.grantId,
      correlationId: envelope.correlationId,
      fromVersion,
      toVersion,
      rollbackMetadata: clone(rollbackMetadata)
    };
  }

  #seedHistoryEntry(operationType, fromVersion, toVersion, metadata) {
    const entryId = `seed-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    return {
      entryId,
      previousEntryId: null,
      chainHash: stableHash({
        previousHash: "chain-start",
        operationType,
        fromVersion,
        toVersion,
        grantId: "seed-grant",
        digest: stableHash(metadata)
      }),
      operationType,
      grantId: "seed-grant",
      correlationId: "seed-correlation",
      fromVersion,
      toVersion,
      rollbackMetadata: {
        restoreVersion: fromVersion,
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
