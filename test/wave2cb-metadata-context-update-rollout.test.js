import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import {
  SecurityAuthority,
  Wave2cbMetadataContextUpdateRolloutService,
  validateContextMetadataUpdateEnvelope
} from "../src/index.js";

const { PrincipalIdentityExample } = contracts;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function futureIso(hours = 2) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function createPrincipal(idSuffix = "") {
  const principal = clone(PrincipalIdentityExample);
  principal.principalId = `${principal.principalId}${idSuffix}`;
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

function seedDraftContext(service, principal) {
  service.seedContext({
    resourceId: "context://draft/one",
    ownerId: principal.principalId,
    creatorId: principal.principalId,
    classification: "internal",
    lifecycleState: "Draft",
    version: 1,
    delegates: [
      {
        principalId: `${principal.principalId}-maintainer`,
        role: "maintainer",
        active: true,
        metadataUpdate: true,
        allowedFields: ["contextName", "freshnessTimestamp", "document.pageNumber"]
      },
      {
        principalId: `${principal.principalId}-delegate`,
        role: "delegate",
        active: true,
        metadataUpdate: true,
        allowedFields: ["document.pageNumber"]
      }
    ],
    snapshot: {
      contextName: "Draft One",
      freshnessTimestamp: "2026-12-13T21:00:00.000Z",
      document: {
        pageNumber: 1,
        text: "immutable in wave2cb"
      }
    }
  });
}

test("wave 2C-B defines metadata-only envelope with version references and approved fields", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2cbMetadataContextUpdateRolloutService({ securityAuthority: authority });
  const owner = createPrincipal();
  seedDraftContext(service, owner);

  const envelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: {
      contextName: "Draft One Updated"
    },
    requestPayload: { contextName: "Draft One Updated" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-envelope"
  });

  const validation = validateContextMetadataUpdateEnvelope(envelope);
  assert.equal(validation.valid, true);
  assert.equal(envelope.baseVersion, 1);
  assert.equal(envelope.expectedVersion, 2);
  assert.deepEqual(envelope.patchFields, ["contextName"]);
});

test("wave 2C-B metadata update succeeds for owner and maintainers/delegates according governance", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2cbMetadataContextUpdateRolloutService({ securityAuthority: authority });
  const owner = createPrincipal();
  const maintainer = createPrincipal("-maintainer");
  const delegate = createPrincipal("-delegate");
  seedDraftContext(service, owner);

  const ownerEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: { contextName: "Owner Updated" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-owner-update"
  });
  const ownerResult = service.updateContextMetadata({
    envelope: ownerEnvelope,
    metadataPatch: { contextName: "Owner Updated" },
    machineId: "maestro-shell"
  });
  assert.equal(ownerResult.allowed, true);
  assert.equal(ownerResult.version, 2);
  assert.equal(ownerResult.rollbackMetadata.restoreVersion, 1);

  const maintainerEnvelope = service.createMetadataUpdateEnvelope({
    principal: maintainer,
    resourceId: "context://draft/one",
    baseVersion: 2,
    metadataPatch: { freshnessTimestamp: "2026-12-13T21:30:00.000Z" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-maintainer-update"
  });
  const maintainerResult = service.updateContextMetadata({
    envelope: maintainerEnvelope,
    metadataPatch: { freshnessTimestamp: "2026-12-13T21:30:00.000Z" },
    machineId: "maestro-shell"
  });
  assert.equal(maintainerResult.allowed, true);
  assert.equal(maintainerResult.version, 3);

  const delegateEnvelope = service.createMetadataUpdateEnvelope({
    principal: delegate,
    resourceId: "context://draft/one",
    baseVersion: 3,
    metadataPatch: { document: { pageNumber: 5 } },
    machineId: "maestro-shell",
    correlationId: "wave2cb-delegate-update"
  });
  const delegateResult = service.updateContextMetadata({
    envelope: delegateEnvelope,
    metadataPatch: { document: { pageNumber: 5 } },
    machineId: "maestro-shell"
  });
  assert.equal(delegateResult.allowed, true);
  assert.equal(delegateResult.version, 4);
});

