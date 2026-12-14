import crypto from "node:crypto";
import { WAVE2CB_ALLOWED_FIELDS, WAVE2CB_PROHIBITED_FIELDS } from "./wave2cb-context-update-capabilities.js";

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

function flattenPatchFields(patch = {}) {
  const fields = [];
  if (Object.prototype.hasOwnProperty.call(patch, "contextName")) {
    fields.push("contextName");
  }
  if (Object.prototype.hasOwnProperty.call(patch, "freshnessTimestamp")) {
    fields.push("freshnessTimestamp");
  }
  if (patch.document && typeof patch.document === "object") {
    if (Object.prototype.hasOwnProperty.call(patch.document, "pageNumber")) {
      fields.push("document.pageNumber");
    }
    if (Object.prototype.hasOwnProperty.call(patch.document, "text")) {
      fields.push("document.text");
    }
  }
  for (const key of ["classification", "ownerId", "creatorId", "contextId", "acl", "sharing", "delegation", "export", "delete", "lifecycleState"]) {
    if (Object.prototype.hasOwnProperty.call(patch, key)) {
      fields.push(key);
    }
  }
  return fields;
}

export function digestContextMetadataPatch(requestPayload) {
  const serialized = JSON.stringify(requestPayload ?? {});
  return {
    algorithm: "sha256",
    value: crypto.createHash("sha256").update(serialized).digest("hex")
  };
}

export function digestContextSnapshot(snapshot) {
  const serialized = JSON.stringify(snapshot ?? {});
  return {
    algorithm: "sha256",
    value: crypto.createHash("sha256").update(serialized).digest("hex")
  };
}

export function validateMetadataUpdatePatch(patch) {
  if (!patch || typeof patch !== "object") {
    return { valid: false, errors: ["metadata patch must be an object."], allowedFields: [] };
  }

  const errors = [];
  const patchFields = flattenPatchFields(patch);
  const prohibited = patchFields.filter((field) => WAVE2CB_PROHIBITED_FIELDS.includes(field));
  if (prohibited.length > 0) {
    errors.push(`prohibited fields in metadata update patch: ${prohibited.join(", ")}`);
  }

  const allowedFields = patchFields.filter((field) => WAVE2CB_ALLOWED_FIELDS.includes(field));
  if (allowedFields.length === 0) {
    errors.push("metadata update patch must include at least one approved metadata field.");
  }

  const nonWhitelisted = patchFields.filter(
    (field) => !WAVE2CB_ALLOWED_FIELDS.includes(field) && !WAVE2CB_PROHIBITED_FIELDS.includes(field)
  );
  if (nonWhitelisted.length > 0) {
    errors.push(`unsupported metadata fields in patch: ${nonWhitelisted.join(", ")}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    allowedFields
  };
}

export function validateContextMetadataUpdateEnvelope(envelope) {
  if (!envelope || typeof envelope !== "object") {
    return { valid: false, errors: ["context metadata update envelope must be an object."] };
  }
  const errors = [];
  if (!envelope.principal || typeof envelope.principal !== "object") {
    errors.push("principal is required.");
  }
  assertWithErrors(envelope.ownerId, "ownerId", errors);
  assertWithErrors(envelope.resourceId, "resourceId", errors);
  assertWithErrors(envelope.targetOperation, "targetOperation", errors);
  assertWithErrors(envelope.grantId, "grantId", errors);
  assertWithErrors(envelope.correlationId, "correlationId", errors);
  if (!Number.isInteger(envelope.baseVersion) || envelope.baseVersion < 1) {
    errors.push("baseVersion must be an integer >= 1.");
  }
  if (!Number.isInteger(envelope.expectedVersion) || envelope.expectedVersion < 2) {
    errors.push("expectedVersion must be an integer >= 2.");
  }
  if (!envelope.requestDigest || typeof envelope.requestDigest !== "object") {
    errors.push("requestDigest is required.");
  } else {
    assertWithErrors(envelope.requestDigest.algorithm, "requestDigest.algorithm", errors);
    assertWithErrors(envelope.requestDigest.value, "requestDigest.value", errors);
  }
  if (!envelope.baseDigest || typeof envelope.baseDigest !== "object") {
    errors.push("baseDigest is required.");
  } else {
    assertWithErrors(envelope.baseDigest.algorithm, "baseDigest.algorithm", errors);
    assertWithErrors(envelope.baseDigest.value, "baseDigest.value", errors);
  }
  if (!Array.isArray(envelope.patchFields) || envelope.patchFields.length === 0) {
    errors.push("patchFields are required.");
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
