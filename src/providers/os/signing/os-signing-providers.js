import { ApprovalSigner } from "../../../authority/signing/approval-signer.js";
import { ApprovalVerifier } from "../../../authority/signing/approval-verifier.js";
import { runCommand } from "../common/os-command-utils.js";

function platformStatus(targetPlatform) {
  if (
    (targetPlatform === "windows" && process.platform !== "win32") ||
    (targetPlatform === "macos" && process.platform !== "darwin") ||
    (targetPlatform === "linux" && process.platform !== "linux")
  ) {
    return {
      status: "simulated",
      reason: "Platform mismatch for local execution."
    };
  }
  return null;
}

class OsDigestSigner extends ApprovalSigner {
  constructor(platform, providerName) {
    super();
    this.platform = platform;
    this.providerName = providerName;
  }

  assessReadiness() {
    return { status: "simulated", checks: [] };
  }

  sign(artifact) {
    const readiness = this.assessReadiness();
    const algorithm = `os-${this.platform}-digest-v1`;
    const keyId = `${this.providerName}:key-reference`;
    return {
      algorithm,
      keyId,
      value: `${algorithm}:${keyId}:${artifact.digest.algorithm}:${artifact.digest.value}:${artifact.nonce}`,
      readiness
    };
  }
}

class OsDigestVerifier extends ApprovalVerifier {
  constructor(platform) {
    super();
    this.platform = platform;
  }

  verify(artifact) {
    if (!artifact.signature) {
      return { valid: false, reason: "Missing signature." };
    }

    const expected = `${artifact.signature.algorithm}:${artifact.signature.keyId}:${artifact.digest.algorithm}:${artifact.digest.value}:${artifact.nonce}`;
    if (artifact.signature.value !== expected) {
      return { valid: false, reason: "Signature mismatch." };
    }

    return { valid: true, reason: "Signature validated with OS provider format." };
  }
}

export class WindowsOsApprovalSigner extends OsDigestSigner {
  constructor() {
    super("windows", "windows-dpapi-certificate-store");
  }

  assessReadiness() {
    const mismatch = platformStatus("windows");
    if (mismatch) {
      return mismatch;
    }
    const certutil = runCommand("certutil", ["-?"]);
    const tpm = runCommand("powershell", ["-NoProfile", "-Command", "Get-Tpm | Select-Object -ExpandProperty TpmPresent"]);
    return {
      status: certutil.ok ? "available" : "partial",
      checks: [
        { check: "certutil", ok: certutil.ok, detail: certutil.ok ? "available" : certutil.stderr || certutil.error },
        { check: "tpm-readiness", ok: tpm.ok, detail: tpm.ok ? tpm.stdout : tpm.stderr || tpm.error }
      ]
    };
  }
}

export class MacosOsApprovalSigner extends OsDigestSigner {
  constructor() {
    super("macos", "macos-keychain-secure-enclave");
  }

  assessReadiness() {
    const mismatch = platformStatus("macos");
    if (mismatch) {
      return mismatch;
    }
    const keychain = runCommand("security", ["-h"]);
    const enclave = runCommand("system_profiler", ["SPiBridgeDataType"]);
    return {
      status: keychain.ok ? "available" : "partial",
      checks: [
        { check: "keychain", ok: keychain.ok, detail: keychain.ok ? "available" : keychain.stderr || keychain.error },
        { check: "secure-enclave", ok: enclave.ok, detail: enclave.ok ? "probe-ok" : enclave.stderr || enclave.error }
      ]
    };
  }
}

export class LinuxOsApprovalSigner extends OsDigestSigner {
  constructor() {
    super("linux", "linux-key-service");
  }

  assessReadiness() {
    const mismatch = platformStatus("linux");
    if (mismatch) {
      return mismatch;
    }
    const keyctl = runCommand("keyctl", ["show"]);
    const gpg = runCommand("gpg", ["--version"]);
    return {
      status: keyctl.ok || gpg.ok ? "available" : "partial",
      checks: [
        { check: "keyctl", ok: keyctl.ok, detail: keyctl.ok ? "available" : keyctl.stderr || keyctl.error },
        { check: "gpg", ok: gpg.ok, detail: gpg.ok ? "available" : gpg.stderr || gpg.error }
      ]
    };
  }
}

export class WindowsOsApprovalVerifier extends OsDigestVerifier {
  constructor() {
    super("windows");
  }
}

export class MacosOsApprovalVerifier extends OsDigestVerifier {
  constructor() {
    super("macos");
  }
}

export class LinuxOsApprovalVerifier extends OsDigestVerifier {
  constructor() {
    super("linux");
  }
}
