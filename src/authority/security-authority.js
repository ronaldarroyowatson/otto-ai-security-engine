import { ApprovalArtifactService } from "./approval-artifact-service.js";
import { AuditService } from "./audit-service.js";
import { AuthorizationService } from "./authorization-service.js";
import { CapabilityGrantService } from "./capability-grant-service.js";
import { nowIso, randomId } from "./common.js";

function toAuditOutcome(decisionOutcome) {
  if (decisionOutcome === "allowed") {
    return "success";
  }
  if (decisionOutcome === "denied") {
    return "denied";
  }
  return "conditional";
}

export class SecurityAuthority {
  constructor(options = {}) {
    this.authorizationService =
      options.authorizationService ??
      new AuthorizationService({
        policyProvider: options.policyProvider,
        policyEvaluator: options.policyEvaluator
      });
    this.capabilityGrantService = options.capabilityGrantService ?? new CapabilityGrantService();
    this.approvalArtifactService =
      options.approvalArtifactService ??
      new ApprovalArtifactService({
        trustedIssuers: options.trustedIssuers,
        defaultIssuer: options.defaultApprovalIssuer,
        signer: options.signer,
        verifier: options.verifier
      });
    this.auditService = options.auditService ?? new AuditService({ provider: options.auditProvider });
  }

  registerPolicy(policy) {
    return this.authorizationService.registerPolicy(policy);
  }

  authorize(principal, request) {
    const decision = this.authorizationService.authorize(principal, request);
    this.recordAudit({
      contractVersion: request.contractVersion,
      eventId: randomId("audit"),
      who: request.subject,
      what: "authorization.decision",
      when: nowIso(),
      where: "security-authority.authorize",
      why: request.reason,
      outcome: toAuditOutcome(decision.outcome),
      correlationId: request.correlationId,
      details: {
        decisionOutcome: decision.outcome
      }
    });
    return decision;
  }

  issueGrant(grant) {
    const issued = this.capabilityGrantService.issueGrant(grant);
    this.recordAudit({
      contractVersion: issued.contractVersion,
      eventId: randomId("audit"),
      who: issued.subject,
      what: "capability.grant.issued",
      when: nowIso(),
      where: "security-authority.issueGrant",
      why: "Capability grant issued.",
      outcome: "success",
      correlationId: issued.grantId,
      details: {
        issuer: issued.issuer,
        capability: issued.capability
      }
    });
    return issued;
  }

  validateGrant(grantId, context = {}) {
    const result = this.capabilityGrantService.validateGrant(grantId, context);
    const who = result.grant?.subject ?? {
      principalId: context.subjectPrincipalId ?? "unknown",
      issuer: "security-authority",
      type: "service"
    };
    const contractVersion = result.grant?.contractVersion ?? "1.0.0";
    this.recordAudit({
      contractVersion,
      eventId: randomId("audit"),
      who,
      what: "capability.grant.validated",
      when: nowIso(),
      where: "security-authority.validateGrant",
      why: result.reason,
      outcome: result.valid ? "success" : "denied",
      correlationId: grantId,
      details: {
        valid: result.valid
      }
    });
    return result;
  }

  revokeGrant(grantId, revocationReason) {
    const result = this.capabilityGrantService.revokeGrant(grantId, revocationReason);
    if (result.revoked) {
      this.recordAudit({
        contractVersion: result.grant.contractVersion,
        eventId: randomId("audit"),
        who: result.grant.subject,
        what: "capability.grant.revoked",
        when: nowIso(),
        where: "security-authority.revokeGrant",
        why: result.grant.revocationReason ?? "revoked",
        outcome: "success",
        correlationId: result.grant.grantId,
        details: {
          revocationReference: result.grant.revocationReference ?? null
        }
      });
    }
    return result;
  }

  issueApproval(artifact) {
    const issued = this.approvalArtifactService.issueApproval(artifact);
    this.recordAudit({
      contractVersion: issued.contractVersion,
      eventId: randomId("audit"),
      who: issued.principal,
      what: "approval.issued",
      when: nowIso(),
      where: "security-authority.issueApproval",
      why: "Approval artifact issued.",
      outcome: "success",
      correlationId: issued.nonce,
      details: {
        issuingAuthority: issued.issuingAuthority
      }
    });
    return issued;
  }

  validateApproval(artifact, options = {}) {
    const result = this.approvalArtifactService.validateApproval(artifact, options);
    this.recordAudit({
      contractVersion: artifact.contractVersion,
      eventId: randomId("audit"),
      who: artifact.principal,
      what: "approval.validated",
      when: nowIso(),
      where: "security-authority.validateApproval",
      why: result.reason,
      outcome: result.valid ? "success" : "denied",
      correlationId: artifact.nonce,
      details: {
        issuer: artifact.issuingAuthority
      }
    });
    return result;
  }

  recordAudit(event) {
    return this.auditService.recordAudit(event);
  }

  getAuditEvents(filter = {}) {
    return this.auditService.getAuditEvents(filter);
  }

  getIntegrationReadinessSnapshot() {
    return {
      maestro: {
        ready: true,
        required: ["authority facade contract mapping", "policy catalog alignment"],
        risks: ["runtime wiring not implemented by design in phase 0B.5"]
      },
      pluginHost: {
        ready: true,
        required: ["capability translation map", "approval digest generation"],
        risks: ["policy semantics expansion pending phase 0C"]
      },
      updateServices: {
        ready: true,
        required: ["update capability mapping", "service principal registry"],
        risks: ["no update enforcement in current phase by directive"]
      },
      secretAuthority: {
        ready: true,
        required: ["os secret store provider configuration", "secret handle governance policy"],
        risks: ["runtime consumer rollout remains intentionally out of scope"]
      }
    };
  }
}