test("wave 2C-B enforces stale-base detection, lineage validation, and rollback metadata", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2cbMetadataContextUpdateRolloutService({ securityAuthority: authority });
  const owner = createPrincipal();
  seedDraftContext(service, owner);

  const firstEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: { contextName: "v2" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-versioning-first"
  });
  const first = service.updateContextMetadata({
    envelope: firstEnvelope,
    metadataPatch: { contextName: "v2" },
    machineId: "maestro-shell"
  });
  assert.equal(first.allowed, true);
  assert.equal(first.version, 2);

  const staleEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: { freshnessTimestamp: "2026-12-13T22:00:00.000Z" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-versioning-stale"
  });
  const stale = service.updateContextMetadata({
    envelope: staleEnvelope,
    metadataPatch: { freshnessTimestamp: "2026-12-13T22:00:00.000Z" },
    machineId: "maestro-shell"
  });
  assert.equal(stale.allowed, false);
  assert.match(stale.reason, /stale metadata update/i);

  const record = service.contexts.get("context://draft/one");
  record.history[0].previousEntryId = "tampered";
  service.contexts.set("context://draft/one", record);
  const lineageEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 2,
    metadataPatch: { document: { pageNumber: 8 } },
    machineId: "maestro-shell",
    correlationId: "wave2cb-lineage-tamper"
  });
  const lineageDenied = service.updateContextMetadata({
    envelope: lineageEnvelope,
    metadataPatch: { document: { pageNumber: 8 } },
    machineId: "maestro-shell"
  });
  assert.equal(lineageDenied.allowed, false);
  assert.match(lineageDenied.reason, /lineage integrity/i);
});

test("wave 2C-B negative testing denies unauthorized principal, wrong owner, revoked grant, expired grant, wrong machine, and missing approval", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2cbMetadataContextUpdateRolloutService({ securityAuthority: authority });
  const owner = createPrincipal();
  const outsider = createPrincipal("-outsider");
  seedDraftContext(service, owner);

  const unauthorizedEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: { contextName: "unauthorized" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-unauthorized"
  });
  const tampered = clone(unauthorizedEnvelope);
  tampered.principal = outsider;
  assert.throws(() => {
    service.updateContextMetadata({
      envelope: tampered,
      metadataPatch: { contextName: "unauthorized" },
      machineId: "maestro-shell"
    });
  }, /Grant validation failed/i);

  const wrongOwnerEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: { contextName: "wrong owner" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-owner"
  });
  wrongOwnerEnvelope.ownerId = "owner:other";
  assert.throws(() => {
    service.updateContextMetadata({
      envelope: wrongOwnerEnvelope,
      metadataPatch: { contextName: "wrong owner" },
      machineId: "maestro-shell"
    });
  }, /Grant scope ownerId mismatch/i);

  const revokedEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: { contextName: "revoked" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-revoked"
  });
  authority.revokeGrant(revokedEnvelope.grantId, "wave2cb-revoked");
  assert.throws(() => {
    service.updateContextMetadata({
      envelope: revokedEnvelope,
      metadataPatch: { contextName: "revoked" },
      machineId: "maestro-shell"
    });
  }, /Grant validation failed:.*revoked/i);

  const expiredEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: { contextName: "expired" },
    forceExpiredGrant: true,
    machineId: "maestro-shell",
    correlationId: "wave2cb-expired"
  });
  assert.throws(() => {
    service.updateContextMetadata({
      envelope: expiredEnvelope,
      metadataPatch: { contextName: "expired" },
      machineId: "maestro-shell"
    });
  }, /Grant validation failed:.*expired/i);

  const wrongMachineEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: { contextName: "machine" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-machine"
  });
  assert.throws(() => {
    service.updateContextMetadata({
      envelope: wrongMachineEnvelope,
      metadataPatch: { contextName: "machine" },
      machineId: "other-machine"
    });
  }, /machine scope mismatch/i);

  service.seedContext({
    resourceId: "context://draft/confidential",
    ownerId: owner.principalId,
    creatorId: owner.principalId,
    classification: "confidential",
    lifecycleState: "Draft",
    version: 1,
    snapshot: {
      contextName: "Confidential",
      freshnessTimestamp: "2026-12-13T21:00:00.000Z",
      document: { pageNumber: 1, text: "confidential text" }
    }
  });
  assert.throws(() => {
    service.createMetadataUpdateEnvelope({
      principal: owner,
      resourceId: "context://draft/confidential",
      baseVersion: 1,
      metadataPatch: { contextName: "Needs approval" },
      machineId: "maestro-shell",
      correlationId: "wave2cb-missing-approval"
    });
  }, /Approval artifact is required/i);

  const approval = createApproval(authority, owner, "context.update.metadata", "context://draft/confidential");
  const approvedEnvelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/confidential",
    baseVersion: 1,
    metadataPatch: { contextName: "Approved confidential update" },
    approvalArtifact: approval,
    machineId: "maestro-shell",
    correlationId: "wave2cb-approved-approval"
  });
  const approved = service.updateContextMetadata({
    envelope: approvedEnvelope,
    metadataPatch: { contextName: "Approved confidential update" },
    machineId: "maestro-shell"
  });
  assert.equal(approved.allowed, true);
});

