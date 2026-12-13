import { ensureValid, isExpired, nowIso, validateAuthorizationDecision, validateAuthorizationRequest, validatePrincipalIdentity } from "./common.js";

export class AuthorizationService {
  constructor(options = {}) {
    this.policyEvaluator = options.policyEvaluator ?? null;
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

    if (request.extensions?.requiresApproval === true) {
      return this.#buildDecision(
        request,
        "conditional",
        "Approval required before capability can be exercised.",
        ["policy://otto/security/approval-required/v1"],
        [
          {
            authority: "approval-authority",
            rationale: "Request marked as requiring approval."
          }
        ]
      );
    }

    return this.#buildDecision(
      request,
      "allowed",
      "Request validated and accepted by baseline authority policy.",
      ["policy://otto/security/baseline-allow/v1"]
    );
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
}
