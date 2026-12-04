import { ChatGoogle } from "@langchain/google";
import { HumanMessage, createAgent } from "langchain";
import { assertGeminiConfig, config } from "../config/env.js";
import { buildExpenseSystemPrompt } from "../prompts/expensePrompt.js";
import { requestAuthStorage } from "./authContext.js";
import { expenseTools } from "../tools/expenseTools.js";
import {
  extractFinalAgentText,
  inspectAgentTrace,
} from "../utils/agentOutput.js";

// Fail fast if Gemini credentials are missing, without logging secrets.
assertGeminiConfig();

// Reuse one ChatGoogle model and one agent instance across all requests.
const model = new ChatGoogle({
  model: config.geminiModel,
  apiKey: config.geminiApiKey,
  temperature: 0.2,
});

const expenseAgent = createAgent({
  model,
  tools: expenseTools,
  systemPrompt: buildExpenseSystemPrompt(),
});

/**
 * Runs the expense assistant agent within a request-scoped authorization context.
 * Only explicit allowExpenseUpdates === true from the HTTP payload allows add_expense writes.
 */
export async function askExpenseAssistant({
  prompt,
  allowExpenseUpdates = false,
}) {
  const result = await requestAuthStorage.run(
    { allowExpenseUpdates: allowExpenseUpdates === true },
    () =>
      expenseAgent.invoke({
        messages: [new HumanMessage(prompt)],
      })
  );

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
 * Helper used by scripts/check-agent.js to inspect multi-tool traces.
 */
export async function checkExpenseAgent(prompt, allowExpenseUpdates = false) {
  const result = await requestAuthStorage.run(
    { allowExpenseUpdates: allowExpenseUpdates === true },
    () =>
      expenseAgent.invoke({
        messages: [new HumanMessage(prompt)],
      })
  );

  return {
    trace: inspectAgentTrace(result),
    finalText: extractFinalAgentText(result),
  };
}
