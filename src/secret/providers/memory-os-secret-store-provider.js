import crypto from "node:crypto";
import { SecretStoreProvider } from "./secret-store-provider.js";

function hashAccessReference(secretValue, leaseId, operation) {
  return crypto.createHash("sha256").update(`${secretValue}:${leaseId}:${operation}`).digest("hex");
}

export class MemoryOsSecretStoreProvider extends SecretStoreProvider {
  constructor(options = {}) {
    super();
    this.platform = options.platform ?? "generic";
    this.providerName = options.providerName ?? "memory-os-secret-store";
    this.readiness = options.readiness ?? { status: "simulated", checks: [] };
    this.secrets = new Map();
    this.leases = new Map();
  }

  storeSecret(record) {
    if (this.secrets.has(record.handle)) {
      throw new Error(`Secret handle '${record.handle}' already exists.`);
    }

    const stored = {
      handle: record.handle,
      ownerPrincipalId: record.ownerPrincipalId,
      metadata: record.metadata ?? {},
      constraints: record.constraints ?? {},
      createdAt: record.createdAt ?? new Date().toISOString(),
      status: "active",
      provider: {
        platform: this.platform,
        providerName: this.providerName,
        readiness: this.readiness
      },
      secretValue: record.secretValue
    };

    this.secrets.set(record.handle, stored);
    return this.#toPublicSecret(stored);
  }

  getSecretMetadata(handle) {
    const record = this.secrets.get(handle);
    return record ? this.#toPublicSecret(record) : null;
  }

  listSecretMetadata() {
    return Array.from(this.secrets.values()).map((record) => this.#toPublicSecret(record));
  }

  createLease(leaseRequest) {
    const secret = this.secrets.get(leaseRequest.handle);
    if (!secret) {
      throw new Error(`Unknown secret handle '${leaseRequest.handle}'.`);
    }
    if (secret.status !== "active") {
      throw new Error(`Secret handle '${leaseRequest.handle}' is not active.`);
    }

    const leaseId = leaseRequest.leaseId ?? `lease-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const lease = {
      leaseId,
      handle: leaseRequest.handle,
      principalId: leaseRequest.principalId,
      capabilityGrantId: leaseRequest.capabilityGrantId,
      machineId: leaseRequest.machineId,
      approvalLevel: leaseRequest.approvalLevel,
      expiresAt: leaseRequest.expiresAt,
      usageLimit: leaseRequest.usageLimit,
      usageCount: 0,
      createdAt: leaseRequest.createdAt ?? new Date().toISOString(),
      status: "active"
    };
    this.leases.set(leaseId, lease);
    return this.#toPublicLease(lease);
  }

  getLease(leaseId) {
    const lease = this.leases.get(leaseId);
    return lease ? this.#toPublicLease(lease) : null;
  }

  consumeLease(leaseId) {
    const lease = this.leases.get(leaseId);
    if (!lease) {
      throw new Error(`Unknown lease '${leaseId}'.`);
    }
    const secret = this.secrets.get(lease.handle);
    if (!secret) {
      throw new Error(`Secret '${lease.handle}' no longer exists.`);
    }
    return {
      lease: { ...lease },
      secretValue: secret.secretValue
    };
  }

  incrementLeaseUse(leaseId) {
    const lease = this.leases.get(leaseId);
    if (!lease) {
      throw new Error(`Unknown lease '${leaseId}'.`);
    }
    lease.usageCount += 1;
    this.leases.set(leaseId, lease);
    return this.#toPublicLease(lease);
  }

  createAccessReference(leaseId, operation) {
    const consumed = this.consumeLease(leaseId);
    return hashAccessReference(consumed.secretValue, leaseId, operation);
  }

  #toPublicSecret(record) {
    return {
      handle: record.handle,
      ownerPrincipalId: record.ownerPrincipalId,
      metadata: record.metadata,
      constraints: record.constraints,
      createdAt: record.createdAt,
      status: record.status,
      provider: record.provider
    };
  }

  #toPublicLease(lease) {
    return {
      leaseId: lease.leaseId,
      handle: lease.handle,
      principalId: lease.principalId,
      capabilityGrantId: lease.capabilityGrantId,
      machineId: lease.machineId,
      approvalLevel: lease.approvalLevel,
      expiresAt: lease.expiresAt,
      usageLimit: lease.usageLimit,
      usageCount: lease.usageCount,
      createdAt: lease.createdAt,
      status: lease.status
    };
  }
}
