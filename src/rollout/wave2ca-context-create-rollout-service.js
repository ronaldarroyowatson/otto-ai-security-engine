import { nowIso } from "../authority/common.js";
import { CorrelationPersistenceStore } from "./correlation-persistence-store.js";
import {
  getWave2caOperation,
  isValidContextClassification,
  requiresApprovalForContextClassification
} from "./wave2ca-capabilities.js";
import {
  digestContextCreateRequest,
  validateContextCreateEnvelope
} from "./wave2ca-context-create-envelope.js";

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

export class Wave2caContextCreateRolloutService {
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

  createContextCreationEnvelope(input) {
    const operation = getWave2caOperation("context.create");
    const correlationId = input.correlationId ?? `wave2ca-${Date.now()}`;
    const principal = clone(input.principal);

    if (!isValidContextClassification(input.classification)) {
      this.#recordEnvelopeDenial(principal, correlationId, input.resourceId, "Invalid or missing classification.");
      throw new Error("Invalid or missing classification.");
    }

    const requiresApproval = requiresApprovalForContextClassification(input.classification);
    const requestDigest = input.requestDigest ?? digestContextCreateRequest(input.requestPayload);
    const machineId = input.machineId ?? "maestro-shell";
    const subject = toSubject(principal);
    const authorizationRequest = {
      contractVersion: "1.0.0",
      subject,
      resource: input.resourceId,
      action: operation.operationType,
      capability: operation.capability,
      scope: {
        resourcePath: input.resourceId,
        machineId,
        ownerId: input.ownerId,
        classification: input.classification,
        operationType: operation.operationType
      },
      reason: "Phase 0R context.create capability issuance.",
      correlationId,
      requestedAt: nowIso(),
      extensions: {
        requiresApproval
      }
    };

    const decision = this.securityAuthority.authorize(principal, authorizationRequest);
    if (decision.outcome === "denied") {
      throw new Error(`Authorization denied: ${decision.reason}`);
    }

    if (decision.outcome === "conditional") {
      if (!input.approvalArtifact) {
        throw new Error("Approval artifact is required for this context.create request.");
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
      principal,
      ownerId: input.ownerId,
      classification: input.classification,
      resourceId: input.resourceId,
      targetOperation: operation.operationType,
      grantId: grant.grantId,
      correlationId,
      requestDigest,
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

  createContext(input) {
    const envelope = this.#validateEnvelopeAndGrant(input.envelope, input.machineId);
    if (this.contexts.has(envelope.resourceId)) {
      return this.#denyCreation(envelope, "Context already exists.");
    }
    if (envelope.ownerId !== envelope.principal.principalId) {
      return this.#denyCreation(envelope, "Ownership binding failed.");
    }
    if (!isValidContextClassification(envelope.classification)) {
      return this.#denyCreation(envelope, "Invalid or missing classification.");
    }

    const contextRecord = {
      resourceId: envelope.resourceId,
      ownerId: envelope.ownerId,
      creatorId: envelope.principal.principalId,
      classification: envelope.classification,
      currentVersion: 1,
      createdAt: nowIso(),
      createdByCorrelationId: envelope.correlationId,
      versions: new Map([
        [
          1,
          {
            version: 1,
            metadata: clone(input.metadata ?? {}),
            createdAt: nowIso()
          }
        ]
      ])
    };
    this.contexts.set(envelope.resourceId, contextRecord);
    this.#recordCreationAudit(envelope, "success", {
      result: "created",
      toVersion: 1
    });
    return {
      allowed: true,
      resourceId: envelope.resourceId,
      ownerId: envelope.ownerId,
      classification: envelope.classification,
      version: 1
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
      version: record.currentVersion,
      snapshot: clone(snapshot)
    };
  }

  getCorrelationRecords(filter = {}) {
    return this.correlationStore.query(filter);
  }

  #validateEnvelopeAndGrant(envelope, machineId) {
    const validation = validateContextCreateEnvelope(envelope);
    if (!validation.valid) {
      throw new Error(`Context create envelope validation failed: ${validation.errors.join("; ")}`);
    }
    if (envelope.targetOperation !== "context.create") {
      throw new Error("Context create envelope target operation mismatch.");
    }
    if (!isValidContextClassification(envelope.classification)) {
      throw new Error("Invalid or missing classification.");
    }

    const operation = getWave2caOperation("context.create");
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
    if (scope.classification !== envelope.classification) {
      throw new Error("Grant scope classification mismatch.");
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

  #recordEnvelopeDenial(principal, correlationId, resourceId, reason) {
    const safePrincipal = principal ?? { principalId: "unknown", issuer: "unknown", type: "unknown" };
    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who: toSubject(safePrincipal),
      what: "wave2ca.context.create.envelope.denied",
      when: nowIso(),
      where: "wave2ca-context-create-rollout-service",
      why: reason,
      outcome: "denied",
      correlationId,
      details: {
        resourceId: resourceId ?? null,
        reason
      }
    });
  }

  #denyCreation(envelope, reason) {
    this.#recordCreationAudit(envelope, "denied", {
      result: "denied",
      reason
    });
    return {
      allowed: false,
      reason
    };
  }

  #recordCreationAudit(envelope, outcome, details) {
    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who: toSubject(envelope.principal),
      what: outcome === "success" ? "wave2ca.context.create.allowed" : "wave2ca.context.create.denied",
      when: nowIso(),
      where: "wave2ca-context-create-rollout-service",
      why: details.reason ?? "Context create processed by authority.",
      outcome,
      correlationId: envelope.correlationId,
      details: {
        ownerId: envelope.ownerId,
        creatorId: envelope.principal.principalId,
        classification: envelope.classification,
        grantId: envelope.grantId,
        digest: envelope.requestDigest,
        correlationId: envelope.correlationId,
        resourceId: envelope.resourceId,
        authorityReferences: envelope.authorityReferences,
        mutationResult: details.result,
        toVersion: details.toVersion ?? null
      }
    });

    this.#recordCorrelation(
      outcome === "success" ? "wave2ca.context.create.allowed" : "wave2ca.context.create.denied",
      envelope,
      {
        outcome,
        reason: details.reason ?? null,
        toVersion: details.toVersion ?? null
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
}
