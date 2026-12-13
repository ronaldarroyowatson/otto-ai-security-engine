export class ApprovalSigner {
  sign(_artifact) {
    throw new Error("ApprovalSigner.sign must be implemented by subclasses.");
  }
}

export class DigestApprovalSigner extends ApprovalSigner {
  constructor(options = {}) {
    super();
    this.algorithm = options.algorithm ?? "otto-digest-v1";
    this.keyId = options.keyId ?? "local-dev-key";
  }

  sign(artifact) {
    return {
      algorithm: this.algorithm,
      keyId: this.keyId,
      value: `${this.algorithm}:${this.keyId}:${artifact.digest.algorithm}:${artifact.digest.value}`
    };
  }
}
