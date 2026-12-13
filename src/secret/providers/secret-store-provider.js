export class SecretStoreProvider {
  storeSecret(_record) {
    throw new Error("SecretStoreProvider.storeSecret must be implemented.");
  }

  getSecretMetadata(_handle) {
    throw new Error("SecretStoreProvider.getSecretMetadata must be implemented.");
  }

  listSecretMetadata() {
    throw new Error("SecretStoreProvider.listSecretMetadata must be implemented.");
  }

  createLease(_leaseRequest) {
    throw new Error("SecretStoreProvider.createLease must be implemented.");
  }

  consumeLease(_leaseId) {
    throw new Error("SecretStoreProvider.consumeLease must be implemented.");
  }

  incrementLeaseUse(_leaseId) {
    throw new Error("SecretStoreProvider.incrementLeaseUse must be implemented.");
  }

  getLease(_leaseId) {
    throw new Error("SecretStoreProvider.getLease must be implemented.");
  }
}
