import test from "node:test";
import assert from "node:assert/strict";
import {
  LinuxOsApprovalSigner,
  LinuxOsApprovalVerifier,
  MacosOsApprovalSigner,
  MacosOsApprovalVerifier,
  WindowsOsApprovalSigner,
  WindowsOsApprovalVerifier
} from "../src/index.js";

function artifact() {
  return {
    digest: {
      algorithm: "sha256",
      value: "abcd1234"
    },
    nonce: "nonce-1"
  };
}

function runSignerVerifierPair(signer, verifier) {
  const signed = {
    ...artifact(),
    signature: signer.sign(artifact())
  };
  const validation = verifier.verify(signed);
  assert.equal(validation.valid, true);
  assert.ok(signed.signature.readiness);
}

test("Windows signing provider pair produces verifiable signatures", () => {
  runSignerVerifierPair(new WindowsOsApprovalSigner(), new WindowsOsApprovalVerifier());
});

test("macOS signing provider pair produces verifiable signatures", () => {
  runSignerVerifierPair(new MacosOsApprovalSigner(), new MacosOsApprovalVerifier());
});

test("Linux signing provider pair produces verifiable signatures", () => {
  runSignerVerifierPair(new LinuxOsApprovalSigner(), new LinuxOsApprovalVerifier());
});
