export class AuthorizationAdapter {
  authorize(_principal, _request) {
    throw new Error("AuthorizationAdapter.authorize must be implemented.");
  }
}

export class CapabilityAdapter {
  issueGrant(_grant) {
    throw new Error("CapabilityAdapter.issueGrant must be implemented.");
  }

  validateGrant(_grantId, _context = {}) {
    throw new Error("CapabilityAdapter.validateGrant must be implemented.");
  }

  revokeGrant(_grantId, _reason) {
    throw new Error("CapabilityAdapter.revokeGrant must be implemented.");
  }
}

export class ApprovalAdapter {
  issueApproval(_artifact) {
    throw new Error("ApprovalAdapter.issueApproval must be implemented.");
  }

  validateApproval(_artifact, _options = {}) {
    throw new Error("ApprovalAdapter.validateApproval must be implemented.");
  }
}

export class AuditAdapter {
  recordAudit(_event) {
    throw new Error("AuditAdapter.recordAudit must be implemented.");
  }

  getAuditEvents(_filter = {}) {
    throw new Error("AuditAdapter.getAuditEvents must be implemented.");
  }
}
