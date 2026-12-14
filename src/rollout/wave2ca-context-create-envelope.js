import crypto from "node:crypto";

function assertString(value, fieldName) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${fieldName} is required.`);
  }
}

function assertWithErrors(value, fieldName, errors) {
  try {
    assertString(value, fieldName);
  } catch (error) {
    errors.push(error.message);
  }
}

export function digestContextCreateRequest(requestPayload) {
  const serialized = JSON.stringify(requestPayload ?? {});
  return {
    algorithm: "sha256",
    value: crypto.createHash("sha256").update(serialized).digest("hex")
  };
}

export function validateContextCreateEnvelope(envelope) {
  if (!envelope || typeof envelope !== "object") {
    return { valid: false, errors: ["context create envelope must be an object."] };
  }

  const errors = [];
  if (!envelope.principal || typeof envelope.principal !== "object") {
    errors.push("principal is required.");
  }
  assertWithErrors(envelope.ownerId, "ownerId", errors);
  assertWithErrors(envelope.classification, "classification", errors);
  assertWithErrors(envelope.resourceId, "resourceId", errors);
  assertWithErrors(envelope.targetOperation, "targetOperation", errors);
  assertWithErrors(envelope.grantId, "grantId", errors);
  assertWithErrors(envelope.correlationId, "correlationId", errors);
  if (!envelope.requestDigest || typeof envelope.requestDigest !== "object") {
    errors.push("requestDigest is required.");
  } else {
    assertWithErrors(envelope.requestDigest.algorithm, "requestDigest.algorithm", errors);
    assertWithErrors(envelope.requestDigest.value, "requestDigest.value", errors);
  }
  if (!envelope.authorityReferences || typeof envelope.authorityReferences !== "object") {
    errors.push("authorityReferences is required.");
  } else {
    assertWithErrors(envelope.authorityReferences.authorizationRequestId, "authorityReferences.authorizationRequestId", errors);
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
