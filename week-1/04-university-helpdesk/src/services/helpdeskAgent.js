import { ChatGoogle } from "@langchain/google";
import { HumanMessage, createAgent } from "langchain";
import { assertGeminiConfig, config } from "../config/env.js";
import { buildHelpdeskSystemPrompt } from "../prompts/helpdeskPrompt.js";
import { universityInfoTool } from "../tools/universityInfoTool.js";
import {
  extractFinalAgentText,
  inspectAgentTrace,
} from "../utils/agentOutput.js";

// Fail fast if Gemini credentials are missing, without logging secrets.
assertGeminiConfig();

// Reuse one ChatGoogle client and one agent instance across all requests.
const model = new ChatGoogle({
  model: config.geminiModel,
  apiKey: config.geminiApiKey,
  temperature: 0.2,
});

const helpdeskAgent = createAgent({
  model,
  tools: [universityInfoTool],
  systemPrompt: buildHelpdeskSystemPrompt(),
});

/**
 * Runs the university helpdesk agent and returns ONLY the final answer text.
 */
export async function askUniversityHelpdesk(prompt) {
  const result = await helpdeskAgent.invoke({
    messages: [new HumanMessage(prompt)],
  });

  const trace = inspectAgentTrace(result);
  console.log(
    `Agent trace: [${trace.sequence.join(" -> ")}] | toolCalls=${trace.toolCallCount} | usedTool=${trace.usedTool}`
  );

  const finalText = extractFinalAgentText(result);
  if (!finalText) {
    throw new Error("Agent returned an empty final response.");
  }

  return finalText;
}

/**
 * Helper used by scripts/check-agent.js to inspect traces across sample prompts.
 */
export async function checkHelpdeskAgent(prompt) {
  const result = await helpdeskAgent.invoke({
    messages: [new HumanMessage(prompt)],
  });

  return {
    trace: inspectAgentTrace(result),
    finalText: extractFinalAgentText(result),
  };
}
