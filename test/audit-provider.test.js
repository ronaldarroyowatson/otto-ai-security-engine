import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import { AuditService, MemoryAuditProvider } from "../src/index.js";

const { PrincipalIdentityExample } = contracts;

test("memory audit provider is pluggable and supports filtered retrieval", () => {
  const provider = new MemoryAuditProvider();
  const service = new AuditService({ provider });

  const baseWho = {
    principalId: PrincipalIdentityExample.principalId,
    issuer: PrincipalIdentityExample.issuer,
    type: PrincipalIdentityExample.type
  };

  service.recordAudit({
    contractVersion: "1.0.0",
    eventId: "audit-1",
    who: baseWho,
    what: "authorization.decision",
    when: new Date().toISOString(),
    where: "audit-provider-test",
    why: "test",
    outcome: "success",
    correlationId: "corr-a"
  });

  service.recordAudit({
    contractVersion: "1.0.0",
    eventId: "audit-2",
    who: baseWho,
    what: "approval.validated",
    when: new Date().toISOString(),
    where: "audit-provider-test",
    why: "test",
    outcome: "denied",
    correlationId: "corr-b"
  });

  const correlationFiltered = service.getAuditEvents({ correlationId: "corr-a" });
  assert.equal(correlationFiltered.length, 1);
  assert.equal(correlationFiltered[0].eventId, "audit-1");

  const outcomeFiltered = service.getAuditEvents({ outcome: "denied" });
  assert.equal(outcomeFiltered.length, 1);
  assert.equal(outcomeFiltered[0].eventId, "audit-2");
});
