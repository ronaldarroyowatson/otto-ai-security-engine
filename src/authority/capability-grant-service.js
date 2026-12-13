import { ensureValid, isExpired, nowIso, randomId, validateCapabilityGrant } from "./common.js";

export class CapabilityGrantService {
  constructor(options = {}) {
    this.grants = new Map();
    this.defaultIssuer = options.defaultIssuer ?? "capability-authority";
  }

  issueGrant(inputGrant) {
    const grant = {
      ...inputGrant,
      grantId: inputGrant.grantId ?? randomId("grant"),
      issuer: inputGrant.issuer ?? this.defaultIssuer,
      issuedAt: inputGrant.issuedAt ?? nowIso()
    };

    ensureValid(validateCapabilityGrant(grant), "capabilityGrant");
    if (this.grants.has(grant.grantId)) {
      throw new Error(`Grant '${grant.grantId}' already exists.`);
    }
    this.grants.set(grant.grantId, { ...grant });
    return { ...grant };
  }

  validateGrant(grantId, context = {}) {
    const grant = this.grants.get(grantId);
    if (!grant) {
      return { valid: false, reason: `Unknown grant '${grantId}'.` };
    }

    const validation = validateCapabilityGrant(grant);
    if (!validation.valid) {
      return { valid: false, reason: validation.errors.join("; ") };
    }

    if (grant.revokedAt) {
      return { valid: false, reason: "Grant has been revoked.", grant: { ...grant } };
    }

    const now = context.at ? new Date(context.at) : new Date();
    if (isExpired(grant.expiresAt, now)) {
      return { valid: false, reason: "Grant has expired.", grant: { ...grant } };
    }

    if (context.subjectPrincipalId && context.subjectPrincipalId !== grant.subject.principalId) {
      return { valid: false, reason: "Grant subject does not match context subject.", grant: { ...grant } };
    }

    if (context.resource && context.resource !== grant.resource) {
      return { valid: false, reason: "Grant resource does not match context resource.", grant: { ...grant } };
    }

    if (context.capability && context.capability !== grant.capability) {
      return { valid: false, reason: "Grant capability does not match context capability.", grant: { ...grant } };
    }

    return { valid: true, reason: "Grant is valid.", grant: { ...grant } };
  }

  getGrant(grantId) {
    const grant = this.grants.get(grantId);
    return grant ? { ...grant } : null;
  }

  revokeGrant(grantId, revocationReason, revokedAt = nowIso()) {
    const grant = this.grants.get(grantId);
    if (!grant) {
      return { revoked: false, reason: `Unknown grant '${grantId}'.` };
    }

    const updatedGrant = {
      ...grant,
      revokedAt,
      revocationReason: revocationReason ?? "revoked",
      revocationReference: grant.revocationReference ?? randomId("revoke")
    };
    ensureValid(validateCapabilityGrant(updatedGrant), "capabilityGrant");
    this.grants.set(grantId, updatedGrant);
    return { revoked: true, grant: { ...updatedGrant } };
  }
}
