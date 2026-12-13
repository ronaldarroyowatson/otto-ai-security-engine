import { nowIso } from "../../authority/common.js";

export class IntegrationSimulationEnvironment {
  constructor(options) {
    this.identityMappingService = options.identityMappingService;
    this.authorizationAdapter = options.authorizationAdapter;
    this.capabilityAdapter = options.capabilityAdapter;
    this.approvalAdapter = options.approvalAdapter;
    this.auditAdapter = options.auditAdapter;
    this.capabilityMapper = options.capabilityMapper;
    this.normalizationLayer = options.normalizationLayer ?? null;
  }

  runSimulation(input) {
    const mappedIdentity = this.identityMappingService.mapIdentity(input.platform, input.rawIdentity, {
      contractVersion: "1.0.0",
      principalType: input.principalType ?? "user",
      trustSource: input.trustSource ?? "workload-identity",
      createdAt: nowIso()
    });

    const mapping = this.capabilityMapper.resolveCapability(input.consumer, input.operation);
    if (!mapping) {
      throw new Error(
        `No capability mapping found for consumer '${input.consumer}' and operation '${input.operation}'.`
      );
    }

    const correlationId = input.correlationId ?? `sim-${Date.now()}`;
    const request = {
      contractVersion: "1.0.0",
      subject: {
        principalId: mappedIdentity.principal.principalId,
        issuer: mappedIdentity.principal.issuer,
        type: mappedIdentity.principal.type
      },
      resource: input.resource,
      action: input.operation,
      capability: mapping.capability,
      scope: input.scope ?? { resourcePath: input.resource },
      reason: input.reason ?? "integration-simulation",
      correlationId,
      requestedAt: nowIso(),
      extensions: {
        requiresApproval: Boolean(mapping.requiresApproval)
      }
    };

    const decision = this.authorizationAdapter.authorize(mappedIdentity.principal, request);
    let approval = null;
    let approvalValidation = null;

    if (decision.outcome === "conditional" && input.autoApprove !== false) {
      approval = this.approvalAdapter.issueApproval({
        contractVersion: "1.0.0",
        issuingAuthority: input.approvalAuthority ?? "approval-authority",
        principal: request.subject,
        action: request.action,
        resource: request.resource,
        digest: input.digest ?? {
          algorithm: "sha256",
          value: "simulated-digest"
        },
        nonce: input.nonce,
        issuedAt: nowIso(),
        expiresAt: input.approvalExpiresAt
      });

      approvalValidation = this.approvalAdapter.validateApproval(approval, {
        expectedDigest: approval.digest,
        expectedIssuer: approval.issuingAuthority
      });
    }

    let grant = null;
    let grantValidation = null;
    if (decision.outcome !== "denied") {
      grant = this.capabilityAdapter.issueGrant({
        contractVersion: "1.0.0",
        issuer: input.grantIssuer ?? "capability-authority",
        subject: request.subject,
        resource: request.resource,
        capability: request.capability,
        scope: request.scope,
        issuedAt: nowIso(),
        expiresAt: input.grantExpiresAt
      });

      grantValidation = this.capabilityAdapter.validateGrant(grant.grantId, {
        subjectPrincipalId: request.subject.principalId,
        resource: request.resource,
        capability: request.capability
      });
    }

    const auditEvents = this.auditAdapter.getAuditEvents({ correlationId });
    const normalizedIdentity = this.normalizationLayer
      ? this.normalizationLayer.normalizeIdentityResult(mappedIdentity)
      : null;
    const normalizedAuditEvents = this.normalizationLayer
      ? auditEvents.map((event) => this.normalizationLayer.normalizeAuditRecord(event))
      : null;
    return {
      principal: mappedIdentity.principal,
      normalizedIdentity,
      request,
      decision,
      approval,
      approvalValidation,
      grant,
      grantValidation,
      auditEvents,
      normalizedAuditEvents
    };
  }
}
