import { isExpired, validatePrincipalIdentity } from "../authority/common.js";

export class CanonicalPrincipalResolver {
  constructor(options = {}) {
    this.identityMappingService = options.identityMappingService ?? null;
    this.revokedPrincipalIds = new Set(options.revokedPrincipalIds ?? []);
  }

  revokePrincipal(principalId, reason = "revoked") {
    if (typeof principalId !== "string" || principalId.trim().length === 0) {
      throw new Error("principalId is required.");
    }
    this.revokedPrincipalIds.add(principalId);
    return {
      revoked: true,
      principalId,
      reason
    };
  }

  resolve(input = {}) {
    let principal = input.principal ?? null;

    if (!principal && input.platform && input.rawIdentity) {
      if (!this.identityMappingService) {
        return {
          resolved: false,
          reason: "Identity mapping service is not configured.",
          principal: null
        };
      }
      const mapped = this.identityMappingService.mapIdentity(input.platform, input.rawIdentity, input.context ?? {});
      principal = mapped.principal;
    }

    if (!principal || typeof principal !== "object") {
      return {
        resolved: false,
        reason: "Canonical principal identity is missing.",
        principal: null
      };
    }

    for (const field of ["principalId", "issuer", "type", "expiresAt"]) {
      if (typeof principal[field] !== "string" || principal[field].trim().length === 0) {
        return {
          resolved: false,
          reason: `Invalid principal identity: ${field} is required.`,
          principal: null
        };
      }
    }

    const validation = validatePrincipalIdentity(principal);
    if (!validation.valid) {
      return {
        resolved: false,
        reason: `Invalid principal identity: ${validation.errors.join("; ")}`,
        principal: null
      };
    }

    if (isExpired(principal.expiresAt)) {
      return {
        resolved: false,
        reason: "Principal identity is expired.",
        principal: null
      };
    }

    if (this.revokedPrincipalIds.has(principal.principalId)) {
      return {
        resolved: false,
        reason: "Principal identity is revoked.",
        principal: null
      };
    }

    return {
      resolved: true,
      reason: "Canonical principal identity resolved.",
      principal
    };
  }
}
