import test from "node:test";
import assert from "node:assert/strict";
import contracts from "@otto/plugin-contracts";
import { ApprovalArtifactService, DigestApprovalSigner, DigestApprovalVerifier } from "../src/index.js";

const { ApprovalArtifactExample } = contracts;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function futureIso(hours = 8) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

test("approval signer/verifier abstractions support issue and verification", () => {
  const service = new ApprovalArtifactService({
    trustedIssuers: ["approval-authority"],
    signer: new DigestApprovalSigner({ keyId: "test-key" }),
    verifier: new DigestApprovalVerifier()
  });

  const issued = service.issueApproval({
    ...clone(ApprovalArtifactExample),
    issuedAt: new Date().toISOString(),
    expiresAt: futureIso(8)
  });

  assert.ok(issued.signature);

  const valid = service.validateApproval(issued, {
    expectedDigest: issued.digest,
    expectedIssuer: "approval-authority"
  });
  assert.equal(valid.valid, true);

  const tampered = clone(issued);
  tampered.signature.value = "tampered-signature";
  const invalid = service.validateApproval(tampered, {
    expectedDigest: tampered.digest,
    expectedIssuer: "approval-authority"
  });
  assert.equal(invalid.valid, false);
  assert.match(invalid.reason, /verification failed/i);
});
