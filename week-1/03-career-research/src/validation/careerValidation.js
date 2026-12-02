const DEFAULT_WEEKS = 4;
const MIN_WEEKS = 1;
const MAX_WEEKS = 52;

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
 * Validates the POST /career/analyze request body before running the agent.
 * Allows an empty `currentSkills` array (representing a beginner) and supports
 * the bonus optional `weeksAvailable` integer (1-52, defaulting to 4).
 */
export function validateCareerRequest(body) {
  if (!isPlainObject(body)) {
    return {
      valid: false,
      errors: ["Request body must be a valid JSON object."],
    };
  }

  const errors = [];

  const targetRole = validateRequiredString(body.targetRole, "targetRole", errors);
  const experienceLevel = validateRequiredString(
    body.experienceLevel,
    "experienceLevel",
    errors
  );
  const location = validateRequiredString(body.location, "location", errors);

  let currentSkills = [];
  if (!Array.isArray(body.currentSkills)) {
    errors.push("currentSkills must be an array of strings (empty array is allowed).");
  } else {
    const cleaned = [];
    for (let i = 0; i < body.currentSkills.length; i += 1) {
      const skill = body.currentSkills[i];
      if (typeof skill !== "string" || !skill.trim()) {
        errors.push(`currentSkills[${i}] must be a non-empty string.`);
      } else {
        cleaned.push(skill.trim());
      }
    }
    currentSkills = cleaned;
  }

  let weeksAvailable = DEFAULT_WEEKS;
  if (body.weeksAvailable !== undefined && body.weeksAvailable !== null) {
    if (
      typeof body.weeksAvailable !== "number" ||
      !Number.isInteger(body.weeksAvailable) ||
      body.weeksAvailable < MIN_WEEKS ||
      body.weeksAvailable > MAX_WEEKS
    ) {
      errors.push(
        `weeksAvailable must be an integer between ${MIN_WEEKS} and ${MAX_WEEKS}.`
      );
    } else {
      weeksAvailable = body.weeksAvailable;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      targetRole,
      currentSkills,
      experienceLevel,
      location,
      weeksAvailable,
    },
  };
}
