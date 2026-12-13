import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import {
  SecurityAuthority,
  Wave2aControlledMutationRolloutService,
  validateMutationEnvelope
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

test("wave 2A defines prompt/workbench mutation capabilities and mutation envelope requirements", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2aControlledMutationRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  const envelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/alpha",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "prompt.draft.create",
    requestPayload: { title: "Alpha", body: "Draft" },
    machineId: "maestro-shell",
    correlationId: "wave2a-envelope"
  });

  const validation = validateMutationEnvelope(envelope);
  assert.equal(validation.valid, true);
  assert.equal(typeof envelope.grantId, "string");
  assert.equal(envelope.targetOperation, "prompt.draft.create");
});

test("wave 2A protects prompt draft create/update and workbench draft create with authority control", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2aControlledMutationRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  const createEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/one",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "prompt.draft.create",
    requestPayload: { title: "Draft One", body: "Body 1" },
    machineId: "maestro-shell",
    correlationId: "wave2a-prompt-create"
  });
  const createResult = service.createPromptDraft({
    envelope: createEnvelope,
    title: "Draft One",
    body: "Body 1",
    machineId: "maestro-shell"
  });
  assert.equal(createResult.allowed, true);
  assert.equal(createResult.version, 1);
  assert.equal(createResult.rollbackMetadata.restoreVersion, 0);

  const updateApproval = createApproval(authority, principal, "prompt.draft.update", "prompt://draft/one");
  const updateEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/one",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "prompt.draft.update",
    requestPayload: { body: "Body 2" },
    approvalArtifact: updateApproval,
    machineId: "maestro-shell",
    correlationId: "wave2a-prompt-update"
  });
  const updateResult = service.updatePromptDraft({
    envelope: updateEnvelope,
    body: "Body 2",
    machineId: "maestro-shell"
  });
  assert.equal(updateResult.allowed, true);
  assert.equal(updateResult.version, 2);
  assert.equal(updateResult.rollbackMetadata.restoreVersion, 1);

  const workbenchEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "workbench://draft/one",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "workbench.draft.create",
    requestPayload: { name: "Workbench One" },
    machineId: "maestro-shell",
    correlationId: "wave2a-workbench-create"
  });
  const workbenchResult = service.createWorkbenchDraft({
    envelope: workbenchEnvelope,
    name: "Workbench One",
    payload: { nodes: [] },
    machineId: "maestro-shell"
  });
  assert.equal(workbenchResult.allowed, true);
  assert.equal(workbenchResult.version, 1);
});

test("wave 2A rollback metadata supports authority-controlled exact restoration", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2aControlledMutationRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  const createEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/rollback",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "prompt.draft.create",
    requestPayload: { title: "Rollback", body: "v1" },
    machineId: "maestro-shell",
    correlationId: "wave2a-rollback-create"
  });
  service.createPromptDraft({
    envelope: createEnvelope,
    title: "Rollback",
    body: "v1",
    machineId: "maestro-shell"
  });

  const updateApproval = createApproval(authority, principal, "prompt.draft.update", "prompt://draft/rollback");
  const updateEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/rollback",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "prompt.draft.update",
    requestPayload: { body: "v2" },
    approvalArtifact: updateApproval,
    machineId: "maestro-shell",
    correlationId: "wave2a-rollback-update"
  });
  service.updatePromptDraft({
    envelope: updateEnvelope,
    body: "v2",
    machineId: "maestro-shell"
  });

  const rollbackApproval = createApproval(authority, principal, "prompt.draft.rollback", "prompt://draft/rollback");
  const rollbackEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/rollback",
    ownerId: principal.principalId,
    baseVersion: 2,
    targetOperation: "prompt.draft.rollback",
    requestPayload: { targetVersion: 1 },
    approvalArtifact: rollbackApproval,
    machineId: "maestro-shell",
    correlationId: "wave2a-rollback-apply"
  });
  const rollbackResult = service.rollbackPromptDraftVersion({
    envelope: rollbackEnvelope,
    targetVersion: 1,
    machineId: "maestro-shell"
  });

  assert.equal(rollbackResult.allowed, true);
  assert.equal(rollbackResult.restoredFromVersion, 1);
  const current = service.getPromptDraft("prompt://draft/rollback");
  assert.equal(current.snapshot.body, "v1");
  assert.ok(current.history.length >= 3);
});

