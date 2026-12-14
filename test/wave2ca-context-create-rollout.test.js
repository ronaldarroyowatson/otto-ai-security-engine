import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import {
  SecurityAuthority,
  Wave2caContextCreateRolloutService,
  validateContextCreateEnvelope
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

test("wave 2C-A defines context.create capability and creation envelope", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2caContextCreateRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  const envelope = service.createContextCreationEnvelope({
    principal,
    ownerId: principal.principalId,
    classification: "internal",
    resourceId: "context://workspace/alpha",
    requestPayload: { metadata: { name: "Alpha" } },
    machineId: "maestro-shell",
    correlationId: "wave2ca-envelope"
  });

  const validation = validateContextCreateEnvelope(envelope);
  assert.equal(validation.valid, true);
  assert.equal(envelope.targetOperation, "context.create");
  assert.equal(envelope.ownerId, principal.principalId);
  assert.equal(envelope.classification, "internal");
  assert.equal(envelope.authorityReferences.authorizationRequestId, "wave2ca-envelope");
});

test("wave 2C-A context.create succeeds with owner binding, classification enforcement, and audit evidence", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2caContextCreateRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  const envelope = service.createContextCreationEnvelope({
    principal,
    ownerId: principal.principalId,
    classification: "public",
    resourceId: "context://workspace/create-success",
    requestPayload: { metadata: { name: "Create Success" } },
    machineId: "maestro-shell",
    correlationId: "wave2ca-create-success"
  });
  const result = service.createContext({
    envelope,
    metadata: {
      name: "Create Success"
    },
    machineId: "maestro-shell"
  });

  assert.equal(result.allowed, true);
  assert.equal(result.version, 1);
  assert.equal(result.ownerId, principal.principalId);
  assert.equal(result.classification, "public");

  const created = service.getContext("context://workspace/create-success");
  assert.equal(created.ownerId, principal.principalId);
  assert.equal(created.creatorId, principal.principalId);
  assert.equal(created.classification, "public");
  assert.equal(created.version, 1);

  const auditEvents = authority.getAuditEvents({ correlationId: "wave2ca-create-success" });
  const mutationEvent = auditEvents.find((event) => event.what === "wave2ca.context.create.allowed");
  assert.ok(mutationEvent);
  assert.equal(mutationEvent.details.ownerId, principal.principalId);
  assert.equal(mutationEvent.details.creatorId, principal.principalId);
  assert.equal(mutationEvent.details.classification, "public");
  assert.equal(mutationEvent.details.grantId, envelope.grantId);
  assert.equal(mutationEvent.details.correlationId, envelope.correlationId);
  assert.equal(mutationEvent.details.digest.algorithm, "sha256");
});

test("wave 2C-A rejects invalid or missing classification and audits denial", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2caContextCreateRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();

  assert.throws(() => {
    service.createContextCreationEnvelope({
      principal,
      ownerId: principal.principalId,
      classification: "",
      resourceId: "context://workspace/invalid-classification",
      requestPayload: { metadata: { name: "invalid" } },
      machineId: "maestro-shell",
      correlationId: "wave2ca-invalid-classification"
    });
  }, /Invalid or missing classification/i);

  const auditEvents = authority.getAuditEvents({ correlationId: "wave2ca-invalid-classification" });
  assert.ok(auditEvents.some((event) => event.what === "wave2ca.context.create.envelope.denied"));
});

test("wave 2C-A negative testing denies unauthorized principal, revoked grant, expired grant, wrong machine, and missing approval", () => {
  const authority = new SecurityAuthority();
  const service = new Wave2caContextCreateRolloutService({ securityAuthority: authority });
  const principal = createPrincipal();
  const otherPrincipal = createPrincipal();
  otherPrincipal.principalId = `${principal.principalId}-other`;

  const unauthorizedEnvelope = service.createContextCreationEnvelope({
    principal,
    ownerId: principal.principalId,
    classification: "internal",
    resourceId: "context://workspace/unauthorized",
    requestPayload: { metadata: { name: "unauthorized" } },
    machineId: "maestro-shell",
    correlationId: "wave2ca-unauthorized"
  });
  const tamperedEnvelope = clone(unauthorizedEnvelope);
  tamperedEnvelope.principal = otherPrincipal;
  assert.throws(() => {
    service.createContext({
      envelope: tamperedEnvelope,
      metadata: {},
      machineId: "maestro-shell"
    });
  }, /Grant validation failed/i);

  const revokedEnvelope = service.createContextCreationEnvelope({
    principal,
    ownerId: principal.principalId,
    classification: "internal",
    resourceId: "context://workspace/revoked",
    requestPayload: { metadata: { name: "revoked" } },
    machineId: "maestro-shell",
    correlationId: "wave2ca-revoked"
  });
  authority.revokeGrant(revokedEnvelope.grantId, "wave2ca-revoked");
  assert.throws(() => {
    service.createContext({
      envelope: revokedEnvelope,
      metadata: {},
      machineId: "maestro-shell"
    });
  }, /Grant validation failed:.*revoked/i);

  const expiredEnvelope = service.createContextCreationEnvelope({
    principal,
    ownerId: principal.principalId,
    classification: "internal",
    resourceId: "context://workspace/expired",
    requestPayload: { metadata: { name: "expired" } },
    forceExpiredGrant: true,
    machineId: "maestro-shell",
    correlationId: "wave2ca-expired"
  });
  assert.throws(() => {
    service.createContext({
      envelope: expiredEnvelope,
      metadata: {},
      machineId: "maestro-shell"
    });
  }, /Grant validation failed:.*expired/i);

  const wrongMachineEnvelope = service.createContextCreationEnvelope({
    principal,
    ownerId: principal.principalId,
    classification: "internal",
    resourceId: "context://workspace/wrong-machine",
    requestPayload: { metadata: { name: "wrong-machine" } },
    machineId: "maestro-shell",
    correlationId: "wave2ca-machine"
  });
  assert.throws(() => {
    service.createContext({
      envelope: wrongMachineEnvelope,
      metadata: {},
      machineId: "other-machine"
    });
  }, /machine scope mismatch/i);

  assert.throws(() => {
    service.createContextCreationEnvelope({
      principal,
      ownerId: principal.principalId,
      classification: "confidential",
      resourceId: "context://workspace/missing-approval",
      requestPayload: { metadata: { name: "approval-needed" } },
      machineId: "maestro-shell",
      correlationId: "wave2ca-missing-approval"
    });
  }, /Approval artifact is required/i);

  const approval = createApproval(authority, principal, "context.create", "context://workspace/with-approval");
  const approvedEnvelope = service.createContextCreationEnvelope({
    principal,
    ownerId: principal.principalId,
    classification: "confidential",
    resourceId: "context://workspace/with-approval",
    requestPayload: { metadata: { name: "approved" } },
    approvalArtifact: approval,
    machineId: "maestro-shell",
    correlationId: "wave2ca-with-approval"
  });
  const approved = service.createContext({
    envelope: approvedEnvelope,
    metadata: { name: "approved" },
    machineId: "maestro-shell"
  });
  assert.equal(approved.allowed, true);
});
