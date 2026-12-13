import os from "node:os";
import { IdentityMappingProvider } from "../../../integration/identity/identity-mapping-provider.js";

export class MacosIdentityProvider extends IdentityMappingProvider {
  constructor() {
    super("macos");
  }

  normalize(rawIdentity = {}) {
    const user = os.userInfo();
    const uid = rawIdentity.uid ?? (process.platform === "darwin" ? user.uid : null);
    const username = rawIdentity.username ?? (process.platform === "darwin" ? user.username : null);
    if (uid === null || uid === undefined) {
      throw new Error("Unable to resolve macOS uid.");
    }
    if (!username || String(username).trim().length === 0) {
      throw new Error("Unable to resolve macOS username.");
    }

    return {
      platform: "macos",
      stableId: String(uid),
      displayName: String(username).trim(),
      issuerHint: "macos-account"
    };
  }

  toPrincipal(normalizedIdentity, context = {}) {
    return {
      contractVersion: context.contractVersion ?? "1.0.0",
      principalId: `macos:${normalizedIdentity.stableId}`,
      issuer: "os://macos-account",
      type: context.principalType ?? "user",
      trustSource: context.trustSource ?? "workload-identity",
      createdAt: context.createdAt ?? new Date().toISOString(),
      expiresAt: context.expiresAt
    };
  }
}
