import test from "node:test";
import assert from "node:assert/strict";
import { ConsumerReadinessModel } from "../src/index.js";

test("consumer readiness model provides checklists and readiness assessment", () => {
  const model = new ConsumerReadinessModel();
  const checklist = model.getChecklist("maestro");
  assert.ok(checklist.requiredContracts.length > 0);

  const assessment = model.assess("maestro", {
    contracts: [...checklist.requiredContracts],
    adapters: [...checklist.requiredAdapters],
    operations: [...checklist.requiredAuthorityOperations],
    auditParticipation: [...checklist.requiredAuditParticipation]
  });
  assert.equal(assessment.ready, true);
});
