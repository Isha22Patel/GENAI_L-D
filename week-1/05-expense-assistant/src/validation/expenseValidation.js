function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Validates the POST /expenses/chat request body before invoking the agent.
 */
export function validateExpenseRequest(body) {
  if (!isPlainObject(body)) {
    return {
      valid: false,
      errors: ["Request body must be a valid JSON object."],
    };
  }

  const errors = [];

  let prompt = "";
  if (typeof body.prompt !== "string") {
    errors.push("prompt must be a non-empty string.");
  } else {
    prompt = body.prompt.trim();
    if (!prompt) {
      errors.push("prompt must not be blank.");
    }
  }

  let allowExpenseUpdates = false;
  if (body.allowExpenseUpdates !== undefined) {
    if (typeof body.allowExpenseUpdates !== "boolean") {
      errors.push("allowExpenseUpdates must be a boolean when provided.");
    } else {
      allowExpenseUpdates = body.allowExpenseUpdates;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: { prompt, allowExpenseUpdates },
  };
}
