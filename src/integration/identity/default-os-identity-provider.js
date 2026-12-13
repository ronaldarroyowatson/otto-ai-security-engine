import { IdentityMappingProvider } from "./identity-mapping-provider.js";

function requireField(rawIdentity, fieldName, platform) {
  const value = rawIdentity[fieldName];
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error(`${platform} identity requires non-empty '${fieldName}'.`);
  }
  const normalized = String(value).trim();
  if (normalized.length === 0) {
    throw new Error(`${platform} identity requires non-empty '${fieldName}'.`);
  }
  return normalized;
}

export class DefaultOsIdentityProvider extends IdentityMappingProvider {
  constructor(platform) {
    super(platform);
  }

  normalize(rawIdentity) {
    if (this.platform === "windows") {
      return {
        platform: "windows",
        stableId: requireField(rawIdentity, "sid", "windows"),
        displayName: requireField(rawIdentity, "accountName", "windows"),
        issuerHint: rawIdentity.issuerHint ?? "windows-identity"
      };
    }

    if (this.platform === "macos") {
      return {
        platform: "macos",
        stableId: String(requireField(rawIdentity, "uid", "macos")),
        displayName: requireField(rawIdentity, "username", "macos"),
        issuerHint: rawIdentity.issuerHint ?? "macos-identity"
      };
    }

    if (this.platform === "linux") {
      return {
        platform: "linux",
        stableId: String(requireField(rawIdentity, "uid", "linux")),
        displayName: requireField(rawIdentity, "username", "linux"),
        issuerHint: rawIdentity.issuerHint ?? "linux-identity"
      };
    }

    throw new Error(`Unsupported platform '${this.platform}'.`);
  }

  toPrincipal(normalizedIdentity, context = {}) {
    return {
      contractVersion: context.contractVersion ?? "1.0.0",
      principalId: `${normalizedIdentity.platform}:${normalizedIdentity.stableId}`,
      issuer: `os://${normalizedIdentity.issuerHint}`,
      type: context.principalType ?? "user",
      trustSource: context.trustSource ?? "workload-identity",
      createdAt: context.createdAt ?? new Date().toISOString(),
      expiresAt: context.expiresAt
    };
  }
}
