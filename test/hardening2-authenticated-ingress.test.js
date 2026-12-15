import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import {
  CanonicalPrincipalResolver,
  DefaultDenyDispatchGuard,
  SecurityAuthority
} from "../src/index.js";

const { PrincipalIdentityExample } = contracts;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function futureIso(hours = 24) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function createPrincipal() {
  const principal = clone(PrincipalIdentityExample);
  principal.expiresAt = futureIso(24);
  return principal;
}

function createGuard() {
  const authority = new SecurityAuthority();
  const resolver = new CanonicalPrincipalResolver();
  const guard = new DefaultDenyDispatchGuard({
    securityAuthority: authority,
    principalResolver: resolver
  });
  guard.registerNamedOperation({
    operationId: "otto.hardening2.named-read",
    capability: "context.read",
    resource: "context://draft/hardening2",
    scope: {
      operationType: "context.read",
      machineId: "maestro-shell"
    },
    handler: ({ payload }) => ({
      read: true,
      payload
    })
  });
  return { authority, resolver, guard };
}

test("Hardening-2 resolves canonical principals and allows only registered named operations", () => {
  const { guard } = createGuard();
  const principal = createPrincipal();

  const result = guard.dispatch({
    principal,
    operationId: "otto.hardening2.named-read",
    correlationId: "hardening2-positive",
    payload: { field: "value" }
  });

  assert.equal(result.allowed, true);
  assert.equal(result.principal.principalId, principal.principalId);
  assert.equal(result.result.read, true);
});

test("Hardening-2 denies missing and invalid principals", () => {
  const { authority, guard } = createGuard();

  const missing = guard.dispatch({
    operationId: "otto.hardening2.named-read",
    correlationId: "hardening2-missing-principal"
  });
  assert.equal(missing.allowed, false);
  assert.match(missing.reason, /missing/i);

  const invalid = guard.dispatch({
    principal: {
      principalId: "",
      issuer: "",
      type: ""
    },
    operationId: "otto.hardening2.named-read",
    correlationId: "hardening2-invalid-principal"
  });
  assert.equal(invalid.allowed, false);
  assert.match(invalid.reason, /invalid principal/i);

  const auditEvents = authority.getAuditEvents({ correlationId: "hardening2-missing-principal" });
  assert.ok(auditEvents.some((event) => event.what === "principal-resolution.denied"));
});

test("Hardening-2 denies expired and revoked principals", () => {
  const { resolver, guard } = createGuard();
  const expired = createPrincipal();
  expired.expiresAt = new Date(Date.now() - 60 * 1000).toISOString();

  const expiredResult = guard.dispatch({
    principal: expired,
    operationId: "otto.hardening2.named-read",
    correlationId: "hardening2-expired"
  });
  assert.equal(expiredResult.allowed, false);
  assert.match(expiredResult.reason, /expired/i);

  const revoked = createPrincipal();
  resolver.revokePrincipal(revoked.principalId, "hardening2-test-revoke");
  const revokedResult = guard.dispatch({
    principal: revoked,
    operationId: "otto.hardening2.named-read",
    correlationId: "hardening2-revoked"
  });
  assert.equal(revokedResult.allowed, false);
  assert.match(revokedResult.reason, /revoked/i);
});

test("Hardening-2 rejects generic dispatch, unknown routes, and direct provider/workflow bypasses", () => {
  const { guard } = createGuard();
  const principal = createPrincipal();

  const generic = guard.dispatch({
    principal,
    operationId: "otto.hardening2.named-read",
    dispatchMode: "generic",
    correlationId: "hardening2-generic"
  });
  assert.equal(generic.allowed, false);
  assert.match(generic.reason, /generic dispatch is prohibited/i);

  const unknown = guard.dispatch({
    principal,
    operationId: "otto.hardening2.unknown",
    correlationId: "hardening2-unknown"
  });
  assert.equal(unknown.allowed, false);
  assert.match(unknown.reason, /unknown named operation/i);

  const provider = guard.dispatch({
    principal,
    operationId: "provider.invoke.openai",
    correlationId: "hardening2-provider-bypass"
  });
  assert.equal(provider.allowed, false);
  assert.match(provider.reason, /provider\/workflow/i);

  const workflow = guard.dispatch({
    principal,
    operationId: "workflow.execute.main",
    correlationId: "hardening2-workflow-bypass"
  });
  assert.equal(workflow.allowed, false);
  assert.match(workflow.reason, /provider\/workflow/i);
});

test("Hardening-2 denies conditional or unauthorized named dispatch", () => {
  const authority = new SecurityAuthority();
  const resolver = new CanonicalPrincipalResolver();
  const guard = new DefaultDenyDispatchGuard({
    securityAuthority: authority,
    principalResolver: resolver
  });
  guard.registerNamedOperation({
    operationId: "otto.hardening2.approval-route",
    capability: "context.update",
    resource: "context://draft/approval",
    handler: () => ({ executed: true })
  });
  const principal = createPrincipal();

  const denied = guard.dispatch({
    principal,
    operationId: "otto.hardening2.approval-route",
    requiresApproval: true,
    correlationId: "hardening2-approval-required"
  });
  assert.equal(denied.allowed, false);
  assert.match(denied.reason, /default-deny|approval/i);

  const auditEvents = authority.getAuditEvents({ correlationId: "hardening2-approval-required" });
  assert.ok(auditEvents.some((event) => event.what === "dispatch.authorization.denied"));
});
