import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { HumanMessage, createAgent } from "langchain";
import { assertAgentConfig, config } from "../config/env.js";
import {
  buildAgentSystemPrompt,
  buildUserProfilePrompt,
} from "../prompts/careerPrompt.js";
import {
  extractFinalAgentText,
  inspectAgentTrace,
} from "../utils/agentOutput.js";

// Fail fast if Gemini or Tavily credentials are missing, without logging secrets.
assertAgentConfig();

// Initialize reusable chat model, Tavily search tool, and agent once outside the route handler.
const model = new ChatGoogle({
  model: config.geminiModel,
  apiKey: config.geminiApiKey,
  temperature: 0.2,
});

const tavilySearchTool = new TavilySearch({
  tavilyApiKey: config.tavilyApiKey,
  maxResults: 5,
  topic: "general",
  searchDepth: "basic",
});

const careerAgent = createAgent({
  model,
  tools: [tavilySearchTool],
  systemPrompt: buildAgentSystemPrompt(),
});

/**
 * Runs the search-enabled career research agent and returns ONLY its final text.
 */
export async function analyzeCareerProfile(profile) {
  const userPrompt = buildUserProfilePrompt(profile);

  const result = await careerAgent.invoke({
    messages: [new HumanMessage(userPrompt)],
  });

  const trace = inspectAgentTrace(result);
  console.log(
    `Agent trace: [${trace.sequence.join(" -> ")}] | searchUsed=${trace.usedSearch}`
  );

  const finalText = extractFinalAgentText(result);
  if (!finalText) {
    throw new Error("Agent returned an empty final response.");
  }

  return finalText;
}

/**
 * Standalone development check to verify Gemini + Tavily tool execution and inspect trace.
 */
export async function checkCareerAgent() {
  const sampleProfile = {
    targetRole: "Backend Developer",
    currentSkills: ["JavaScript", "Node.js", "Express"],
    experienceLevel: "Fresher",
    location: "India",
    weeksAvailable: 4,
  };

  const userPrompt = buildUserProfilePrompt(sampleProfile);
  const result = await careerAgent.invoke({
    messages: [new HumanMessage(userPrompt)],
  });

  return {
    trace: inspectAgentTrace(result),
    finalText: extractFinalAgentText(result),
  };
}
