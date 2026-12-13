import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import {
  SecurityAuthority,
  SecurityAuthorityApprovalAdapter,
  SecurityAuthorityAuditAdapter,
  SecurityAuthorityAuthorizationAdapter,
  SecurityAuthorityCapabilityAdapter
} from "../src/index.js";

const { AuthorizationRequestExample, PrincipalIdentityExample } = contracts;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function futureIso(hours = 24) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

test("security authority adapters expose consumer-facing contract operations", () => {
  const authority = new SecurityAuthority();
  const authAdapter = new SecurityAuthorityAuthorizationAdapter(authority);
  const capabilityAdapter = new SecurityAuthorityCapabilityAdapter(authority);
  const approvalAdapter = new SecurityAuthorityApprovalAdapter(authority);
  const auditAdapter = new SecurityAuthorityAuditAdapter(authority);

  const principal = clone(PrincipalIdentityExample);
  const request = clone(AuthorizationRequestExample);
  const decision = authAdapter.authorize(principal, request);
  assert.equal(["allowed", "denied", "conditional"].includes(decision.outcome), true);

  const grant = capabilityAdapter.issueGrant({
    ...clone(contracts.CapabilityGrantExample),
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(24)
  });
  assert.ok(grant.grantId);

  const grantValidation = capabilityAdapter.validateGrant(grant.grantId, {
    subjectPrincipalId: grant.subject.principalId,
    resource: grant.resource,
    capability: grant.capability
  });
  assert.equal(grantValidation.valid, true);

  const approval = approvalAdapter.issueApproval({
    ...clone(contracts.ApprovalArtifactExample),
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(2)
  });
  const approvalValidation = approvalAdapter.validateApproval(approval, {
    expectedDigest: approval.digest
  });
  assert.equal(approvalValidation.valid, true);

  const audits = auditAdapter.getAuditEvents();
  assert.ok(audits.length > 0);
});
