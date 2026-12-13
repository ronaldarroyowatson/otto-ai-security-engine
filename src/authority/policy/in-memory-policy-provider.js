import { PolicyProvider } from "./policy-provider.js";

export class InMemoryPolicyProvider extends PolicyProvider {
  constructor() {
    super();
    this.policies = [];
  }

  registerPolicy(policy) {
    if (!policy || typeof policy.id !== "string" || policy.id.trim().length === 0) {
      throw new Error("Policy must include a non-empty id.");
    }
    if (typeof policy.evaluate !== "function") {
      throw new Error(`Policy '${policy.id}' must expose an evaluate(principal, request) function.`);
    }
    this.policies.push(policy);
    return policy;
  }

  evaluate(principal, request) {
    for (const policy of this.policies) {
      const decision = policy.evaluate(principal, request);
      if (decision) {
        return {
          ...decision,
          policyReferences:
            decision.policyReferences && decision.policyReferences.length > 0
              ? decision.policyReferences
              : [`policy://otto/security/${policy.id}/v1`]
        };
      }
    }

    return null;
  }
}
