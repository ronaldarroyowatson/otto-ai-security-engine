import { validatePrincipalIdentity } from "../../authority/common.js";
import { LinuxIdentityProvider } from "../../providers/os/identity/linux-identity-provider.js";
import { MacosIdentityProvider } from "../../providers/os/identity/macos-identity-provider.js";
import { WindowsIdentityProvider } from "../../providers/os/identity/windows-identity-provider.js";

function assertValidPrincipal(principal) {
  const validation = validatePrincipalIdentity(principal);
  if (!validation.valid) {
    throw new Error(`Mapped principal is invalid: ${validation.errors.join("; ")}`);
  }
}

export class IdentityMappingService {
  constructor(options = {}) {
    this.providers = new Map();
    this.registerProvider("windows", options.windowsProvider ?? new WindowsIdentityProvider());
    this.registerProvider("macos", options.macosProvider ?? new MacosIdentityProvider());
    this.registerProvider("linux", options.linuxProvider ?? new LinuxIdentityProvider());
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
