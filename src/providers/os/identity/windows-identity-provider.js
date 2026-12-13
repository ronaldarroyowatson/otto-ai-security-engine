import os from "node:os";
import { IdentityMappingProvider } from "../../../integration/identity/identity-mapping-provider.js";
import { runCommand } from "../common/os-command-utils.js";

function resolveCurrentSid() {
  const probe = runCommand("powershell", [
    "-NoProfile",
    "-Command",
    "[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value"
  ]);
  if (probe.ok && probe.stdout.length > 0) {
    return probe.stdout;
  }
  return null;
}

export class WindowsIdentityProvider extends IdentityMappingProvider {
  constructor() {
    super("windows");
  }

  normalize(rawIdentity = {}) {
    const username = rawIdentity.accountName ?? os.userInfo().username;
    const sid = rawIdentity.sid ?? resolveCurrentSid();
    if (!sid || String(sid).trim().length === 0) {
      throw new Error("Unable to resolve Windows SID.");
    }

    return {
      platform: "windows",
      stableId: String(sid).trim(),
      displayName: String(username).trim(),
      issuerHint: "windows-account"
    };
  }

  toPrincipal(normalizedIdentity, context = {}) {
    return {
      contractVersion: context.contractVersion ?? "1.0.0",
      principalId: `windows:${normalizedIdentity.stableId}`,
      issuer: "os://windows-account",
      type: context.principalType ?? "user",
      trustSource: context.trustSource ?? "workload-identity",
      createdAt: context.createdAt ?? new Date().toISOString(),
      expiresAt: context.expiresAt
    };
  }
}
