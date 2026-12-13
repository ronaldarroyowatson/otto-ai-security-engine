import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import { SecurityAuthority, Wave1ReadOnlyRolloutService } from "../src/index.js";

const { PrincipalIdentityExample } = contracts;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function futureIso(hours = 2) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function createPrincipal() {
  const principal = clone(PrincipalIdentityExample);
  principal.expiresAt = futureIso(24);
  return principal;
}

function createApprovalArtifact(authority, principal, operationId) {
  return authority.issueApproval({
    contractVersion: "1.0.0",
    issuingAuthority: "approval-authority",
    principal: {
      principalId: principal.principalId,
      issuer: principal.issuer,
      type: principal.type
    },
    action: operationId,
    resource: `readonly://${operationId}`,
    digest: {
      algorithm: "sha256",
      value: `digest-${operationId}`
    },
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(1)
  });
}

test("wave 1 scope includes only approved read-only operation categories", () => {
  const authority = new SecurityAuthority();
  const service = new Wave1ReadOnlyRolloutService({ securityAuthority: authority });
  const scope = service.listScope();

  assert.equal(scope.length, 8);
  for (const operation of scope) {
    assert.equal(
      /(command\.discovery|command\.list|context\.list|context\.get|prompt\.list|prompt\.get|provider\.discovery|provider\.health)/.test(
        operation.operationId
      ),
      true
    );
    assert.equal(/write|delete|execute|install|activate/.test(operation.operationId), false);
  }
});

test("wave 1 enforces principal->authorization->capability validation across all scoped operations", () => {
  const authority = new SecurityAuthority();
  const service = new Wave1ReadOnlyRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  const scope = service.listScope();

  for (const operation of scope) {
    const approvalArtifact = operation.requiresApproval
      ? createApprovalArtifact(authority, principal, operation.operationId)
      : null;
    const result = service.enforceReadOnlyOperation({
      operationId: operation.operationId,
      principal,
      machineId: "maestro-shell",
      resource: `readonly://${operation.operationId}`,
      approvalArtifact,
      correlationId: `wave1-allow-${operation.operationId}`
    });
    assert.equal(result.allowed, true, `${operation.operationId} should be allowed in positive path`);
    assert.equal(typeof result.grantId, "string");
  }
});

test("wave 1 audit records include allow, deny, conditional, and expired-grant evidence", () => {
  const authority = new SecurityAuthority();
  const service = new Wave1ReadOnlyRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  const conditionalDenied = service.enforceReadOnlyOperation({
    operationId: "context.get",
    principal,
    machineId: "maestro-shell",
    correlationId: "wave1-audit-conditional",
    resource: "readonly://context.get"
  });
  assert.equal(conditionalDenied.allowed, false);

  const allowResult = service.enforceReadOnlyOperation({
    operationId: "command.list",
    principal,
    machineId: "maestro-shell",
    correlationId: "wave1-audit-allow",
    resource: "readonly://command.list"
  });
  assert.equal(allowResult.allowed, true);

  const expiredDenied = service.enforceReadOnlyOperation({
    operationId: "provider.discovery",
    principal,
    machineId: "maestro-shell",
    correlationId: "wave1-audit-expired",
    resource: "readonly://provider.discovery",
    forceExpiredGrant: true
  });
  assert.equal(expiredDenied.allowed, false);

  const conditionalAudit = authority.getAuditEvents({ correlationId: "wave1-audit-conditional" });
  assert.equal(
    conditionalAudit.some((event) => event.what === "authorization.decision" && event.outcome === "conditional"),
    true
  );
  const allowAudit = authority.getAuditEvents({ correlationId: "wave1-audit-allow" });
  assert.equal(allowAudit.some((event) => event.what === "wave1.readonly.allowed" && event.outcome === "success"), true);
  const expiredGrantAudit = authority.getAuditEvents().filter(
    (event) => event.what === "capability.grant.validated" && event.outcome === "denied"
  );
  assert.ok(expiredGrantAudit.length > 0);
});

test("wave 1 capability, policy, and approval mappings validate consistently", () => {
  const authority = new SecurityAuthority();
  const service = new Wave1ReadOnlyRolloutService({ securityAuthority: authority });
  const mapping = service.validateCatalogMappings();
  assert.equal(mapping.valid, true);
  assert.equal(mapping.errors.length, 0);
});

test("wave 1 negative testing denies unauthorized principal, expired/revoked grant, wrong machine, missing approval", () => {
  const authority = new SecurityAuthority();
  const service = new Wave1ReadOnlyRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  const scope = service.listScope();

  for (const operation of scope) {
    const unauthorized = service.enforceReadOnlyOperation({
      operationId: operation.operationId,
      principal,
      subjectPrincipalIdOverride: `${principal.principalId}-other`,
      machineId: "maestro-shell",
      resource: `readonly://${operation.operationId}`
    });
    assert.equal(unauthorized.allowed, false, `unauthorized principal should fail for ${operation.operationId}`);

    const expired = service.enforceReadOnlyOperation({
      operationId: operation.operationId,
      principal,
      machineId: "maestro-shell",
      forceExpiredGrant: true,
      approvalArtifact: operation.requiresApproval ? createApprovalArtifact(authority, principal, operation.operationId) : null,
      resource: `readonly://${operation.operationId}`
    });
    assert.equal(expired.allowed, false, `expired grant should fail for ${operation.operationId}`);
    assert.match(expired.reason, /expired/i);

    const revoked = service.enforceReadOnlyOperation({
      operationId: operation.operationId,
      principal,
      machineId: "maestro-shell",
      revokeGrantBeforeValidation: true,
      approvalArtifact: operation.requiresApproval ? createApprovalArtifact(authority, principal, operation.operationId) : null,
      resource: `readonly://${operation.operationId}`
    });
    assert.equal(revoked.allowed, false, `revoked grant should fail for ${operation.operationId}`);
    assert.match(revoked.reason, /revoked/i);

    const wrongMachine = service.enforceReadOnlyOperation({
      operationId: operation.operationId,
      principal,
      machineId: "other-machine",
      approvalArtifact: operation.requiresApproval ? createApprovalArtifact(authority, principal, operation.operationId) : null,
      resource: `readonly://${operation.operationId}`
    });
    assert.equal(wrongMachine.allowed, false, `wrong machine should fail for ${operation.operationId}`);
    assert.match(wrongMachine.reason, /machine/i);

    if (operation.requiresApproval) {
      const missingApproval = service.enforceReadOnlyOperation({
        operationId: operation.operationId,
        principal,
        machineId: "maestro-shell",
        resource: `readonly://${operation.operationId}`
      });
      assert.equal(missingApproval.allowed, false, `missing approval should fail for ${operation.operationId}`);
      assert.match(missingApproval.reason, /approval/i);
    }
  }
});
