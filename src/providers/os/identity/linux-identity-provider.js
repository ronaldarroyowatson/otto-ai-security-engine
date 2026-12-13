import os from "node:os";
import { IdentityMappingProvider } from "../../../integration/identity/identity-mapping-provider.js";

export class LinuxIdentityProvider extends IdentityMappingProvider {
  constructor() {
    super("linux");
  }

  normalize(rawIdentity = {}) {
    const user = os.userInfo();
    const uid = rawIdentity.uid ?? (process.platform === "linux" ? user.uid : null);
    const gid = rawIdentity.gid ?? (process.platform === "linux" ? user.gid : null);
    const username = rawIdentity.username ?? (process.platform === "linux" ? user.username : null);

    if (uid === null || uid === undefined) {
      throw new Error("Unable to resolve Linux uid.");
    }
    if (gid === null || gid === undefined) {
      throw new Error("Unable to resolve Linux gid.");
    }
    if (!username || String(username).trim().length === 0) {
      throw new Error("Unable to resolve Linux username.");
    }

    return {
      platform: "linux",
      stableId: String(uid),
      groupId: String(gid),
      displayName: String(username).trim(),
      issuerHint: "linux-account"
    };
  }

  toPrincipal(normalizedIdentity, context = {}) {
    return {
      contractVersion: context.contractVersion ?? "1.0.0",
      principalId: `linux:${normalizedIdentity.stableId}`,
      issuer: "os://linux-account",
      type: context.principalType ?? "user",
      trustSource: context.trustSource ?? "workload-identity",
      createdAt: context.createdAt ?? new Date().toISOString(),
      expiresAt: context.expiresAt
    };
  }
}
