import { InMemoryPolicyProvider } from "./in-memory-policy-provider.js";

export function createBaselinePolicyProvider() {
  const provider = new InMemoryPolicyProvider();

  provider.registerPolicy({
    id: "approval-required-extension",
    evaluate(_principal, request) {
      if (request.extensions?.requiresApproval === true) {
        return {
          outcome: "approval-required",
          reason: "Request requires explicit approval according to request extensions.",
          approvalRequirements: [
            {
              authority: "approval-authority",
              rationale: "Request explicitly marked as approval-required."
            }
          ]
        };
      }

      return null;
    }
  });

  provider.registerPolicy({
    id: "default-allow",
    evaluate() {
      return {
        outcome: "allow",
        reason: "Request accepted by baseline policy."
      };
    }
  });

  return provider;
}
