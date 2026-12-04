import { universityInformation } from "../data/universityData.js";

/**
 * Returns the canonical list of available university topic names.
 */
export function getAvailableTopics() {
  return universityInformation.map((entry) => entry.topic);
}

/**
 * Looks up an internal university policy by normalized topic name.
 * Returns a structured not-found result instead of guessing when no match exists.
 */
export function lookupUniversityInformation(topic) {
  const normalizedTopic =
    typeof topic === "string" ? topic.trim().toLowerCase() : "";

  if (!normalizedTopic) {
    return {
      found: false,
      topic: normalizedTopic,
      message: "No topic was provided.",
      availableTopics: getAvailableTopics(),
    };
  }

  const match = universityInformation.find(
    (entry) => entry.topic.trim().toLowerCase() === normalizedTopic
  );

  if (!match) {
    return {
      found: false,
      topic: normalizedTopic,
      message: `No university policy found for topic "${normalizedTopic}".`,
      availableTopics: getAvailableTopics(),
    };
  }

  return {
    found: true,
    topic: match.topic,
    information: match.information,
  };
}
