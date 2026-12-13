export const WAVE2A_CAPABILITIES = {
  PROMPT_WRITE: "prompt.write",
  WORKBENCH_SESSION_WRITE: "workbench.session.write"
};

export const WAVE2A_OPERATIONS = {
  PROMPT_DRAFT_CREATE: {
    operationType: "prompt.draft.create",
    capability: WAVE2A_CAPABILITIES.PROMPT_WRITE,
    requiresApproval: false,
    riskLevel: "low"
  },
  PROMPT_DRAFT_UPDATE: {
    operationType: "prompt.draft.update",
    capability: WAVE2A_CAPABILITIES.PROMPT_WRITE,
    requiresApproval: true,
    riskLevel: "medium"
  },
  WORKBENCH_DRAFT_CREATE: {
    operationType: "workbench.draft.create",
    capability: WAVE2A_CAPABILITIES.WORKBENCH_SESSION_WRITE,
    requiresApproval: false,
    riskLevel: "low"
  },
  PROMPT_DRAFT_ROLLBACK: {
    operationType: "prompt.draft.rollback",
    capability: WAVE2A_CAPABILITIES.PROMPT_WRITE,
    requiresApproval: true,
    riskLevel: "medium"
  }
};

export function getWave2aOperation(operationType) {
  return Object.values(WAVE2A_OPERATIONS).find((operation) => operation.operationType === operationType) ?? null;
}
