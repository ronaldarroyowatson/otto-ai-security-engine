const VALID_ISSUER_TYPES = new Set(["authority", "system", "plugin", "future"]);
const VALID_ISSUER_STATUSES = new Set(["active", "suspended", "revoked"]);
const VALID_TRUST_LEVELS = new Set(["low", "medium", "high", "system"]);

function assertOneOf(value, allowedValues, label) {
  if (!allowedValues.has(value)) {
    throw new Error(`${label} must be one of: ${Array.from(allowedValues).join(", ")}.`);
  }
}

export class IssuerRegistry {
  constructor() {
    this.issuers = new Map();
  }

  registerIssuer(metadata) {
    if (typeof metadata.issuerId !== "string" || metadata.issuerId.trim().length === 0) {
      throw new Error("issuerId is required.");
    }

    assertOneOf(metadata.issuerType, VALID_ISSUER_TYPES, "issuerType");
    assertOneOf(metadata.status, VALID_ISSUER_STATUSES, "status");
    assertOneOf(metadata.trustLevel, VALID_TRUST_LEVELS, "trustLevel");

    const stored = {
      issuerId: metadata.issuerId,
      issuerType: metadata.issuerType,
      status: metadata.status,
      trustLevel: metadata.trustLevel,
      createdAt: metadata.createdAt ?? new Date().toISOString(),
      revokedAt: metadata.revokedAt,
      revocationReason: metadata.revocationReason,
      metadata: metadata.metadata ?? {}
    };

    this.issuers.set(stored.issuerId, stored);
    return { ...stored };
  }

  getIssuer(issuerId) {
    const issuer = this.issuers.get(issuerId);
    return issuer ? { ...issuer } : null;
  }

  setIssuerStatus(issuerId, status, options = {}) {
    const existing = this.issuers.get(issuerId);
    if (!existing) {
      return null;
    }

    assertOneOf(status, VALID_ISSUER_STATUSES, "status");
    const updated = {
      ...existing,
      status,
      revokedAt: status === "revoked" ? (options.revokedAt ?? new Date().toISOString()) : existing.revokedAt,
      revocationReason: status === "revoked" ? (options.revocationReason ?? "revoked") : existing.revocationReason
    };
    this.issuers.set(issuerId, updated);
    return { ...updated };
  }

  isIssuerTrusted(issuerId) {
    const issuer = this.issuers.get(issuerId);
    if (!issuer) {
      return false;
    }
    return issuer.status === "active" && issuer.trustLevel !== "low";
  }

  listIssuers(filter = {}) {
    return Array.from(this.issuers.values())
      .filter((issuer) => {
        if (filter.issuerType && issuer.issuerType !== filter.issuerType) {
          return false;
        }
        if (filter.status && issuer.status !== filter.status) {
          return false;
        }
        if (filter.trustLevel && issuer.trustLevel !== filter.trustLevel) {
          return false;
        }
        return true;
      })
      .map((issuer) => ({ ...issuer }));
  }
}
