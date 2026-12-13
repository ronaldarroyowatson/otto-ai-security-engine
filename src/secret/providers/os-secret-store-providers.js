import { runCommand } from "../../providers/os/common/os-command-utils.js";
import { MemoryOsSecretStoreProvider } from "./memory-os-secret-store-provider.js";

function platformMismatch(targetPlatform, currentPlatform) {
  if (
    (targetPlatform === "windows" && currentPlatform !== "win32") ||
    (targetPlatform === "macos" && currentPlatform !== "darwin") ||
    (targetPlatform === "linux" && currentPlatform !== "linux")
  ) {
    return {
      status: "simulated",
      checks: [{ check: "platform", ok: false, detail: "platform-mismatch" }]
    };
  }
  return null;
}

function windowsReadiness() {
  const mismatch = platformMismatch("windows", process.platform);
  if (mismatch) {
    return mismatch;
  }
  const credentialManager = runCommand("cmd", ["/c", "cmdkey /list"]);
  const dpapi = runCommand("powershell", [
    "-NoProfile",
    "-Command",
    "[Convert]::ToBase64String([System.Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes('otto-probe'),$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser))"
  ]);
  const tpm = runCommand("powershell", ["-NoProfile", "-Command", "Get-Tpm | Select-Object -ExpandProperty TpmPresent"]);
  return {
    status: credentialManager.ok || dpapi.ok ? "available" : "partial",
    checks: [
      { check: "credential-manager", ok: credentialManager.ok, detail: credentialManager.ok ? "ok" : credentialManager.stderr || credentialManager.error },
      { check: "dpapi", ok: dpapi.ok, detail: dpapi.ok ? "ok" : dpapi.stderr || dpapi.error },
      { check: "tpm-readiness", ok: tpm.ok, detail: tpm.ok ? tpm.stdout : tpm.stderr || tpm.error }
    ]
  };
}

function macosReadiness() {
  const mismatch = platformMismatch("macos", process.platform);
  if (mismatch) {
    return mismatch;
  }
  const keychain = runCommand("security", ["-h"]);
  const enclave = runCommand("system_profiler", ["SPiBridgeDataType"]);
  return {
    status: keychain.ok ? "available" : "partial",
    checks: [
      { check: "keychain", ok: keychain.ok, detail: keychain.ok ? "ok" : keychain.stderr || keychain.error },
      { check: "secure-enclave", ok: enclave.ok, detail: enclave.ok ? "ok" : enclave.stderr || enclave.error }
    ]
  };
}

function linuxReadiness() {
  const mismatch = platformMismatch("linux", process.platform);
  if (mismatch) {
    return mismatch;
  }
  const libsecret = runCommand("secret-tool", ["--help"]);
  const keyring = runCommand("gnome-keyring-daemon", ["--version"]);
  const kwallet = runCommand("kwalletd6", ["--version"]);
  return {
    status: libsecret.ok || keyring.ok || kwallet.ok ? "available" : "partial",
    checks: [
      { check: "libsecret", ok: libsecret.ok, detail: libsecret.ok ? "ok" : libsecret.stderr || libsecret.error },
      { check: "gnome-keyring", ok: keyring.ok, detail: keyring.ok ? "ok" : keyring.stderr || keyring.error },
      { check: "kwallet", ok: kwallet.ok, detail: kwallet.ok ? "ok" : kwallet.stderr || kwallet.error }
    ]
  };
}

export class WindowsSecretStoreProvider extends MemoryOsSecretStoreProvider {
  constructor() {
    super({
      platform: "windows",
      providerName: "windows-credential-manager-dpapi",
      readiness: windowsReadiness()
    });
  }
}

export class MacosSecretStoreProvider extends MemoryOsSecretStoreProvider {
  constructor() {
    super({
      platform: "macos",
      providerName: "macos-keychain-secure-enclave",
      readiness: macosReadiness()
    });
  }
}

export class LinuxSecretStoreProvider extends MemoryOsSecretStoreProvider {
  constructor() {
    super({
      platform: "linux",
      providerName: "linux-libsecret-keyring",
      readiness: linuxReadiness()
    });
  }
}

export function createSecretStoreProviderForCurrentPlatform(platform = process.platform) {
  if (platform === "win32") {
    return new WindowsSecretStoreProvider();
  }
  if (platform === "darwin") {
    return new MacosSecretStoreProvider();
  }
  return new LinuxSecretStoreProvider();
}