test("wave 2A negative tests deny unauthorized principal, wrong resource/version, expired/revoked grant, wrong owner, wrong machine, missing approval", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2aControlledMutationRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  const otherPrincipal = createPrincipal();
  otherPrincipal.principalId = `${principal.principalId}-other`;

  const createEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/negative",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "prompt.draft.create",
    requestPayload: { title: "Negative", body: "v1" },
    machineId: "maestro-shell",
    correlationId: "wave2a-negative-create"
  });
  const created = service.createPromptDraft({
    envelope: createEnvelope,
    title: "Negative",
    body: "v1",
    machineId: "maestro-shell"
  });
  assert.equal(created.allowed, true);

  const unauthorizedEnvelope = clone(createEnvelope);
  unauthorizedEnvelope.principal = otherPrincipal;
  assert.throws(() => {
    service.createPromptDraft({
      envelope: unauthorizedEnvelope,
      title: "Unauthorized",
      body: "v",
      machineId: "maestro-shell"
    });
  }, /Grant validation failed/i);

  const wrongResourceEnvelope = clone(createEnvelope);
  wrongResourceEnvelope.resourceId = "prompt://draft/negative-other";
  assert.throws(() => {
    service.createPromptDraft({
      envelope: wrongResourceEnvelope,
      title: "Wrong",
      body: "resource",
      machineId: "maestro-shell"
    });
  }, /Grant validation failed/i);

  assert.throws(() => {
    service.createMutationEnvelope({
      principal,
      resourceId: "prompt://draft/negative",
      ownerId: principal.principalId,
      baseVersion: 1,
      targetOperation: "prompt.draft.update",
      requestPayload: { body: "v2-no-approval" },
      machineId: "maestro-shell"
    });
  }, /Approval artifact is required/i);

  const updateApproval = createApproval(authority, principal, "prompt.draft.update", "prompt://draft/negative");
  const wrongVersionEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/negative",
    ownerId: principal.principalId,
    baseVersion: 99,
    targetOperation: "prompt.draft.update",
    requestPayload: { body: "v2" },
    approvalArtifact: updateApproval,
    machineId: "maestro-shell",
    correlationId: "wave2a-negative-version"
  });
  const wrongVersion = service.updatePromptDraft({
    envelope: wrongVersionEnvelope,
    body: "v2",
    machineId: "maestro-shell"
  });
  assert.equal(wrongVersion.allowed, false);
  assert.match(wrongVersion.reason, /stale base|version mismatch/i);

  const expiredEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "workbench://draft/negative-expired",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "workbench.draft.create",
    requestPayload: { name: "expired" },
    machineId: "maestro-shell",
    forceExpiredGrant: true,
    correlationId: "wave2a-negative-expired"
  });
  assert.throws(() => {
    service.createWorkbenchDraft({
      envelope: expiredEnvelope,
      name: "expired",
      machineId: "maestro-shell"
    });
  }, /Grant validation failed:.*expired/i);

  const revokedEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "workbench://draft/negative-revoked",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "workbench.draft.create",
    requestPayload: { name: "revoked" },
    machineId: "maestro-shell",
    correlationId: "wave2a-negative-revoked"
  });
  authority.revokeGrant(revokedEnvelope.grantId, "negative-test-revocation");
  assert.throws(() => {
    service.createWorkbenchDraft({
      envelope: revokedEnvelope,
      name: "revoked",
      machineId: "maestro-shell"
    });
  }, /Grant validation failed:.*revoked/i);

  const wrongOwnerEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "workbench://draft/wrong-owner",
    ownerId: "owner:other",
    baseVersion: 0,
    targetOperation: "workbench.draft.create",
    requestPayload: { name: "wrong owner" },
    machineId: "maestro-shell",
    correlationId: "wave2a-negative-owner"
  });
  const wrongOwner = service.createWorkbenchDraft({
    envelope: wrongOwnerEnvelope,
    name: "wrong owner",
    machineId: "maestro-shell"
  });
  assert.equal(wrongOwner.allowed, false);
  assert.match(wrongOwner.reason, /owner/i);

  const wrongMachineEnvelope = service.createMutationEnvelope({
    principal,
    resourceId: "workbench://draft/wrong-machine",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "workbench.draft.create",
    requestPayload: { name: "wrong machine" },
    machineId: "maestro-shell",
    correlationId: "wave2a-negative-machine"
  });
  assert.throws(() => {
    service.createWorkbenchDraft({
      envelope: wrongMachineEnvelope,
      name: "wrong machine",
      machineId: "other-machine"
    });
  }, /machine scope mismatch/i);
});

test("wave 2A audit records include authority decision, grant/correlation/version references, and mutation result", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2aControlledMutationRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  const envelope = service.createMutationEnvelope({
    principal,
    resourceId: "prompt://draft/audit",
    ownerId: principal.principalId,
    baseVersion: 0,
    targetOperation: "prompt.draft.create",
    requestPayload: { title: "Audit", body: "v1" },
    machineId: "maestro-shell",
    correlationId: "wave2a-audit"
  });
  const result = service.createPromptDraft({
    envelope,
    title: "Audit",
    body: "v1",
    machineId: "maestro-shell"
  });
  assert.equal(result.allowed, true);

  const events = authority.getAuditEvents({ correlationId: "wave2a-audit" });
  assert.ok(events.some((event) => event.what === "authorization.decision"));
  const mutationEvent = events.find((event) => event.what === "wave2a.prompt.create.allowed");
  assert.ok(mutationEvent);
  assert.equal(mutationEvent.details.grantId, envelope.grantId);
  assert.equal(mutationEvent.details.correlationId, envelope.correlationId);
  assert.equal(mutationEvent.details.baseVersion, 0);
  assert.equal(mutationEvent.details.toVersion, 1);
  assert.equal(mutationEvent.details.mutationResult, "created");
});
