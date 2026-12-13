import { validatePrincipalIdentity } from "../../authority/common.js";
import { DefaultOsIdentityProvider } from "./default-os-identity-provider.js";

function assertValidPrincipal(principal) {
  const validation = validatePrincipalIdentity(principal);
  if (!validation.valid) {
    throw new Error(`Mapped principal is invalid: ${validation.errors.join("; ")}`);
  }
}

export class IdentityMappingService {
  constructor(options = {}) {
    this.providers = new Map();
    this.registerProvider("windows", options.windowsProvider ?? new DefaultOsIdentityProvider("windows"));
    this.registerProvider("macos", options.macosProvider ?? new DefaultOsIdentityProvider("macos"));
    this.registerProvider("linux", options.linuxProvider ?? new DefaultOsIdentityProvider("linux"));
  }

  registerProvider(platform, provider) {
    if (!provider || typeof provider.normalize !== "function" || typeof provider.toPrincipal !== "function") {
      throw new Error(`Identity mapping provider for '${platform}' is invalid.`);
    }
    this.providers.set(platform, provider);
    return provider;
  }

  mapIdentity(platform, rawIdentity, context = {}) {
    const provider = this.providers.get(platform);
    if (!provider) {
      throw new Error(`No identity mapping provider registered for platform '${platform}'.`);
    }

    const normalized = provider.normalize(rawIdentity);
    const principal = provider.toPrincipal(normalized, context);
    assertValidPrincipal(principal);
    return {
      normalized,
      principal
    };
  }
}
