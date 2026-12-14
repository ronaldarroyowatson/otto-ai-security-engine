export const WAVE2CB_CAPABILITIES = {
  CONTEXT_UPDATE_METADATA: "context.update.metadata"
};

export const WAVE2CB_ALLOWED_FIELDS = ["contextName", "freshnessTimestamp", "document.pageNumber"];

export const WAVE2CB_PROHIBITED_FIELDS = [
  "classification",
  "ownerId",
  "creatorId",
  "contextId",
  "acl",
  "sharing",
  "delegation",
  "export",
  "delete",
  "lifecycleState",
  "document.text"
];

export const WAVE2CB_OPERATIONS = {
  CONTEXT_METADATA_UPDATE: {
    operationType: "context.update.metadata",
    capability: WAVE2CB_CAPABILITIES.CONTEXT_UPDATE_METADATA,
    riskLevel: "low-medium"
  }
};

export function getWave2cbOperation(operationType) {
  return Object.values(WAVE2CB_OPERATIONS).find((operation) => operation.operationType === operationType) ?? null;
}
