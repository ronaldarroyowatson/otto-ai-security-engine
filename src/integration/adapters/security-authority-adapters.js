import { ApprovalAdapter, AuditAdapter, AuthorizationAdapter, CapabilityAdapter } from "./security-adapter-contracts.js";

export class SecurityAuthorityAuthorizationAdapter extends AuthorizationAdapter {
  constructor(securityAuthority) {
    super();
    this.securityAuthority = securityAuthority;
  }

  authorize(principal, request) {
    return this.securityAuthority.authorize(principal, request);
  }
}

export class SecurityAuthorityCapabilityAdapter extends CapabilityAdapter {
  constructor(securityAuthority) {
    super();
    this.securityAuthority = securityAuthority;
  }

  issueGrant(grant) {
    return this.securityAuthority.issueGrant(grant);
  }

  validateGrant(grantId, context = {}) {
    return this.securityAuthority.validateGrant(grantId, context);
  }

  revokeGrant(grantId, reason) {
    return this.securityAuthority.revokeGrant(grantId, reason);
  }
}

export class SecurityAuthorityApprovalAdapter extends ApprovalAdapter {
  constructor(securityAuthority) {
    super();
    this.securityAuthority = securityAuthority;
  }

  issueApproval(artifact) {
    return this.securityAuthority.issueApproval(artifact);
  }

  validateApproval(artifact, options = {}) {
    return this.securityAuthority.validateApproval(artifact, options);
  }
}

export class SecurityAuthorityAuditAdapter extends AuditAdapter {
  constructor(securityAuthority) {
    super();
    this.securityAuthority = securityAuthority;
  }

  recordAudit(event) {
    return this.securityAuthority.recordAudit(event);
  }

  getAuditEvents(filter = {}) {
    return this.securityAuthority.getAuditEvents(filter);
  }
}
