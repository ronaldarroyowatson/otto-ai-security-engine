export const WAVE1_READONLY_OPERATIONS = [
  {
    operationId: "command.discovery",
    capability: "command.discovery",
    policyId: "policy.command.discovery.v1",
    riskLevel: "low",
    requiresApproval: false,
    category: "command",
    allowedMachines: ["maestro-shell"]
  },
  {
    operationId: "command.list",
    capability: "command.list",
    policyId: "policy.command.list.v1",
    riskLevel: "low",
    requiresApproval: false,
    category: "command",
    allowedMachines: ["maestro-shell"]
  },
  {
    operationId: "context.list",
    capability: "context.list",
    policyId: "policy.context.list.v1",
    riskLevel: "low",
    requiresApproval: false,
    category: "context",
    allowedMachines: ["maestro-shell"]
  },
  {
    operationId: "context.get",
    capability: "context.get",
    policyId: "policy.context.get.v1",
    riskLevel: "medium",
    requiresApproval: true,
    category: "context",
    allowedMachines: ["maestro-shell"]
  },
  {
    operationId: "prompt.list",
    capability: "prompt.list",
    policyId: "policy.prompt.list.v1",
    riskLevel: "low",
    requiresApproval: false,
    category: "prompt",
    allowedMachines: ["maestro-shell"]
  },
  {
    operationId: "prompt.get",
    capability: "prompt.get",
    policyId: "policy.prompt.get.v1",
    riskLevel: "medium",
    requiresApproval: true,
    category: "prompt",
    allowedMachines: ["maestro-shell"]
  },
  {
    operationId: "provider.discovery",
    capability: "provider.discovery",
    policyId: "policy.provider.discovery.v1",
    riskLevel: "low",
    requiresApproval: false,
    category: "provider",
    allowedMachines: ["maestro-shell"]
  },
  {
    operationId: "provider.health",
    capability: "provider.health",
    policyId: "policy.provider.health.v1",
    riskLevel: "low",
    requiresApproval: false,
    category: "provider",
    allowedMachines: ["maestro-shell"]
  }
];

export function getWave1ReadOnlyOperation(operationId) {
  return WAVE1_READONLY_OPERATIONS.find((operation) => operation.operationId === operationId) ?? null;
}

export function listWave1ReadOnlyOperations() {
  return WAVE1_READONLY_OPERATIONS.map((operation) => ({ ...operation, allowedMachines: [...operation.allowedMachines] }));
}
