import { ALLOWED_TONES } from "../data/policies.js";

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Validates the POST /support/reply request body before any model call is made.
 */
export function validateSupportRequest(body) {
  if (!isPlainObject(body)) {
    return {
      valid: false,
      errors: ["Request body must be a valid JSON object."],
    };
  }

  const errors = [];

  let customerName = "";
  if (typeof body.customerName !== "string") {
    errors.push("customerName must be a non-empty string.");
  } else {
    customerName = body.customerName.trim();
    if (!customerName) {
      errors.push("customerName must not be blank.");
    }
  }

  let complaint = "";
  if (typeof body.complaint !== "string") {
    errors.push("complaint must be a non-empty string.");
  } else {
    complaint = body.complaint.trim();
    if (!complaint) {
      errors.push("complaint must not be blank.");
    }
  }

  let tone = "";
  if (typeof body.tone !== "string") {
    errors.push(
      `tone must be a string and one of: ${ALLOWED_TONES.join(", ")}.`
    );
  } else {
    tone = body.tone.trim().toLowerCase();
    if (!tone) {
      errors.push("tone must not be blank.");
    } else if (!ALLOWED_TONES.includes(tone)) {
      errors.push(
        `tone must be one of: ${ALLOWED_TONES.join(", ")}.`
      );
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: { customerName, complaint, tone },
  };
}
