import test from "node:test";
import assert from "node:assert/strict";
import {
  IntegrationSimulationEnvironment,
  ProviderNormalizationLayer,
  SecurityAuthorityApprovalAdapter,
  SecurityAuthorityAuditAdapter,
  SecurityAuthorityAuthorizationAdapter,
  SecurityAuthorityCapabilityAdapter,
  createSecurityAuthorityWithOsProviders,
  createDefaultCapabilityMapper
} from "../src/index.js";

test("integration simulation verifies request, grant, approval, and audit flow without Maestro integration", () => {
  const providerBundle = createSecurityAuthorityWithOsProviders();
  const authority = providerBundle.authority;
  const simulation = new IntegrationSimulationEnvironment({
    identityMappingService: providerBundle.identityMappingService,
    authorizationAdapter: new SecurityAuthorityAuthorizationAdapter(authority),
    capabilityAdapter: new SecurityAuthorityCapabilityAdapter(authority),
    approvalAdapter: new SecurityAuthorityApprovalAdapter(authority),
    auditAdapter: new SecurityAuthorityAuditAdapter(authority),
    capabilityMapper: createDefaultCapabilityMapper(),
    normalizationLayer: new ProviderNormalizationLayer()
  });

  const result = simulation.runSimulation({
    platform: "linux",
    rawIdentity: {
      uid: 1002,
      gid: 1002,
      username: "sim-user"
    },
    consumer: "maestro",
    operation: "filesystem.write",
    resource: "workspace:/project/file.txt",
    reason: "simulation",
    grantExpiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    approvalExpiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
  });

  assert.equal(result.request.capability, "filesystem.write");
  assert.ok(result.decision.outcome === "conditional" || result.decision.outcome === "allowed");
  if (result.decision.outcome === "conditional") {
    assert.equal(result.approvalValidation.valid, true);
  }
  assert.equal(result.grantValidation.valid, true);
  assert.ok(result.auditEvents.length > 0);
  assert.ok(result.normalizedIdentity);
  assert.ok(result.normalizedAuditEvents);
});
