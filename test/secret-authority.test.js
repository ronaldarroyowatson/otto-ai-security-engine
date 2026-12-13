import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import {
  CapabilityMediationService,
  MemoryOsSecretStoreProvider,
  SecretAuthority,
  SecurityAuthority,
  createDefaultSecretMediationScenarios,
  runSecretMediationSimulation
} from "../src/index.js";

const { PrincipalIdentityExample } = contracts;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function futureIso(hours = 2) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function createPrincipal() {
  const principal = clone(PrincipalIdentityExample);
  principal.expiresAt = futureIso(24);
  return principal;
}

function createAuthorityBundle() {
  const securityAuthority = new SecurityAuthority();
  const secretAuthority = new SecretAuthority({
    securityAuthority,
    secretStoreProvider: new MemoryOsSecretStoreProvider({
      platform: "simulated-os",
      providerName: "simulated-os-secret-store",
      readiness: { status: "available", checks: [{ check: "simulation", ok: true, detail: "unit-test" }] }
    })
  });
  return { securityAuthority, secretAuthority };
}

function registerDefaultHandles(secretAuthority, principalId) {
  secretAuthority.registerSecret({
    handle: "raspberrypi-admin",
    ownerPrincipalId: principalId,
    secretValue: "ssh-password",
    metadata: { category: "ssh", target: "raspberry-pi" },
    constraints: {
      approvalLevel: "low",
      maxDurationMinutes: 60,
      usageLimit: 5,
      allowedMachines: ["workstation-01"],
      allowedPrincipalIds: [principalId]
    }
  });
  secretAuthority.registerSecret({
    handle: "github-personal",
    ownerPrincipalId: principalId,
    secretValue: "ghp_token",
    metadata: { category: "api", target: "github" },
    constraints: {
      approvalLevel: "low",
      maxDurationMinutes: 60,
      usageLimit: 10,
      allowedMachines: ["workstation-01"],
      allowedPrincipalIds: [principalId]
    }
  });
  secretAuthority.registerSecret({
    handle: "openai-primary",
    ownerPrincipalId: principalId,
    secretValue: "openai_token",
    metadata: { category: "provider", target: "openai" },
    constraints: {
      approvalLevel: "low",
      maxDurationMinutes: 60,
      usageLimit: 10,
      allowedMachines: ["workstation-01"],
      allowedPrincipalIds: [principalId]
    }
  });
  secretAuthority.registerSecret({
    handle: "provider-access",
    ownerPrincipalId: principalId,
    secretValue: "provider_token",
    metadata: { category: "plugin", target: "plugin-host" },
    constraints: {
      approvalLevel: "medium",
      maxDurationMinutes: 60,
      usageLimit: 2,
      allowedMachines: ["workstation-01"],
      allowedPrincipalIds: [principalId]
    }
  });
}

test("secret authority registers handles without exposing secret values", () => {
  const principal = createPrincipal();
  const { secretAuthority } = createAuthorityBundle();

  const registered = secretAuthority.registerSecret({
    handle: "raspberrypi-admin",
    ownerPrincipalId: principal.principalId,
    secretValue: "super-secret",
    metadata: { target: "raspberry-pi" },
    constraints: {
      approvalLevel: "low",
      maxDurationMinutes: 60,
      usageLimit: 3,
      allowedMachines: ["workstation-01"],
      allowedPrincipalIds: [principal.principalId]
    }
  });

  assert.equal(registered.handle, "raspberrypi-admin");
  assert.equal("secretValue" in registered, false);

  const fetched = secretAuthority.getSecretHandle("raspberrypi-admin");
  assert.equal("secretValue" in fetched, false);
  assert.equal(fetched.provider.providerName, "simulated-os-secret-store");
});

test("secret authority enforces machine and principal constraints", () => {
  const principal = createPrincipal();
  const { securityAuthority, secretAuthority } = createAuthorityBundle();
  registerDefaultHandles(secretAuthority, principal.principalId);

  const grant = securityAuthority.issueGrant({
    contractVersion: "1.0.0",
    issuer: "capability-authority",
    subject: {
      principalId: principal.principalId,
      issuer: principal.issuer,
      type: principal.type
    },
    resource: "device://raspberrypi/admin",
    capability: "provider.invoke",
    scope: { resourcePath: "device://raspberrypi/admin" },
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(2)
  });

  const denied = secretAuthority.requestSecretLease({
    handle: "raspberrypi-admin",
    principalId: principal.principalId,
    capabilityGrantId: grant.grantId,
    capability: "provider.invoke",
    resource: "device://raspberrypi/admin",
    machineId: "workstation-02"
  });
  assert.equal(denied.allowed, false);
  assert.match(denied.reason, /machine/i);
});

