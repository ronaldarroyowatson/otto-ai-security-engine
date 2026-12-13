export const WAVE2B_CAPABILITIES = {
  WORKFLOW_DRAFT_UPDATE: "workflow.draft.update",
  WORKBENCH_UPDATE: "workbench.update"
};

export const WAVE2B_OPERATIONS = {
  WORKFLOW_DRAFT_UPDATE: {
    operationType: "workflow.draft.update",
    capability: WAVE2B_CAPABILITIES.WORKFLOW_DRAFT_UPDATE,
    requiresApproval: true,
    riskLevel: "medium-high",
    metadataDomain: "workflow-draft"
  },
  WORKBENCH_UPDATE: {
    operationType: "workbench.update",
    capability: WAVE2B_CAPABILITIES.WORKBENCH_UPDATE,
    requiresApproval: false,
    riskLevel: "medium",
    metadataDomain: "workbench"
  },
  WORKFLOW_DRAFT_ROLLBACK: {
    operationType: "workflow.draft.rollback",
    capability: WAVE2B_CAPABILITIES.WORKFLOW_DRAFT_UPDATE,
    requiresApproval: true,
    riskLevel: "medium-high",
    metadataDomain: "workflow-draft"
  },
  WORKBENCH_ROLLBACK: {
    operationType: "workbench.rollback",
    capability: WAVE2B_CAPABILITIES.WORKBENCH_UPDATE,
    requiresApproval: true,
    riskLevel: "medium",
    metadataDomain: "workbench"
  }
};

export function getWave2bOperation(operationType) {
  return Object.values(WAVE2B_OPERATIONS).find((operation) => operation.operationType === operationType) ?? null;
}
