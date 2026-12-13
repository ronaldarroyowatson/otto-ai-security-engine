import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import contracts from "@otto/plugin-contracts";
import {
  CorrelationPersistenceStore,
  SecurityAuthority,
  Wave2aControlledMutationRolloutService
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

function createApproval(authority, principal, action, resourceId) {
  return authority.issueApproval({
    contractVersion: "1.0.0",
    issuingAuthority: "approval-authority",
    principal: {
      principalId: principal.principalId,
      issuer: principal.issuer,
      type: principal.type
    },
    action,
    resource: resourceId,
    digest: {
      algorithm: "sha256",
      value: `digest-${action}-${resourceId}`
    },
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(1)
  });
}

test("correlation store persists durable records and supports lifecycle summary", () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "otto-wave2a-correlation-"));
  const storagePath = path.join(tempDir, "correlation.json");
  try {
    const authority = new SecurityAuthority();
    const correlationStore = new CorrelationPersistenceStore({ storagePath });
    const service = new Wave2aControlledMutationRolloutService({
      securityAuthority: authority,
      correlationStore
    });
    const principal = createPrincipal();

    const envelope = service.createMutationEnvelope({
      principal,
      resourceId: "prompt://draft/durable",
      ownerId: principal.principalId,
      baseVersion: 0,
      targetOperation: "prompt.draft.create",
      requestPayload: { title: "Durable", body: "v1" },
      machineId: "maestro-shell",
      correlationId: "wave2a-durable"
    });
    const createResult = service.createPromptDraft({
      envelope,
      title: "Durable",
      body: "v1",
      machineId: "maestro-shell"
    });
    assert.equal(createResult.allowed, true);

    const reloadedStore = new CorrelationPersistenceStore({ storagePath });
    const reloadedRecords = reloadedStore.query({ correlationId: "wave2a-durable" });
    assert.ok(reloadedRecords.length >= 2);
    const summary = reloadedStore.getLifecycleSummary();
    assert.equal(summary.storageMode, "file-backed");
    assert.ok(summary.totalRecords >= 2);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("stale-base detection blocks concurrent drifted updates", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2aControlledMutationRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  const createEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/stale",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "prompt.draft.create",
    requestPayload: { title: "Stale", body: "v1" },
    machineId: "maestro-shell",
    correlationId: "wave2a-stale-create"
  });
  service.createPromptDraft({
    envelope: createEnvelope,
    title: "Stale",
    body: "v1",
    machineId: "maestro-shell"
  });

  const approval = createApproval(authority, principal, "prompt.draft.update", "prompt://draft/stale");
  const firstEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/stale",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "prompt.draft.update",
    requestPayload: { body: "v2" },
    approvalArtifact: approval,
    machineId: "maestro-shell",
    correlationId: "wave2a-stale-first"
  });
  const secondEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/stale",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "prompt.draft.update",
    requestPayload: { body: "v3" },
    approvalArtifact: approval,
    machineId: "maestro-shell",
    correlationId: "wave2a-stale-second"
  });

  const firstResult = service.updatePromptDraft({
    envelope: firstEnvelope,
    body: "v2",
    machineId: "maestro-shell"
  });
  assert.equal(firstResult.allowed, true);

  const staleResult = service.updatePromptDraft({
    envelope: secondEnvelope,
    body: "v3",
    machineId: "maestro-shell"
  });
  assert.equal(staleResult.allowed, false);
  assert.match(staleResult.reason, /stale base/i);
});

test("rollback chain integrity checks block tampered lineage", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2aControlledMutationRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  const createEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/lineage",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "prompt.draft.create",
    requestPayload: { title: "Lineage", body: "v1" },
    machineId: "maestro-shell",
    correlationId: "wave2a-lineage-create"
  });
  service.createPromptDraft({
    envelope: createEnvelope,
    title: "Lineage",
    body: "v1",
    machineId: "maestro-shell"
  });

  const draft = service.promptDrafts.get("prompt://draft/lineage");
  draft.history[0].chainHash = "tampered-chain-hash";
  service.promptDrafts.set("prompt://draft/lineage", draft);

  const approval = createApproval(authority, principal, "prompt.draft.update", "prompt://draft/lineage");
  const updateEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/lineage",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "prompt.draft.update",
    requestPayload: { body: "v2" },
    approvalArtifact: approval,
    machineId: "maestro-shell",
    correlationId: "wave2a-lineage-update"
  });
  const denied = service.updatePromptDraft({
    envelope: updateEnvelope,
    body: "v2",
    machineId: "maestro-shell"
  });
  assert.equal(denied.allowed, false);
  assert.match(denied.reason, /lineage integrity/i);
});

test("correlation records include principal, machine, grant, digest, operation, and rollback lineage", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2aControlledMutationRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  const createEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/correlation",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "prompt.draft.create",
    requestPayload: { title: "Correlation", body: "v1" },
    machineId: "maestro-shell",
    correlationId: "wave2a-correlation"
  });
  const result = service.createPromptDraft({
    envelope: createEnvelope,
    title: "Correlation",
    body: "v1",
    machineId: "maestro-shell"
  });
  assert.equal(result.allowed, true);

  const records = service.getCorrelationRecords({ correlationId: "wave2a-correlation" });
  assert.ok(records.length >= 2);
  const mutationRecord = records.find((record) => record.eventType === "wave2a.prompt.create.allowed");
  assert.ok(mutationRecord);
  assert.equal(mutationRecord.principal.principalId, principal.principalId);
  assert.equal(mutationRecord.machineId, "maestro-shell");
  assert.equal(typeof mutationRecord.grantId, "string");
  assert.equal(mutationRecord.digest.algorithm, "sha256");
  assert.equal(mutationRecord.operation, "prompt.draft.create");
  assert.ok(mutationRecord.details.rollbackLineage);
});
