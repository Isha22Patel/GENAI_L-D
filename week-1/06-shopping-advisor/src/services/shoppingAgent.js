import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { HumanMessage, createAgent } from "langchain";
import { assertAdvisorConfig, config } from "../config/env.js";
import { buildShoppingSystemPrompt } from "../prompts/shoppingPrompt.js";
import { shoppingTools } from "../tools/shoppingTools.js";
import {
  extractFinalAgentText,
  inspectAgentTrace,
} from "../utils/agentOutput.js";

// Fail fast if Gemini or Tavily credentials are missing, without logging secrets.
assertAdvisorConfig();

// Reuse one model, one Tavily tool, the custom store tools, and one agent outside the route.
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

const shoppingAgent = createAgent({
  model,
  tools: [...shoppingTools, tavilySearchTool],
  systemPrompt: buildShoppingSystemPrompt(),
});

/**
 * Runs the shopping advisor agent and returns ONLY the final answer text.
 */
export async function askShoppingAdvisor(prompt) {
  const result = await shoppingAgent.invoke({
    messages: [new HumanMessage(prompt)],
  });

  const trace = inspectAgentTrace(result);
  console.log(
    `Agent trace: [${trace.sequence.join(" -> ")}] | internalTools=${trace.usedInternalTools} | tavily=${trace.usedTavily}`
  );

  const finalText = extractFinalAgentText(result);
  if (!finalText) {
    throw new Error("Agent returned an empty final response.");
  }

  return finalText;
}

/**
 * Helper used by scripts/check-agent.js to inspect tool selection traces.
 */
export async function checkShoppingAgent(prompt) {
  const result = await shoppingAgent.invoke({
    messages: [new HumanMessage(prompt)],
  });

  return {
    trace: inspectAgentTrace(result),
    finalText: extractFinalAgentText(result),
  };
}
