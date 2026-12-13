import crypto from "node:crypto";
import { nowIso } from "../authority/common.js";
import { getWave2aOperation } from "./wave2a-capabilities.js";
import { digestMutationRequest, validateMutationEnvelope } from "./wave2a-mutation-envelope.js";
import { CorrelationPersistenceStore } from "./correlation-persistence-store.js";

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

export class Wave2aControlledMutationRolloutService {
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
    this.promptDrafts = new Map();
    this.workbenchDrafts = new Map();
  }

  createMutationEnvelope(input) {
    const operation = getWave2aOperation(input.targetOperation);
    if (!operation) {
      throw new Error(`Unknown Wave 2A operation '${input.targetOperation}'.`);
    }

    const correlationId = input.correlationId ?? `wave2a-${Date.now()}`;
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
      reason: `Phase 0J mutation envelope issuance for '${input.targetOperation}'.`,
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
        throw new Error("Approval artifact is required for this mutation operation.");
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
      resourceId: input.resourceId,
      ownerId: input.ownerId,
      baseVersion: input.baseVersion,
      targetOperation: input.targetOperation,
      grantId: grant.grantId,
      correlationId,
      requestDigest,
      machineId
    };
    this.#recordCorrelation("envelope.issued", envelope, {
      operation: input.targetOperation
    });
    return envelope;
  }

  createPromptDraft(input) {
    const envelope = this.#validateEnvelopeAndGrant(input.envelope, "prompt.draft.create", input.machineId);
    if (this.promptDrafts.has(envelope.resourceId)) {
      return this.#denyMutation(input.envelope, "Prompt draft already exists.", "wave2a.prompt.create.denied");
    }

    const entry = this.#buildHistoryEntry(null, envelope, "prompt.draft.create", 0, 1, {
      restoreVersion: 0,
      snapshot: null
    });
    const record = {
      resourceId: envelope.resourceId,
      ownerId: envelope.ownerId,
      currentVersion: 1,
      versions: new Map([[1, { title: input.title ?? "", body: input.body ?? "", version: 1, updatedAt: nowIso() }]]),
      history: [entry]
    };
    this.promptDrafts.set(envelope.resourceId, record);
    this.#recordMutationAudit(envelope, "wave2a.prompt.create.allowed", "success", {
      fromVersion: 0,
      toVersion: 1,
      result: "created",
      rollbackLineage: this.#toRollbackLineage(entry)
    });
    return {
      allowed: true,
      resourceId: envelope.resourceId,
      version: 1,
      rollbackMetadata: entry.rollbackMetadata
    };
  }

  updatePromptDraft(input) {
    const envelope = this.#validateEnvelopeAndGrant(input.envelope, "prompt.draft.update", input.machineId);
    const record = this.promptDrafts.get(envelope.resourceId);
    if (!record) {
      return this.#denyMutation(envelope, "Prompt draft does not exist.", "wave2a.prompt.update.denied");
    }
    if (!this.#isHistoryChainValid(record.history)) {
      return this.#denyMutation(envelope, "Rollback lineage integrity check failed.", "wave2a.prompt.update.denied");
    }
    if (record.currentVersion !== envelope.baseVersion) {
      return this.#denyMutation(
        envelope,
        `Prompt draft stale base detected: expected ${record.currentVersion}, received ${envelope.baseVersion}.`,
        "wave2a.stale-base.denied"
      );
    }

    const previousVersion = record.currentVersion;
    const previousSnapshot = clone(record.versions.get(previousVersion));
    const nextVersion = previousVersion + 1;
    const nextSnapshot = {
      title: input.title ?? previousSnapshot.title,
      body: input.body ?? previousSnapshot.body,
      version: nextVersion,
      updatedAt: nowIso()
    };
    record.versions.set(nextVersion, nextSnapshot);
    record.currentVersion = nextVersion;
    const historyEntry = this.#buildHistoryEntry(
      record.history[record.history.length - 1],
      envelope,
      "prompt.draft.update",
      previousVersion,
      nextVersion,
      {
        restoreVersion: previousVersion,
        snapshot: previousSnapshot
      }
    );
    record.history.push(historyEntry);
    this.promptDrafts.set(envelope.resourceId, record);
    this.#recordMutationAudit(envelope, "wave2a.prompt.update.allowed", "success", {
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

  createWorkbenchDraft(input) {
    const envelope = this.#validateEnvelopeAndGrant(input.envelope, "workbench.draft.create", input.machineId);
    if (envelope.ownerId !== envelope.principal.principalId) {
      return this.#denyMutation(envelope, "Workbench draft owner must match principal.", "wave2a.workbench.create.denied");
    }
    if (this.workbenchDrafts.has(envelope.resourceId)) {
      return this.#denyMutation(envelope, "Workbench draft already exists.", "wave2a.workbench.create.denied");
    }

    const entry = this.#buildHistoryEntry(null, envelope, "workbench.draft.create", 0, 1, {
      restoreVersion: 0,
      snapshot: null
    });
    const record = {
      resourceId: envelope.resourceId,
      ownerId: envelope.ownerId,
      currentVersion: 1,
      versions: new Map([[1, { name: input.name ?? "Draft", payload: clone(input.payload ?? {}), version: 1, updatedAt: nowIso() }]]),
      history: [entry]
    };
    this.workbenchDrafts.set(envelope.resourceId, record);
    this.#recordMutationAudit(envelope, "wave2a.workbench.create.allowed", "success", {
      fromVersion: 0,
      toVersion: 1,
      result: "created",
      rollbackLineage: this.#toRollbackLineage(entry)
    });
    return {
      allowed: true,
      resourceId: envelope.resourceId,
      version: 1,
      rollbackMetadata: entry.rollbackMetadata
    };
  }

  rollbackPromptDraftVersion(input) {
    const envelope = this.#validateEnvelopeAndGrant(input.envelope, "prompt.draft.rollback", input.machineId);
    const record = this.promptDrafts.get(envelope.resourceId);
    if (!record) {
      return this.#denyMutation(envelope, "Prompt draft does not exist.", "wave2a.prompt.rollback.denied");
    }
    if (!this.#isHistoryChainValid(record.history)) {
      return this.#denyMutation(envelope, "Rollback lineage integrity check failed.", "wave2a.prompt.rollback.denied");
    }
    const targetSnapshot = record.versions.get(input.targetVersion);
    if (!targetSnapshot) {
      return this.#denyMutation(envelope, "Target rollback version does not exist.", "wave2a.prompt.rollback.denied");
    }

    const previousVersion = record.currentVersion;
    const previousSnapshot = clone(record.versions.get(previousVersion));
    const nextVersion = previousVersion + 1;
    const restoredSnapshot = {
      ...clone(targetSnapshot),
      version: nextVersion,
      restoredFromVersion: input.targetVersion,
      updatedAt: nowIso()
    };
    record.versions.set(nextVersion, restoredSnapshot);
    record.currentVersion = nextVersion;
    const historyEntry = this.#buildHistoryEntry(
      record.history[record.history.length - 1],
      envelope,
      "prompt.draft.rollback",
      previousVersion,
      nextVersion,
      {
        restoreVersion: previousVersion,
        snapshot: previousSnapshot
      }
    );
    record.history.push(historyEntry);
    this.promptDrafts.set(envelope.resourceId, record);

    this.#recordMutationAudit(envelope, "wave2a.prompt.rollback.allowed", "success", {
      fromVersion: previousVersion,
      toVersion: nextVersion,
      restoredFromVersion: input.targetVersion,
      result: "rolled-back",
      rollbackLineage: this.#toRollbackLineage(historyEntry)
    });
    return {
      allowed: true,
      resourceId: envelope.resourceId,
      version: nextVersion,
      restoredFromVersion: input.targetVersion,
      rollbackMetadata: historyEntry.rollbackMetadata
    };
  }

  getPromptDraft(resourceId) {
    const record = this.promptDrafts.get(resourceId);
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

  getCorrelationRecords(filter = {}) {
    return this.correlationStore.query(filter);
  }

  getCorrelationLifecycleSummary() {
    return this.correlationStore.getLifecycleSummary();
  }

  #validateEnvelopeAndGrant(envelope, expectedOperation, machineId) {
    const envelopeValidation = validateMutationEnvelope(envelope);
    if (!envelopeValidation.valid) {
      throw new Error(`Mutation envelope validation failed: ${envelopeValidation.errors.join("; ")}`);
    }

    if (envelope.targetOperation !== expectedOperation) {
      throw new Error(`Mutation envelope target operation mismatch. Expected '${expectedOperation}'.`);
    }

    const operation = getWave2aOperation(expectedOperation);
    const grantValidation = this.securityAuthority.validateGrant(envelope.grantId, {
      subjectPrincipalId: envelope.principal.principalId,
      resource: envelope.resourceId,
      capability: operation.capability
    });
    if (!grantValidation.valid) {
      throw new Error(`Grant validation failed: ${grantValidation.reason}`);
    }

    const grant = grantValidation.grant;
    const scope = grant.scope ?? {};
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
      where: "wave2a-controlled-mutation-rollout-service",
      why: details.reason ?? `Wave 2A mutation outcome for '${envelope.targetOperation}'.`,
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
    const chainHash = crypto
      .createHash("sha256")
      .update(
        JSON.stringify({
          previousHash,
          operationType,
          fromVersion,
          toVersion,
          grantId: envelope.grantId,
          digest: envelope.requestDigest.value
        })
      )
      .digest("hex");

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

  #isHistoryChainValid(history = []) {
    for (let index = 0; index < history.length; index += 1) {
      const current = history[index];
      const previous = index > 0 ? history[index - 1] : null;
      if (previous && current.previousEntryId !== previous.entryId) {
        return false;
      }
      const expectedPreviousHash = previous?.chainHash ?? "chain-start";
      const digest = this.#historyDigestValue(current);
      const expectedHash = crypto
        .createHash("sha256")
        .update(
          JSON.stringify({
            previousHash: expectedPreviousHash,
            operationType: current.operationType,
            fromVersion: current.fromVersion,
            toVersion: current.toVersion,
            grantId: current.grantId,
            digest
          })
        )
        .digest("hex");
      if (expectedHash !== current.chainHash) {
        return false;
      }
    }
    return true;
  }

  #historyDigestValue(entry) {
    const records = this.correlationStore.query({ correlationId: entry.correlationId, grantId: entry.grantId });
    if (records.length === 0) {
      return "";
    }
    return records[0].digest?.value ?? "";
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
