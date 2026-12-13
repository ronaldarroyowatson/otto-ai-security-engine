import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import { AuthorizationService, InMemoryPolicyProvider } from "../src/index.js";

const { AuthorizationRequestExample, PrincipalIdentityExample } = contracts;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

test("in-memory policy provider supports allow/deny/conditional/approval-required outcomes", () => {
  const provider = new InMemoryPolicyProvider();
  provider.registerPolicy({
    id: "deny-write",
    evaluate(_principal, request) {
      if (request.capability === "filesystem.write") {
        return {
          outcome: "deny",
          reason: "Write capability denied by policy."
        };
      }
      return null;
    }
  });
  provider.registerPolicy({
    id: "approval-required-network",
    evaluate(_principal, request) {
      if (request.capability === "network.connect") {
        return {
          outcome: "approval-required",
          reason: "Network access requires approval."
        };
      }
      return null;
    }
  });
  provider.registerPolicy({
    id: "conditional-provider",
    evaluate(_principal, request) {
      if (request.capability === "provider.invoke") {
        return {
          outcome: "conditional",
          reason: "Provider invoke requires additional runtime context.",
          approvalRequirements: [
            {
              authority: "authorization-authority",
              rationale: "Provider operation is high impact."
            }
          ]
        };
      }
      return null;
    }
  });
  provider.registerPolicy({
    id: "allow-default",
    evaluate() {
      return {
        outcome: "allow",
        reason: "Default allow policy."
      };
    }
  });

  const authorizationService = new AuthorizationService({ policyProvider: provider });
  const principal = clone(PrincipalIdentityExample);

  const denyRequest = {
    ...clone(AuthorizationRequestExample),
    capability: "filesystem.write"
  };
  assert.equal(authorizationService.authorize(principal, denyRequest).outcome, "denied");

  const approvalRequest = {
    ...clone(AuthorizationRequestExample),
    capability: "network.connect"
  };
  assert.equal(authorizationService.authorize(principal, approvalRequest).outcome, "conditional");

  const conditionalRequest = {
    ...clone(AuthorizationRequestExample),
    capability: "provider.invoke"
  };
  const conditionalDecision = authorizationService.authorize(principal, conditionalRequest);
  assert.equal(conditionalDecision.outcome, "conditional");
  assert.ok(conditionalDecision.approvalRequirements.length > 0);

  const allowRequest = {
    ...clone(AuthorizationRequestExample),
    capability: "filesystem.read"
  };
  assert.equal(authorizationService.authorize(principal, allowRequest).outcome, "allowed");
});
