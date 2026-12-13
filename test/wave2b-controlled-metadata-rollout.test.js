import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import {
  SecurityAuthority,
  Wave2bControlledMetadataRolloutService,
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

test("wave 2B defines capabilities and metadata mutation envelope support", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2bControlledMetadataRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  const approval = createApproval(authority, principal, "workflow.draft.update", "workflow://draft/a");

  const envelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workflow://draft/a",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workflow.draft.update",
    requestPayload: { metadataPatch: { title: "A" } },
    approvalArtifact: approval,
    machineId: "maestro-shell",
    correlationId: "wave2b-envelope"
  });
  const validation = validateMutationEnvelope(envelope);
  assert.equal(validation.valid, true);
  assert.equal(envelope.metadataDomain, "workflow-draft");
  assert.equal(typeof envelope.grantId, "string");
});

test("wave 2B protects workflow draft metadata updates with stale-base and rollback metadata", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2bControlledMetadataRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  service.seedWorkflowDraft("workflow://draft/one", principal.principalId, {
    title: "Original",
    tags: ["alpha"]
  });
  const approval = createApproval(authority, principal, "workflow.draft.update", "workflow://draft/one");
  const envelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workflow://draft/one",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workflow.draft.update",
    requestPayload: { metadataPatch: { title: "Updated" } },
    approvalArtifact: approval,
    machineId: "maestro-shell",
    correlationId: "wave2b-workflow-update"
  });

  const result = service.updateWorkflowDraftMetadata({
    envelope,
    metadataPatch: { title: "Updated" },
    machineId: "maestro-shell"
  });
  assert.equal(result.allowed, true);
  assert.equal(result.version, 2);
  assert.equal(result.rollbackMetadata.restoreVersion, 1);
});

test("wave 2B protects workbench metadata updates with ownership checks and rollback metadata", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2bControlledMetadataRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  service.seedWorkbenchMetadata("workbench://session/one", principal.principalId, {
    label: "Session One"
  });
  const envelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workbench://session/one",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workbench.update",
    requestPayload: { metadataPatch: { label: "Session One Updated" } },
    machineId: "maestro-shell",
    correlationId: "wave2b-workbench-update"
  });
  const result = service.updateWorkbenchMetadata({
    envelope,
    metadataPatch: { label: "Session One Updated" },
    machineId: "maestro-shell"
  });
  assert.equal(result.allowed, true);
  assert.equal(result.version, 2);
  assert.equal(result.rollbackMetadata.restoreVersion, 1);
});

test("wave 2B preserves rollback guarantees with exact restoration and lineage checks", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2bControlledMetadataRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  service.seedWorkflowDraft("workflow://draft/rollback", principal.principalId, {
    title: "v1",
    visibility: "private"
  });
  const updateApproval = createApproval(authority, principal, "workflow.draft.update", "workflow://draft/rollback");
  const updateEnvelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workflow://draft/rollback",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workflow.draft.update",
    requestPayload: { metadataPatch: { title: "v2" } },
    approvalArtifact: updateApproval,
    machineId: "maestro-shell",
    correlationId: "wave2b-rollback-update"
  });
  service.updateWorkflowDraftMetadata({
    envelope: updateEnvelope,
    metadataPatch: { title: "v2" },
    machineId: "maestro-shell"
  });

  const rollbackApproval = createApproval(authority, principal, "workflow.draft.rollback", "workflow://draft/rollback");
  const rollbackEnvelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workflow://draft/rollback",
    ownerId: principal.principalId,
    baseVersion: 2,
    targetOperation: "workflow.draft.rollback",
    requestPayload: { targetVersion: 1 },
    approvalArtifact: rollbackApproval,
    machineId: "maestro-shell",
    correlationId: "wave2b-rollback-apply"
  });
  const rollbackResult = service.rollbackWorkflowDraftMetadata({
    envelope: rollbackEnvelope,
    targetVersion: 1,
    machineId: "maestro-shell"
  });
  assert.equal(rollbackResult.allowed, true);
  assert.equal(rollbackResult.restoredFromVersion, 1);
  const restored = service.getWorkflowDraft("workflow://draft/rollback");
  assert.equal(restored.snapshot.metadata.title, "v1");
});

test("wave 2B blocks rollback when lineage chain integrity is tampered", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2bControlledMetadataRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  service.seedWorkflowDraft("workflow://draft/tamper", principal.principalId, {
    title: "seed"
  });

  const draft = service.workflowDrafts.get("workflow://draft/tamper");
  draft.history[0].previousEntryId = "tampered";
  service.workflowDrafts.set("workflow://draft/tamper", draft);

  const rollbackApproval = createApproval(authority, principal, "workflow.draft.rollback", "workflow://draft/tamper");
  const rollbackEnvelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workflow://draft/tamper",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workflow.draft.rollback",
    requestPayload: { targetVersion: 1 },
    approvalArtifact: rollbackApproval,
    machineId: "maestro-shell",
    correlationId: "wave2b-tamper"
  });
  const denied = service.rollbackWorkflowDraftMetadata({
    envelope: rollbackEnvelope,
    targetVersion: 1,
    machineId: "maestro-shell"
  });
  assert.equal(denied.allowed, false);
  assert.match(denied.reason, /lineage integrity/i);
});

