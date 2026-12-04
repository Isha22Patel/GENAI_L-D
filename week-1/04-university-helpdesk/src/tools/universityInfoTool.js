import { tool } from "langchain";
import { z } from "zod";
import {
  getAvailableTopics,
  lookupUniversityInformation,
} from "../services/universityLookup.js";

const availableTopics = getAvailableTopics();

/**
 * Custom LangChain tool exposing internal university policies to the agent.
 * Zod validates the tool input shape; lookupUniversityInformation checks policy existence.
 */
export const universityInfoTool = tool(
  async ({ topic }) => {
    const result = lookupUniversityInformation(topic);
    console.log(
      `[tool:get_university_information] topic="${topic}" -> found=${result.found}`
    );
    return JSON.stringify(result);
  },
  {
    name: "get_university_information",
    description:
      `Retrieves official internal university policy information for a single topic. ` +
      `Valid topics are: ${availableTopics.join(", ")}. ` +
      `Call this tool once per relevant topic when answering a student question.`,
    schema: z.object({
      topic: z
        .string()
        .trim()
        .min(1, "topic must not be blank.")
        .describe(
          `The single university policy topic to look up (e.g., ${availableTopics.join(", ")}).`
        ),
    }),
  }
);
