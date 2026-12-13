import { ensureValid, isExpired, nowIso, randomId, validateApprovalArtifact } from "./common.js";
import { DigestApprovalSigner } from "./signing/approval-signer.js";
import { DigestApprovalVerifier } from "./signing/approval-verifier.js";

export class ApprovalArtifactService {
  constructor(options = {}) {
    this.approvals = new Map();
    this.nonceIndex = new Map();
    this.trustedIssuers = new Set(options.trustedIssuers ?? ["approval-authority"]);
    this.defaultIssuer = options.defaultIssuer ?? "approval-authority";
    this.signer = options.signer ?? new DigestApprovalSigner();
    this.verifier = options.verifier ?? new DigestApprovalVerifier();
  }

  issueApproval(inputArtifact) {
    const unsignedArtifact = {
      ...inputArtifact,
      issuingAuthority: inputArtifact.issuingAuthority ?? this.defaultIssuer,
      nonce: inputArtifact.nonce ?? randomId("nonce"),
      issuedAt: inputArtifact.issuedAt ?? nowIso()
    };

    const signature = this.signer ? this.signer.sign(unsignedArtifact) : undefined;
    const artifact = signature
      ? {
          ...unsignedArtifact,
          signature
        }
      : unsignedArtifact;

    ensureValid(validateApprovalArtifact(artifact), "approvalArtifact");

    if (this.nonceIndex.has(artifact.nonce)) {
      throw new Error(`Duplicate nonce '${artifact.nonce}' is not allowed.`);
    }

    const key = this.#artifactKey(artifact);
    this.approvals.set(key, { ...artifact });
    this.nonceIndex.set(artifact.nonce, key);
    return { ...artifact };
  }

  validateApproval(artifact, options = {}) {
    const validation = validateApprovalArtifact(artifact);
    if (!validation.valid) {
      return { valid: false, reason: validation.errors.join("; ") };
    }

    if (isExpired(artifact.expiresAt)) {
      return { valid: false, reason: "Approval artifact is expired." };
    }

    if (!this.trustedIssuers.has(artifact.issuingAuthority)) {
      return { valid: false, reason: "Approval issuer is not trusted." };
    }

    const nonceKnown = this.nonceIndex.has(artifact.nonce);
    if (!nonceKnown) {
      return { valid: false, reason: "Approval nonce is unknown." };
    }

    if (options.expectedDigest) {
      if (options.expectedDigest.algorithm !== artifact.digest.algorithm) {
        return { valid: false, reason: "Digest algorithm mismatch." };
      }
      if (options.expectedDigest.value !== artifact.digest.value) {
        return { valid: false, reason: "Digest value mismatch." };
      }
    }

    if (options.expectedIssuer && options.expectedIssuer !== artifact.issuingAuthority) {
      return { valid: false, reason: "Approval issuer mismatch." };
    }

    if (artifact.signature) {
      const signatureResult = this.verifier.verify(artifact);
      if (!signatureResult.valid) {
        return { valid: false, reason: signatureResult.reason };
      }
    }

    return { valid: true, reason: "Approval artifact is valid." };
  }

  #artifactKey(artifact) {
    return `${artifact.principal.principalId}:${artifact.action}:${artifact.resource}:${artifact.nonce}`;
  }
}
