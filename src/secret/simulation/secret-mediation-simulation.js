export function runSecretMediationSimulation(mediationService, scenarios) {
  return scenarios.map((scenario) => ({
    scenarioId: scenario.scenarioId,
    description: scenario.description,
    result: mediationService.mediate(scenario.request)
  }));
}

export function createDefaultSecretMediationScenarios(basePrincipal, approvals = {}) {
  return [
    {
      scenarioId: "raspberry-pi-admin",
      description: "Raspberry Pi administration through mediated SSH capability.",
      request: {
        consumer: "maestro",
        operation: "provider.invoke",
        resource: "device://raspberrypi/admin",
        principal: basePrincipal,
        secretHandle: "raspberrypi-admin",
        machineId: "workstation-01",
        reason: "service-maintenance"
      }
    },
    {
      scenarioId: "github-api",
      description: "GitHub API access through mediated provider invocation.",
      request: {
        consumer: "maestro",
        operation: "provider.invoke",
        resource: "provider://github",
        principal: basePrincipal,
        secretHandle: "github-personal",
        machineId: "workstation-01",
        reason: "repository-automation"
      }
    },
    {
      scenarioId: "openai-provider",
      description: "OpenAI provider access through mediated invocation.",
      request: {
        consumer: "maestro",
        operation: "provider.invoke",
        resource: "provider://openai",
        principal: basePrincipal,
        secretHandle: "openai-primary",
        machineId: "workstation-01",
        reason: "model-inference"
      }
    },
    {
      scenarioId: "plugin-activation",
      description: "Plugin activation requiring approval-based mediation.",
      request: {
        consumer: "plugin-host",
        operation: "plugin.activate",
        resource: "plugin://trusted/diagnostics",
        principal: basePrincipal,
        secretHandle: "provider-access",
        machineId: "workstation-01",
        reason: "plugin-activation",
        approvalArtifact: approvals.mediumRisk ?? null
      }
    }
  ];
}
