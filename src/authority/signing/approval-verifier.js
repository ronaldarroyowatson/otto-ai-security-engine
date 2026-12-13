export class ApprovalVerifier {
  verify(_artifact) {
    throw new Error("ApprovalVerifier.verify must be implemented by subclasses.");
  }
}

export class DigestApprovalVerifier extends ApprovalVerifier {
  verify(artifact) {
    if (!artifact.signature) {
      return { valid: false, reason: "Approval artifact has no signature." };
    }

    const expected = `${artifact.signature.algorithm}:${artifact.signature.keyId}:${artifact.digest.algorithm}:${artifact.digest.value}`;
    if (artifact.signature.value !== expected) {
      return { valid: false, reason: "Approval signature verification failed." };
    }

    return { valid: true, reason: "Approval signature verified." };
  }
}
