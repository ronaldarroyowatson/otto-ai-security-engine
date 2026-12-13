import { ensureValid, isExpired, nowIso, validateAuthorizationDecision, validateAuthorizationRequest, validatePrincipalIdentity } from "./common.js";
import { createBaselinePolicyProvider } from "./policy/baseline-policy-provider.js";

export class AuthorizationService {
  constructor(options = {}) {
    this.policyEvaluator = options.policyEvaluator ?? null;
    this.policyProvider = options.policyProvider ?? createBaselinePolicyProvider();
  }

  registerPolicy(policy) {
    if (!this.policyProvider || typeof this.policyProvider.registerPolicy !== "function") {
      throw new Error("Policy provider does not support policy registration.");
    }
    return this.policyProvider.registerPolicy(policy);
  }

  authorize(principal, request) {
    ensureValid(validatePrincipalIdentity(principal), "principal");
    ensureValid(validateAuthorizationRequest(request), "authorizationRequest");

    if (principal.principalId !== request.subject.principalId) {
      return this.#buildDecision(request, "denied", "Principal does not match request subject.");
    }

    if (isExpired(principal.expiresAt)) {
      return this.#buildDecision(request, "denied", "Principal identity is expired.");
    }

    if (this.policyEvaluator) {
      const evaluatedDecision = this.policyEvaluator(principal, request);
      if (evaluatedDecision) {
        return this.#validatedDecision(evaluatedDecision);
      }
    }

    const policyDecision = this.policyProvider.evaluate(principal, request);
    if (policyDecision) {
      const normalizedOutcome = this.#normalizeOutcome(policyDecision.outcome);
      const approvalRequirements =
        normalizedOutcome === "conditional" && (!policyDecision.approvalRequirements || policyDecision.approvalRequirements.length === 0)
          ? [
              {
                authority: "approval-authority",
                rationale: "Conditional outcome requires approval before execution."
              }
            ]
          : (policyDecision.approvalRequirements ?? []);

      return this.#buildDecision(
        request,
        normalizedOutcome,
        policyDecision.reason ?? "Policy evaluated request.",
        policyDecision.policyReferences ?? ["policy://otto/security/default/v1"],
        approvalRequirements
      );
    }

    return this.#buildDecision(request, "allowed", "Request validated and accepted.");
  }

  #buildDecision(
    request,
    outcome,
    reason,
    policyReferences = ["policy://otto/security/default/v1"],
    approvalRequirements = []
  ) {
    const decision = {
      contractVersion: request.contractVersion,
      requestCorrelationId: request.correlationId,
      outcome,
      reason,
      decidedAt: nowIso(),
      policyReferences,
      approvalRequirements
    };

    return this.#validatedDecision(decision);
  }

  #validatedDecision(decision) {
    ensureValid(validateAuthorizationDecision(decision), "authorizationDecision");
    return decision;
  }

  #normalizeOutcome(outcome) {
    if (outcome === "allow") {
      return "allowed";
    }
    if (outcome === "deny") {
      return "denied";
    }
    if (outcome === "approval-required") {
      return "conditional";
    }
    return outcome;
  }
}