test("capability mediation flow uses handles and never exposes raw credentials", () => {
  const principal = createPrincipal();
  const { securityAuthority, secretAuthority } = createAuthorityBundle();
  registerDefaultHandles(secretAuthority, principal.principalId);

  const approvalArtifact = securityAuthority.issueApproval({
    contractVersion: "1.0.0",
    issuingAuthority: "approval-authority",
    principal: {
      principalId: principal.principalId,
      issuer: principal.issuer,
      type: principal.type
    },
    action: "plugin.activate",
    resource: "plugin://trusted/diagnostics",
    digest: {
      algorithm: "sha256",
      value: "simulation-digest"
    },
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(1)
  });

  const mediation = new CapabilityMediationService({
    securityAuthority,
    secretAuthority
  });

  const scenarios = createDefaultSecretMediationScenarios(principal, {
    mediumRisk: approvalArtifact
  });
  const results = runSecretMediationSimulation(mediation, scenarios);

  for (const simulation of results) {
    assert.equal(simulation.result.allowed, true);
    assert.equal(simulation.result.credentialExposed, false);
    assert.equal("secretValue" in simulation.result, false);
  }

  const events = securityAuthority.getAuditEvents();
  const secretUsageEvents = events.filter((event) => String(event.what).startsWith("secret."));
  assert.ok(secretUsageEvents.length >= 4);
});

test("medium risk handle requires approval and enforces usage limits", () => {
  const principal = createPrincipal();
  const { securityAuthority, secretAuthority } = createAuthorityBundle();
  registerDefaultHandles(secretAuthority, principal.principalId);
  const mediation = new CapabilityMediationService({
    securityAuthority,
    secretAuthority
  });

  const deniedWithoutApproval = mediation.mediate({
    consumer: "plugin-host",
    operation: "plugin.activate",
    resource: "plugin://trusted/diagnostics",
    principal,
    secretHandle: "provider-access",
    machineId: "workstation-01",
    reason: "plugin-activation"
  });
  assert.equal(deniedWithoutApproval.allowed, false);

  const approvalArtifact = securityAuthority.issueApproval({
    contractVersion: "1.0.0",
    issuingAuthority: "approval-authority",
    principal: {
      principalId: principal.principalId,
      issuer: principal.issuer,
      type: principal.type
    },
    action: "plugin.activate",
    resource: "plugin://trusted/diagnostics",
    digest: {
      algorithm: "sha256",
      value: "plugin-approval-digest"
    },
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(1)
  });

  const firstAllowed = mediation.mediate({
    consumer: "plugin-host",
    operation: "plugin.activate",
    resource: "plugin://trusted/diagnostics",
    principal,
    secretHandle: "provider-access",
    machineId: "workstation-01",
    reason: "plugin-activation",
    approvalArtifact
  });
  assert.equal(firstAllowed.allowed, true);

  const secondAllowed = mediation.mediate({
    consumer: "plugin-host",
    operation: "plugin.activate",
    resource: "plugin://trusted/diagnostics",
    principal,
    secretHandle: "provider-access",
    machineId: "workstation-01",
    reason: "plugin-activation",
    approvalArtifact
  });
  assert.equal(secondAllowed.allowed, true);

  const allowedAtLimit = secretAuthority.mediateResourceUsage({
    leaseId: secondAllowed.lease.leaseId,
    resourceOperation: "plugin.activate",
    resourceTarget: "plugin://trusted/diagnostics"
  });
  assert.equal(allowedAtLimit.allowed, true);

  const deniedAfterLimit = secretAuthority.mediateResourceUsage({
    leaseId: secondAllowed.lease.leaseId,
    resourceOperation: "plugin.activate",
    resourceTarget: "plugin://trusted/diagnostics"
  });
  assert.equal(deniedAfterLimit.allowed, false);
  assert.match(deniedAfterLimit.reason, /limit/i);
});
