import { nowIso } from "../authority/common.js";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function toSubject(principal) {
  return {
    principalId: principal.principalId,
    issuer: principal.issuer,
    type: principal.type
  };
}

export class DefaultDenyDispatchGuard {
  constructor(options = {}) {
    if (!options.securityAuthority) {
      throw new Error("securityAuthority is required.");
    }
    if (!options.principalResolver) {
      throw new Error("principalResolver is required.");
    }
    this.securityAuthority = options.securityAuthority;
    this.principalResolver = options.principalResolver;
    this.namedOperations = new Map();
  }

  registerNamedOperation(operation) {
    if (!operation || typeof operation.operationId !== "string" || operation.operationId.trim().length === 0) {
      throw new Error("Named operationId is required.");
    }
    if (typeof operation.capability !== "string" || operation.capability.trim().length === 0) {
      throw new Error(`Capability is required for named operation '${operation.operationId}'.`);
    }
    if (typeof operation.resource !== "string" || operation.resource.trim().length === 0) {
      throw new Error(`Resource is required for named operation '${operation.operationId}'.`);
    }
    if (typeof operation.handler !== "function") {
      throw new Error(`Handler is required for named operation '${operation.operationId}'.`);
    }

    const registered = {
      operationId: operation.operationId,
      capability: operation.capability,
      resource: operation.resource,
      scope: clone(operation.scope ?? {}),
      handler: operation.handler
    };
    this.namedOperations.set(operation.operationId, registered);
    return clone({
      operationId: registered.operationId,
      capability: registered.capability,
      resource: registered.resource,
      scope: registered.scope
    });
  }

  listNamedOperations() {
    return Array.from(this.namedOperations.values()).map((operation) => ({
      operationId: operation.operationId,
      capability: operation.capability,
      resource: operation.resource,
      scope: clone(operation.scope)
    }));
  }

  dispatch(request = {}) {
    const correlationId = request.correlationId ?? `dispatch-${Date.now()}`;
    const principalResolution = this.principalResolver.resolve({
      principal: request.principal,
      platform: request.platform,
      rawIdentity: request.rawIdentity,
      context: request.context
    });

    if (!principalResolution.resolved) {
      return this.#deny(request, correlationId, principalResolution.reason, "principal-resolution.denied");
    }

    const principal = principalResolution.principal;
    const operationId = request.operationId;
    if (typeof operationId !== "string" || operationId.trim().length === 0) {
      return this.#deny(request, correlationId, "Operation ID is required.", "dispatch.operation.denied", principal);
    }

    if (request.dispatchMode === "generic") {
      return this.#deny(request, correlationId, "Generic dispatch is prohibited.", "dispatch.generic.denied", principal);
    }

    if (this.#isDirectBypassOperation(operationId)) {
      return this.#deny(request, correlationId, "Direct provider/workflow execution bypass is prohibited.", "dispatch.bypass.denied", principal);
    }

    const operation = this.namedOperations.get(operationId);
    if (!operation) {
      return this.#deny(request, correlationId, `Unknown named operation '${operationId}'.`, "dispatch.operation.denied", principal);
    }

    const authorizationRequest = {
      contractVersion: "1.0.0",
      subject: toSubject(principal),
      resource: operation.resource,
      action: operation.operationId,
      capability: operation.capability,
      scope: {
        ...clone(operation.scope),
        resourcePath: operation.resource,
        correlationId
      },
      reason: "Hardening-2 named dispatch authorization.",
      correlationId,
      requestedAt: nowIso(),
      extensions: {
        requiresApproval: request.requiresApproval === true
      }
    };

    const decision = this.securityAuthority.authorize(principal, authorizationRequest);
    if (decision.outcome !== "allowed") {
      return this.#deny(
        request,
        correlationId,
        decision.outcome === "conditional" ? "Approval-required dispatch was denied by default-deny." : decision.reason,
        "dispatch.authorization.denied",
        principal,
        decision
      );
    }

    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who: toSubject(principal),
      what: "dispatch.named.allowed",
      when: nowIso(),
      where: "default-deny-dispatch-guard",
      why: "Named dispatch authorized.",
      outcome: "success",
      correlationId,
      details: {
        operationId: operation.operationId,
        capability: operation.capability,
        resource: operation.resource
      }
    });

    return {
      allowed: true,
      principal,
      operationId: operation.operationId,
      correlationId,
      result: operation.handler({
        principal,
        operationId: operation.operationId,
        resource: operation.resource,
        scope: clone(operation.scope),
        payload: clone(request.payload ?? {})
      })
    };
  }

  #isDirectBypassOperation(operationId) {
    const normalized = operationId.toLowerCase();
    return (
      normalized.startsWith("provider.") ||
      normalized.startsWith("provider/") ||
      normalized.startsWith("workflow.") ||
      normalized.startsWith("workflow/") ||
      normalized.startsWith("model.") ||
      normalized.startsWith("tool.")
    );
  }

  #deny(request, correlationId, reason, what, principal = null, decision = null) {
    const who = principal
      ? toSubject(principal)
      : {
          principalId: "unknown",
          issuer: "unresolved",
          type: "unknown"
        };
    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who,
      what,
      when: nowIso(),
      where: "default-deny-dispatch-guard",
      why: reason,
      outcome: "denied",
      correlationId,
      details: {
        operationId: request.operationId ?? null,
        dispatchMode: request.dispatchMode ?? "named",
        reason,
        decisionOutcome: decision?.outcome ?? null
      }
    });
    return {
      allowed: false,
      reason,
      principal: principal ?? null,
      correlationId
    };
  }
}
