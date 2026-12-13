import { createSecretStoreProviderForCurrentPlatform } from "./providers/os-secret-store-providers.js";

function assertNonEmpty(value, fieldName) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${fieldName} is required.`);
  }
}

function toIso(dateLike) {
  return new Date(dateLike).toISOString();
}

function determineApprovalLevel(constraints = {}) {
  return constraints.approvalLevel ?? "low";
}

export class SecretAuthority {
  constructor(options = {}) {
    if (!options.securityAuthority) {
      throw new Error("securityAuthority is required.");
    }
    this.securityAuthority = options.securityAuthority;
    this.secretStoreProvider = options.secretStoreProvider ?? createSecretStoreProviderForCurrentPlatform();
  }

  registerSecret(input) {
    assertNonEmpty(input.handle, "handle");
    assertNonEmpty(input.ownerPrincipalId, "ownerPrincipalId");
    if (typeof input.secretValue !== "string" || input.secretValue.length === 0) {
      throw new Error("secretValue is required for registration.");
    }

    return this.secretStoreProvider.storeSecret({
      handle: input.handle,
      ownerPrincipalId: input.ownerPrincipalId,
      secretValue: input.secretValue,
      metadata: input.metadata ?? {},
      constraints: input.constraints ?? {},
      createdAt: input.createdAt ?? new Date().toISOString()
    });
  }

  getSecretHandle(handle) {
    return this.secretStoreProvider.getSecretMetadata(handle);
  }

  listSecretHandles() {
    return this.secretStoreProvider.listSecretMetadata();
  }

  requestSecretLease(request) {
    assertNonEmpty(request.handle, "handle");
    assertNonEmpty(request.principalId, "principalId");
    assertNonEmpty(request.capabilityGrantId, "capabilityGrantId");

    const secret = this.secretStoreProvider.getSecretMetadata(request.handle);
    if (!secret) {
      return this.#denyLease(request, "Unknown secret handle.");
    }

    const constraints = secret.constraints ?? {};
    const approvalLevel = determineApprovalLevel(constraints);
    const now = new Date();
    const maxDurationMinutes = constraints.maxDurationMinutes ?? 60;
    const requestedDurationMinutes = request.requestedDurationMinutes ?? maxDurationMinutes;
    const effectiveDurationMinutes = Math.min(requestedDurationMinutes, maxDurationMinutes);
    const expiresAt = toIso(now.getTime() + effectiveDurationMinutes * 60 * 1000);
    const usageLimit = constraints.usageLimit ?? request.usageLimit ?? null;

    if (Array.isArray(constraints.allowedPrincipalIds) && constraints.allowedPrincipalIds.length > 0) {
      if (!constraints.allowedPrincipalIds.includes(request.principalId)) {
        return this.#denyLease(request, "Principal is not allowed for this secret handle.");
      }
    }

    if (Array.isArray(constraints.allowedMachines) && constraints.allowedMachines.length > 0) {
      if (!request.machineId || !constraints.allowedMachines.includes(request.machineId)) {
        return this.#denyLease(request, "Machine is not allowed for this secret handle.");
      }
    }

    const grantValidation = this.securityAuthority.validateGrant(request.capabilityGrantId, {
      subjectPrincipalId: request.principalId,
      capability: request.capability,
      resource: request.resource
    });
    if (!grantValidation.valid) {
      return this.#denyLease(request, `Capability grant invalid: ${grantValidation.reason}`);
    }

    if (approvalLevel === "medium" || approvalLevel === "high") {
      if (!request.approvalArtifact) {
        return this.#denyLease(request, `Approval artifact is required for ${approvalLevel} risk.`);
      }
      const approvalValidation = this.securityAuthority.validateApproval(request.approvalArtifact, {
        expectedDigest: request.approvalArtifact.digest,
        expectedIssuer: request.approvalArtifact.issuingAuthority
      });
      if (!approvalValidation.valid) {
        return this.#denyLease(request, `Approval validation failed: ${approvalValidation.reason}`);
      }
    }

    const lease = this.secretStoreProvider.createLease({
      handle: request.handle,
      principalId: request.principalId,
      capabilityGrantId: request.capabilityGrantId,
      machineId: request.machineId,
      approvalLevel,
      usageLimit,
      expiresAt,
      createdAt: now.toISOString()
    });

    this.#recordAudit("secret.lease.issued", request.principalId, request.handle, "success", request.correlationId, {
      approvalLevel,
      usageLimit,
      expiresAt
    });

    return {
      allowed: true,
      lease
    };
  }

  mediateResourceUsage(request) {
    const lease = this.secretStoreProvider.getLease(request.leaseId);
    if (!lease) {
      return this.#denyUsage(request, "Unknown lease.");
    }

    if (Date.parse(lease.expiresAt) <= Date.now()) {
      return this.#denyUsage(
        {
          ...request,
          principalId: lease.principalId,
          handle: lease.handle
        },
        "Lease expired."
      );
    }

    if (lease.usageLimit !== null && lease.usageCount >= lease.usageLimit) {
      return this.#denyUsage(
        {
          ...request,
          principalId: lease.principalId,
          handle: lease.handle
        },
        "Lease usage limit exceeded."
      );
    }

    const accessReference = this.secretStoreProvider.createAccessReference(
      request.leaseId,
      request.resourceOperation
    );
    const updatedLease = this.secretStoreProvider.incrementLeaseUse(request.leaseId);

    this.#recordAudit(
      "secret.usage.allowed",
      updatedLease.principalId,
      updatedLease.handle,
      "success",
      request.correlationId,
      {
        operation: request.resourceOperation,
        resourceTarget: request.resourceTarget,
        usageCount: updatedLease.usageCount,
        usageLimit: updatedLease.usageLimit
      }
    );

    return {
      allowed: true,
      credentialExposed: false,
      handle: updatedLease.handle,
      accessReference,
      lease: updatedLease
    };
  }

  #denyLease(request, reason) {
    this.#recordAudit("secret.lease.denied", request.principalId ?? "unknown", request.handle, "denied", request.correlationId, {
      reason
    });
    return {
      allowed: false,
      reason
    };
  }

  #denyUsage(request, reason) {
    this.#recordAudit(
      "secret.usage.denied",
      request.principalId ?? "unknown",
      request.handle ?? "unknown",
      "denied",
      request.correlationId,
      {
        reason
      }
    );
    return {
      allowed: false,
      reason,
      credentialExposed: false
    };
  }

  #recordAudit(eventType, principalId, handle, outcome, correlationId, details) {
    this.securityAuthority.recordAudit({
      contractVersion: "1.0.0",
      eventId: `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      who: {
        principalId,
        issuer: "secret-authority",
        type: "service"
      },
      what: eventType,
      when: new Date().toISOString(),
      where: "secret-authority",
      why: `Secret authority event for handle '${handle}'.`,
      outcome,
      correlationId: correlationId ?? `corr-${Date.now()}`,
      details
    });
  }
}
