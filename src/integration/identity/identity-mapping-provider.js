export class IdentityMappingProvider {
  constructor(platform) {
    this.platform = platform;
  }

  normalize(_rawIdentity) {
    throw new Error("IdentityMappingProvider.normalize must be implemented.");
  }

  toPrincipal(_normalizedIdentity, _context = {}) {
    throw new Error("IdentityMappingProvider.toPrincipal must be implemented.");
  }
}
