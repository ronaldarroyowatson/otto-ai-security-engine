import test from "node:test";
import assert from "node:assert/strict";
import { IssuerRegistry } from "../src/index.js";

test("issuer registry supports metadata, status transitions, and trust checks", () => {
  const registry = new IssuerRegistry();
  registry.registerIssuer({
    issuerId: "issuer://authority/security-core",
    issuerType: "authority",
    status: "active",
    trustLevel: "high"
  });

  assert.equal(registry.isIssuerTrusted("issuer://authority/security-core"), true);

  const revoked = registry.setIssuerStatus("issuer://authority/security-core", "revoked", {
    revocationReason: "key-compromise"
  });
  assert.equal(revoked.status, "revoked");
  assert.equal(registry.isIssuerTrusted("issuer://authority/security-core"), false);
});