test("wave 2B negative testing denies unauthorized/wrong owner/stale-base/expired/revoked/missing approval/machine mismatch", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2bControlledMetadataRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  const otherPrincipal = createPrincipal();
  otherPrincipal.principalId = `${principal.principalId}-other`;

  service.seedWorkflowDraft("workflow://draft/negative", principal.principalId, {
    title: "neg"
  });
  service.seedWorkbenchMetadata("workbench://session/negative", principal.principalId, {
    label: "neg"
  });

  assert.throws(() => {
    service.createMetadataMutationEnvelope({
      principal,
      resourceId: "workflow://draft/negative",
      ownerId: principal.principalId,
      baseVersion: 1,
      targetOperation: "workflow.draft.update",
      requestPayload: { metadataPatch: { title: "x" } },
      machineId: "maestro-shell"
    });
  }, /Approval artifact is required/i);

  const approval = createApproval(authority, principal, "workflow.draft.update", "workflow://draft/negative");
  const workflowEnvelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workflow://draft/negative",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workflow.draft.update",
    requestPayload: { metadataPatch: { title: "x" } },
    approvalArtifact: approval,
    machineId: "maestro-shell",
    correlationId: "wave2b-negative-workflow"
  });

  const unauthorizedEnvelope = clone(workflowEnvelope);
  unauthorizedEnvelope.principal = otherPrincipal;
  assert.throws(() => {
    service.updateWorkflowDraftMetadata({
      envelope: unauthorizedEnvelope,
      metadataPatch: { title: "unauthorized" },
      machineId: "maestro-shell"
    });
  }, /Grant validation failed/i);

  const first = service.updateWorkflowDraftMetadata({
    envelope: workflowEnvelope,
    metadataPatch: { title: "first" },
    machineId: "maestro-shell"
  });
  assert.equal(first.allowed, true);

  const staleEnvelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workflow://draft/negative",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workflow.draft.update",
    requestPayload: { metadataPatch: { title: "stale" } },
    approvalArtifact: approval,
    machineId: "maestro-shell",
    correlationId: "wave2b-negative-stale"
  });
  const stale = service.updateWorkflowDraftMetadata({
    envelope: staleEnvelope,
    metadataPatch: { title: "stale" },
    machineId: "maestro-shell"
  });
  assert.equal(stale.allowed, false);
  assert.match(stale.reason, /stale base/i);

  const expiredEnvelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workbench://session/negative",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workbench.update",
    requestPayload: { metadataPatch: { label: "expired" } },
    forceExpiredGrant: true,
    machineId: "maestro-shell",
    correlationId: "wave2b-negative-expired"
  });
  assert.throws(() => {
    service.updateWorkbenchMetadata({
      envelope: expiredEnvelope,
      metadataPatch: { label: "expired" },
      machineId: "maestro-shell"
    });
  }, /Grant validation failed:.*expired/i);

  const revokedEnvelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workbench://session/negative",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workbench.update",
    requestPayload: { metadataPatch: { label: "revoked" } },
    machineId: "maestro-shell",
    correlationId: "wave2b-negative-revoked"
  });
  authority.revokeGrant(revokedEnvelope.grantId, "wave2b-negative");
  assert.throws(() => {
    service.updateWorkbenchMetadata({
      envelope: revokedEnvelope,
      metadataPatch: { label: "revoked" },
      machineId: "maestro-shell"
    });
  }, /Grant validation failed:.*revoked/i);

  const wrongOwnerEnvelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workbench://session/negative",
    ownerId: "owner:other",
    baseVersion: 1,
    targetOperation: "workbench.update",
    requestPayload: { metadataPatch: { label: "owner" } },
    machineId: "maestro-shell",
    correlationId: "wave2b-negative-owner"
  });
  const wrongOwner = service.updateWorkbenchMetadata({
    envelope: wrongOwnerEnvelope,
    metadataPatch: { label: "owner" },
    machineId: "maestro-shell"
  });
  assert.equal(wrongOwner.allowed, false);
  assert.match(wrongOwner.reason, /ownership/i);

  const wrongMachineEnvelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workbench://session/negative",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workbench.update",
    requestPayload: { metadataPatch: { label: "machine" } },
    machineId: "maestro-shell",
    correlationId: "wave2b-negative-machine"
  });
  assert.throws(() => {
    service.updateWorkbenchMetadata({
      envelope: wrongMachineEnvelope,
      metadataPatch: { label: "machine" },
      machineId: "other-machine"
    });
  }, /machine scope mismatch/i);
});

test("wave 2B audit validation includes grant/correlation/lineage/digest/authority decision references", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2bControlledMetadataRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  service.seedWorkbenchMetadata("workbench://session/audit", principal.principalId, {
    label: "audit"
  });

  const envelope = service.createMetadataMutationEnvelope({
    principal,
    resourceId: "workbench://session/audit",
    ownerId: principal.principalId,
    baseVersion: 1,
    targetOperation: "workbench.update",
    requestPayload: { metadataPatch: { label: "audit-2" } },
    machineId: "maestro-shell",
    correlationId: "wave2b-audit"
  });
  const result = service.updateWorkbenchMetadata({
    envelope,
    metadataPatch: { label: "audit-2" },
    machineId: "maestro-shell"
  });
  assert.equal(result.allowed, true);

  const auditEvents = authority.getAuditEvents({ correlationId: "wave2b-audit" });
  assert.ok(auditEvents.some((event) => event.what === "authorization.decision"));
  const mutationEvent = auditEvents.find((event) => event.what === "wave2b.workbench.update.allowed");
  assert.ok(mutationEvent);
  assert.equal(mutationEvent.details.grantId, envelope.grantId);
  assert.equal(mutationEvent.details.correlationId, envelope.correlationId);
  assert.equal(mutationEvent.details.requestDigest.algorithm, "sha256");
  assert.ok(mutationEvent.details.rollbackLineage);
});
