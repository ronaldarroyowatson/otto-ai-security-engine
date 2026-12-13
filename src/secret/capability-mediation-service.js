import { nowIso } from "../authority/common.js";
import { createDefaultCapabilityMapper } from "../integration/capabilities/capability-mapper.js";

function toAuthorizationRequest(principal, request, mapping, correlationId) {
  return {
    contractVersion: "1.0.0",
    subject: {
      principalId: principal.principalId,
      issuer: principal.issuer,
      type: principal.type
    },
    resource: request.resource,
    action: request.operation,
    capability: mapping.capability,
    scope: request.scope ?? { resourcePath: request.resource },
    reason: request.reason ?? "secret-capability-mediation",
    correlationId,
    requestedAt: nowIso(),
    extensions: {
      requiresApproval: Boolean(mapping.requiresApproval)
    }
  };
}

export class CapabilityMediationService {
  constructor(options = {}) {
    this.securityAuthority = options.securityAuthority;
    this.secretAuthority = options.secretAuthority;
    this.capabilityMapper = options.capabilityMapper ?? createDefaultCapabilityMapper();
  }

  mediate(request) {
    const correlationId = request.correlationId ?? `mediation-${Date.now()}`;
    const mapping = this.capabilityMapper.resolveCapability(request.consumer, request.operation);
    if (!mapping) {
      return {
        allowed: false,
        reason: `No capability mapping for ${request.consumer}:${request.operation}.`,
        credentialExposed: false
      };
    }

    const authRequest = toAuthorizationRequest(request.principal, request, mapping, correlationId);
    const decision = this.securityAuthority.authorize(request.principal, authRequest);
    if (decision.outcome === "denied") {
      return {
        allowed: false,
        reason: decision.reason,
        decision,
        credentialExposed: false
      };
    }

    let approvalArtifact = request.approvalArtifact ?? null;
    if (decision.outcome === "conditional" && !approvalArtifact) {
      return {
        allowed: false,
        reason: "Approval artifact required by policy.",
        decision,
        credentialExposed: false
      };
    }

    if (decision.outcome === "conditional" && approvalArtifact) {
      const approvalValidation = this.securityAuthority.validateApproval(approvalArtifact, {
        expectedDigest: approvalArtifact.digest,
        expectedIssuer: approvalArtifact.issuingAuthority
      });
      if (!approvalValidation.valid) {
        return {
          allowed: false,
          reason: approvalValidation.reason,
          decision,
          approvalValidation,
          credentialExposed: false
        };
      }
    }

    const grant = this.securityAuthority.issueGrant({
      contractVersion: "1.0.0",
      issuer: request.grantIssuer ?? "capability-authority",
      subject: authRequest.subject,
      resource: authRequest.resource,
      capability: authRequest.capability,
      scope: authRequest.scope,
      issuedAt: nowIso(),
      expiresAt: request.grantExpiresAt
    });

    const leaseResult = this.secretAuthority.requestSecretLease({
      handle: request.secretHandle,
      principalId: request.principal.principalId,
      capabilityGrantId: grant.grantId,
      capability: authRequest.capability,
      resource: authRequest.resource,
      machineId: request.machineId,
      approvalArtifact,
      requestedDurationMinutes: request.requestedDurationMinutes,
      usageLimit: request.usageLimit,
      correlationId
    });

    if (!leaseResult.allowed) {
      return {
        allowed: false,
        reason: leaseResult.reason,
        decision,
        grant,
        credentialExposed: false
      };
    }

    const usageResult = this.secretAuthority.mediateResourceUsage({
      leaseId: leaseResult.lease.leaseId,
      resourceOperation: request.operation,
      resourceTarget: request.resource,
      correlationId
    });

    return {
      allowed: usageResult.allowed,
      reason: usageResult.reason ?? null,
      credentialExposed: false,
      decision,
      grant,
      lease: leaseResult.lease,
      usage: usageResult
    };
  }
}
