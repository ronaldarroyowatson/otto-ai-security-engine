import crypto from "node:crypto";

function assertString(value, fieldName) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${fieldName} is required.`);
  }
}

export function digestMutationRequest(requestPayload) {
  const serialized = JSON.stringify(requestPayload ?? {});
  return {
    algorithm: "sha256",
    value: crypto.createHash("sha256").update(serialized).digest("hex")
  };
}

export function validateMutationEnvelope(envelope) {
  if (!envelope || typeof envelope !== "object") {
    return { valid: false, errors: ["mutation envelope must be an object."] };
  }
  const errors = [];
  if (!envelope.principal || typeof envelope.principal !== "object") {
    errors.push("principal is required.");
  }
  assertWithErrors(envelope.resourceId, "resourceId", errors);
  if (!Number.isInteger(envelope.baseVersion) || envelope.baseVersion < 0) {
    errors.push("baseVersion must be a non-negative integer.");
  }
  assertWithErrors(envelope.targetOperation, "targetOperation", errors);
  assertWithErrors(envelope.grantId, "grantId", errors);
  assertWithErrors(envelope.correlationId, "correlationId", errors);
  if (!envelope.requestDigest || typeof envelope.requestDigest !== "object") {
    errors.push("requestDigest is required.");
  } else {
    assertWithErrors(envelope.requestDigest.algorithm, "requestDigest.algorithm", errors);
    assertWithErrors(envelope.requestDigest.value, "requestDigest.value", errors);
  }
  return {
    valid: errors.length === 0,
    errors
  };
}

function assertWithErrors(value, fieldName, errors) {
  try {
    assertString(value, fieldName);
  } catch (error) {
    errors.push(error.message);
  }
}
