function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateRequiredString(value, fieldName, errors) {
  if (typeof value !== "string") {
    errors.push(`${fieldName} must be a non-empty string.`);
    return "";
  }

  const trimmed = value.trim();
  if (!trimmed) {
    errors.push(`${fieldName} must not be blank.`);
    return "";
  }

  return trimmed;
}

/**
 * Validates the POST /interview/evaluate request body before calling the model.
 * Supports an optional `referenceAnswer` string for bonus rubric comparison.
 */
export function validateEvaluationRequest(body) {
  if (!isPlainObject(body)) {
    return {
      valid: false,
      errors: ["Request body must be a valid JSON object."],
    };
  }

  const errors = [];

  const topic = validateRequiredString(body.topic, "topic", errors);
  const difficulty = validateRequiredString(body.difficulty, "difficulty", errors);
  const question = validateRequiredString(body.question, "question", errors);
  const candidateAnswer = validateRequiredString(
    body.candidateAnswer,
    "candidateAnswer",
    errors
  );

  let referenceAnswer;
  if (body.referenceAnswer !== undefined && body.referenceAnswer !== null) {
    if (typeof body.referenceAnswer !== "string") {
      errors.push("referenceAnswer must be a string when provided.");
    } else {
      const trimmedRef = body.referenceAnswer.trim();
      if (trimmedRef) {
        referenceAnswer = trimmedRef;
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const data = { topic, difficulty, question, candidateAnswer };
  if (referenceAnswer !== undefined) {
    data.referenceAnswer = referenceAnswer;
  }

  return { valid: true, data };
}
