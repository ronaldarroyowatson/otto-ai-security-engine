import * as pluginContractsNamespace from "@otto/plugin-contracts";

const contracts = pluginContractsNamespace?.default ?? pluginContractsNamespace;

export const {
  validatePrincipalIdentity,
  validateAuthorizationRequest,
  validateAuthorizationDecision,
  validateCapabilityGrant,
  validateApprovalArtifact,
  validateAuditEvent
} = contracts;

export function ensureValid(result, label) {
  if (!result.valid) {
    throw new Error(`${label} validation failed: ${result.errors.join("; ")}`);
  }
}

export function isExpired(isoTimestamp, now = new Date()) {
  if (!isoTimestamp) {
    return false;
  }
  return Date.parse(isoTimestamp) <= now.getTime();
}

export function nowIso() {
  return new Date().toISOString();
}

export function randomId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
