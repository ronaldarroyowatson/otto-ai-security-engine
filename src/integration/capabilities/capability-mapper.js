function normalizeConsumer(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error("consumer must be a non-empty string.");
  }
  return value.trim().toLowerCase();
}

function normalizeOperation(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error("operation must be a non-empty string.");
  }
  return value.trim();
}

export class CapabilityMapper {
  constructor() {
    this.mappings = new Map();
  }

  registerMapping(mapping) {
    const consumer = normalizeConsumer(mapping.consumer);
    const operation = normalizeOperation(mapping.operation);
    if (typeof mapping.capability !== "string" || mapping.capability.trim().length === 0) {
      throw new Error("capability must be a non-empty string.");
    }

    const key = `${consumer}:${operation}`;
    const stored = {
      consumer,
      operation,
      capability: mapping.capability.trim(),
      requiresApproval: Boolean(mapping.requiresApproval),
      notes: mapping.notes ?? ""
    };
    this.mappings.set(key, stored);
    return { ...stored };
  }

  resolveCapability(consumer, operation) {
    const key = `${normalizeConsumer(consumer)}:${normalizeOperation(operation)}`;
    const mapping = this.mappings.get(key);
    return mapping ? { ...mapping } : null;
  }

  listMappings(consumer) {
    const normalizedConsumer = consumer ? normalizeConsumer(consumer) : null;
    return Array.from(this.mappings.values())
      .filter((mapping) => (normalizedConsumer ? mapping.consumer === normalizedConsumer : true))
      .map((mapping) => ({ ...mapping }));
  }
}

export function createDefaultCapabilityMapper() {
  const mapper = new CapabilityMapper();
  mapper.registerMapping({
    consumer: "maestro",
    operation: "provider.invoke",
    capability: "provider.invoke",
    requiresApproval: false
  });
  mapper.registerMapping({
    consumer: "maestro",
    operation: "context.export",
    capability: "context.export",
    requiresApproval: true
  });
  mapper.registerMapping({
    consumer: "maestro",
    operation: "command.dispatch",
    capability: "command.execute",
    requiresApproval: false
  });
  mapper.registerMapping({
    consumer: "maestro",
    operation: "filesystem.read",
    capability: "filesystem.read",
    requiresApproval: false
  });
  mapper.registerMapping({
    consumer: "maestro",
    operation: "filesystem.write",
    capability: "filesystem.write",
    requiresApproval: true
  });
  mapper.registerMapping({
    consumer: "plugin-host",
    operation: "plugin.install",
    capability: "plugin.install",
    requiresApproval: true
  });
  mapper.registerMapping({
    consumer: "plugin-host",
    operation: "plugin.activate",
    capability: "plugin.activate",
    requiresApproval: true
  });
  mapper.registerMapping({
    consumer: "update-services",
    operation: "update.validate",
    capability: "update.validate",
    requiresApproval: false
  });
  return mapper;
}