test("wave 2C-B rejects prohibited and out-of-scope field mutations including document.text", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2cbMetadataContextUpdateRolloutService({ securityAuthority: authority });
  const owner = createPrincipal();
  seedDraftContext(service, owner);

  const blockedPatches = [
    { classification: "public" },
    { ownerId: "owner:new" },
    { acl: { readers: ["x"] } },
    { sharing: { target: "team:a" } },
    { delegation: { principalId: "p", role: "maintainer" } },
    { export: { destination: "external" } },
    { delete: true },
    { lifecycleState: "Archived" },
    { document: { text: "not allowed" } }
  ];

  for (const [index, patch] of blockedPatches.entries()) {
    assert.throws(() => {
      service.createMetadataUpdateEnvelope({
        principal: owner,
        resourceId: "context://draft/one",
        baseVersion: 1,
        metadataPatch: patch,
        machineId: "maestro-shell",
        correlationId: `wave2cb-blocked-${index}`
      });
    }, /Metadata update patch validation failed/i);
  }
});

test("wave 2C-B audit records contain owner/modifier/grant/digest/correlation/version and authority references", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2cbMetadataContextUpdateRolloutService({ securityAuthority: authority });
  const owner = createPrincipal();
  seedDraftContext(service, owner);

  const envelope = service.createMetadataUpdateEnvelope({
    principal: owner,
    resourceId: "context://draft/one",
    baseVersion: 1,
    metadataPatch: { contextName: "Audit Updated" },
    machineId: "maestro-shell",
    correlationId: "wave2cb-audit"
  });
  const result = service.updateContextMetadata({
    envelope,
    metadataPatch: { contextName: "Audit Updated" },
    machineId: "maestro-shell"
  });
  assert.equal(result.allowed, true);

  const events = authority.getAuditEvents({ correlationId: "wave2cb-audit" });
  const updateEvent = events.find((event) => event.what === "wave2cb.context.update.metadata.allowed");
  assert.ok(updateEvent);
  assert.equal(updateEvent.details.ownerId, owner.principalId);
  assert.equal(updateEvent.details.modifierId, owner.principalId);
  assert.equal(updateEvent.details.grantId, envelope.grantId);
  assert.equal(updateEvent.details.correlationId, envelope.correlationId);
  assert.equal(updateEvent.details.baseVersion, 1);
  assert.equal(updateEvent.details.toVersion, 2);
  assert.ok(updateEvent.details.authorityReferences);
});
