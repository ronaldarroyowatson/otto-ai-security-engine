import test from "node:test";
import assert from "node:assert/strict";
import {
  LinuxJournaldAuditProvider,
  MacosUnifiedLoggingAuditProvider,
  ProviderNormalizationLayer,
  WindowsEventLogAuditProvider
} from "../src/index.js";

function createAuditEvent() {
  return {
    contractVersion: "1.0.0",
    eventId: "audit-os-1",
    who: {
      principalId: "linux:1001",
      issuer: "os://linux-account",
      type: "user"
    },
    what: "authorization.decision",
    when: new Date().toISOString(),
    where: "os-provider-test",
    why: "validation",
    outcome: "success",
    correlationId: "corr-os"
  };
}

test("OS audit providers record Otto semantic events with provider transport metadata", () => {
  const windowsProvider = new WindowsEventLogAuditProvider();
  const macProvider = new MacosUnifiedLoggingAuditProvider();
  const linuxProvider = new LinuxJournaldAuditProvider();

  const windowsRecord = windowsProvider.append(createAuditEvent());
  const macRecord = macProvider.append(createAuditEvent());
  const linuxRecord = linuxProvider.append(createAuditEvent());

  assert.ok(windowsRecord.provider.transport.status.length > 0);
  assert.ok(macRecord.provider.transport.status.length > 0);
  assert.ok(linuxRecord.provider.transport.status.length > 0);
});

test("provider normalization layer normalizes identity and audit outputs", () => {
  const normalizer = new ProviderNormalizationLayer();
  const normalizedIdentity = normalizer.normalizeIdentityResult({
    normalized: {
      platform: "linux",
      stableId: "1001",
      displayName: "otto-linux"
    },
    principal: {
      principalId: "linux:1001",
      issuer: "os://linux-account",
      type: "user",
      trustSource: "workload-identity"
    }
  });
  assert.equal(normalizedIdentity.platform, "linux");

  const normalizedAudit = normalizer.normalizeAuditRecord({
    ...createAuditEvent(),
    provider: {
      platform: "linux",
      providerName: "linux-journald",
      transport: {
        status: "available"
      }
    }
  });
  assert.equal(normalizedAudit.provider.providerName, "linux-journald");
});
