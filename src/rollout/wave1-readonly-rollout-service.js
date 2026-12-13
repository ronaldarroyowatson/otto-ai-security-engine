import { nowIso } from "../authority/common.js";
import { getWave1ReadOnlyOperation, listWave1ReadOnlyOperations } from "./wave1-readonly-catalog.js";

function futureIso(minutes) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

function toSubject(principal, subjectPrincipalIdOverride) {
  return {
    principalId: subjectPrincipalIdOverride ?? principal.principalId,
    issuer: principal.issuer,
    type: principal.type
  };
}

export class Wave1ReadOnlyRolloutService {
  constructor(options = {}) {
    if (!options.securityAuthority) {
      throw new Error("securityAuthority is required.");
    }
    this.securityAuthority = options.securityAuthority;
  }

  listScope() {
    return listWave1ReadOnlyOperations();
  }

  validateCatalogMappings() {
    const operations = listWave1ReadOnlyOperations();
    const errors = [];
    for (const operation of operations) {
      if (!operation.capability || !operation.policyId) {
        errors.push(`${operation.operationId}: missing capability or policyId`);
      }
      if (operation.requiresApproval && operation.riskLevel === "low") {
        errors.push(`${operation.operationId}: low-risk operation should not require approval by default`);
      }
      if (!Array.isArray(operation.allowedMachines) || operation.allowedMachines.length === 0) {
        errors.push(`${operation.operationId}: allowedMachines must be defined`);
      }
    }
    return {
      valid: errors.length === 0,
      errors
    };
  }

  enforceReadOnlyOperation(input) {
    const operation = getWave1ReadOnlyOperation(input.operationId);
    if (!operation) {
      return this.#deny(input, "Unknown Wave 1 operation.", "wave1.operation.unknown");
    }

    const machineId = input.machineId ?? "maestro-shell";
    const correlationId = input.correlationId ?? `wave1-${Date.now()}`;
    const resource = input.resource ?? `readonly://${operation.operationId}`;
    const subject = toSubject(input.principal, input.subjectPrincipalIdOverride);
    const request = {
      contractVersion: "1.0.0",
      subject,
      resource,
      action: operation.operationId,
      capability: operation.capability,
      scope: {
        resourcePath: resource,
        machineId,
        readOnly: true,
        operationId: operation.operationId
      },
      reason: `Phase 0H Wave 1 read-only enforcement for '${operation.operationId}'.`,
      correlationId,
      requestedAt: nowIso(),
      extensions: {
        requiresApproval: operation.requiresApproval
      }
    };

    const decision = this.securityAuthority.authorize(input.principal, request);
    if (decision.outcome === "denied") {
      return this.#deny(input, decision.reason, "wave1.authorization.denied", correlationId, subject, resource);
    }

    const approvalArtifact = input.approvalArtifact ?? null;
    if (decision.outcome === "conditional") {
      if (!approvalArtifact) {
        return this.#deny(
          input,
          "Approval artifact is required for this operation.",
          "wave1.approval.missing",
          correlationId,
          subject,
          resource
        );
      }
      const approvalValidation = this.securityAuthority.validateApproval(approvalArtifact, {
        expectedDigest: approvalArtifact.digest,
        expectedIssuer: approvalArtifact.issuingAuthority
      });
      if (!approvalValidation.valid) {
        return this.#deny(input, approvalValidation.reason, "wave1.approval.denied", correlationId, subject, resource);
      }
    }

    if (!operation.allowedMachines.includes(machineId)) {
      return this.#deny(input, "Machine is not allowed for this operation.", "wave1.machine.denied", correlationId, subject, resource);
    }

    const forceExpiredGrant = input.forceExpiredGrant === true;
    const grant = this.securityAuthority.issueGrant({
      contractVersion: "1.0.0",
      issuer: "capability-authority",
      subject,
      resource,
      capability: operation.capability,
      scope: request.scope,
      issuedAt: forceExpiredGrant ? futureIso(-20) : nowIso(),
      expiresAt: forceExpiredGrant ? futureIso(-5) : futureIso(15)
    });

    if (input.revokeGrantBeforeValidation === true) {
      this.securityAuthority.revokeGrant(grant.grantId, "wave1-negative-test-revocation");
    }

    const validation = this.securityAuthority.validateGrant(grant.grantId, {
      subjectPrincipalId: input.principal.principalId,
      resource,
      capability: operation.capability
    });
    if (!validation.valid) {
      return this.#deny(input, validation.reason, "wave1.grant.denied", correlationId, subject, resource);
    }

    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who: subject,
      what: "wave1.readonly.allowed",
      when: nowIso(),
      where: "wave1-readonly-rollout-service.enforceReadOnlyOperation",
      why: `Read-only operation '${operation.operationId}' allowed.`,
      outcome: "success",
      correlationId,
      details: {
        operationId: operation.operationId,
        capability: operation.capability,
        policyId: operation.policyId,
        machineId
      }
    });

    return {
      allowed: true,
      operation: operation.operationId,
      capability: operation.capability,
      policyId: operation.policyId,
      grantId: grant.grantId,
      decision,
      correlationId
    };
  }

  #deny(input, reason, what, correlationId = input.correlationId, subject = input.principal, resource = input.resource) {
    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who: {
        principalId: subject?.principalId ?? "unknown",
        issuer: subject?.issuer ?? "security-authority",
        type: subject?.type ?? "user"
      },
      what,
      when: nowIso(),
      where: "wave1-readonly-rollout-service.enforceReadOnlyOperation",
      why: reason,
      outcome: "denied",
      correlationId: correlationId ?? `wave1-denied-${Date.now()}`,
      details: {
        operationId: input.operationId,
        resource: resource ?? null
      }
    });
    return {
      allowed: false,
      reason,
      operation: input.operationId
    };
  }
}
