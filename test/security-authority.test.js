import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import {
  ApprovalArtifactService,
  AuditService,
  AuthorizationService,
  CapabilityGrantService,
  SecurityAuthority
} from "../src/index.js";

const {
  ApprovalArtifactExample,
  AuthorizationRequestExample,
  CapabilityGrantExample,
  PrincipalIdentityExample,
  validateApprovalArtifact,
  validateAuthorizationDecision,
  validateCapabilityGrant
} = contracts;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function futureIso(hours = 24) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

test("authorization service returns allow, deny, and conditional decisions", () => {
  const service = new AuthorizationService();
  const principal = clone(PrincipalIdentityExample);

  const allowRequest = clone(AuthorizationRequestExample);
  const allowDecision = service.authorize(principal, allowRequest);
  assert.equal(allowDecision.outcome, "allowed");
  assert.equal(validateAuthorizationDecision(allowDecision).valid, true);

  const denyRequest = clone(AuthorizationRequestExample);
  denyRequest.subject.principalId = "plugin:other";
  const denyDecision = service.authorize(principal, denyRequest);
  assert.equal(denyDecision.outcome, "denied");

  const conditionalRequest = clone(AuthorizationRequestExample);
  conditionalRequest.extensions = { requiresApproval: true };
  const conditionalDecision = service.authorize(principal, conditionalRequest);
  assert.equal(conditionalDecision.outcome, "conditional");
  assert.ok(conditionalDecision.approvalRequirements.length > 0);
});

test("capability grant service supports issue, validate, and revoke flow", () => {
  const service = new CapabilityGrantService();
  const issued = service.issueGrant({
    ...clone(CapabilityGrantExample),
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(48)
  });
  assert.equal(validateCapabilityGrant(issued).valid, true);

  const valid = service.validateGrant(issued.grantId, {
    subjectPrincipalId: issued.subject.principalId,
    resource: issued.resource,
    capability: issued.capability
  });
  assert.equal(valid.valid, true);

  const revoked = service.revokeGrant(issued.grantId, "operator-requested-revocation");
  assert.equal(revoked.revoked, true);

  const invalidAfterRevoke = service.validateGrant(issued.grantId);
  assert.equal(invalidAfterRevoke.valid, false);
  assert.match(invalidAfterRevoke.reason, /revoked/i);
});

test("approval artifact service supports issue and validate with digest and nonce checks", () => {
  const service = new ApprovalArtifactService({
    trustedIssuers: ["approval-authority"]
  });

  const issued = service.issueApproval({
    ...clone(ApprovalArtifactExample),
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(6)
  });
  assert.equal(validateApprovalArtifact(issued).valid, true);

  const valid = service.validateApproval(issued, {
    expectedDigest: issued.digest,
    expectedIssuer: "approval-authority"
  });
  assert.equal(valid.valid, true);

  const invalidDigest = service.validateApproval(issued, {
    expectedDigest: {
      algorithm: "sha256",
      value: "invalid-digest"
    }
  });
  assert.equal(invalidDigest.valid, false);
  assert.match(invalidDigest.reason, /digest/i);
});

test("audit service records and retrieves canonical audit events", () => {
  const audit = new AuditService();
  const event = {
    contractVersion: "1.0.0",
    eventId: "audit-test-1",
    who: {
      principalId: PrincipalIdentityExample.principalId,
      issuer: PrincipalIdentityExample.issuer,
      type: PrincipalIdentityExample.type
    },
    what: "authorization.decision",
    when: new Date().toISOString(),
    where: "test-suite",
    why: "unit-test",
    outcome: "success",
    correlationId: "corr-audit-test"
  };

  audit.recordAudit(event);
  const fetched = audit.getAuditEvents({ correlationId: "corr-audit-test" });
  assert.equal(fetched.length, 1);
  assert.equal(fetched[0].what, "authorization.decision");
});

test("security authority facade runs integrated flows and emits audit events", () => {
  const authority = new SecurityAuthority();
  const principal = clone(PrincipalIdentityExample);
  const request = clone(AuthorizationRequestExample);

  const decision = authority.authorize(principal, request);
  assert.equal(["allowed", "denied", "conditional"].includes(decision.outcome), true);

  const issuedGrant = authority.issueGrant({
    ...clone(CapabilityGrantExample),
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(48)
  });
  const grantValidation = authority.validateGrant(issuedGrant.grantId, {
    subjectPrincipalId: issuedGrant.subject.principalId,
    resource: issuedGrant.resource,
    capability: issuedGrant.capability
  });
  assert.equal(grantValidation.valid, true);

  const approval = authority.issueApproval({
    ...clone(ApprovalArtifactExample),
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(6)
  });
  const approvalValidation = authority.validateApproval(approval, {
    expectedDigest: approval.digest
  });
  assert.equal(approvalValidation.valid, true);

  const allEvents = authority.getAuditEvents();
  assert.ok(allEvents.length >= 5);
});
