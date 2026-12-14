export const WAVE2CA_CAPABILITIES = {
  CONTEXT_CREATE: "context.create"
};

export const WAVE2CA_CLASSIFICATIONS = ["public", "internal", "confidential", "restricted"];

export const WAVE2CA_APPROVAL_REQUIRED_CLASSIFICATIONS = ["confidential", "restricted"];

export const WAVE2CA_OPERATIONS = {
  CONTEXT_CREATE: {
    operationType: "context.create",
    capability: WAVE2CA_CAPABILITIES.CONTEXT_CREATE,
    riskLevel: "medium",
    supportedClassifications: WAVE2CA_CLASSIFICATIONS
  }
};

export function getWave2caOperation(operationType) {
  return Object.values(WAVE2CA_OPERATIONS).find((operation) => operation.operationType === operationType) ?? null;
}

export function isValidContextClassification(classification) {
  return WAVE2CA_CLASSIFICATIONS.includes(classification);
}

export function requiresApprovalForContextClassification(classification) {
  return WAVE2CA_APPROVAL_REQUIRED_CLASSIFICATIONS.includes(classification);
}
