function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Validates the POST /helpdesk/chat request body before invoking the agent.
 */
export function validateHelpdeskRequest(body) {
  if (!isPlainObject(body)) {
    return {
      valid: false,
      errors: ["Request body must be a valid JSON object."],
    };
  }

  if (typeof body.prompt !== "string") {
    return {
      valid: false,
      errors: ["prompt must be a non-empty string."],
    };
  }

  const prompt = body.prompt.trim();
  if (!prompt) {
    return {
      valid: false,
      errors: ["prompt must not be blank."],
    };
  }

  return {
    valid: true,
    data: { prompt },
  };
}
