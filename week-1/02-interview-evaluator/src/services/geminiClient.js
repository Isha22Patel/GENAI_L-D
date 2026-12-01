import { ChatGoogle } from "@langchain/google";
import { assertGeminiConfig, config } from "../config/env.js";
import { buildEvaluationMessages } from "../prompts/evaluationPrompt.js";
import { extractMessageText } from "../utils/messageText.js";

// Fail fast if required credentials are missing, without logging the API key.
assertGeminiConfig();

// Reuse a single ChatGoogle client across all requests instead of recreating it per request.
const llm = new ChatGoogle({
  model: config.geminiModel,
  apiKey: config.geminiApiKey,
  temperature: 0.2,
});

/**
 * Evaluates a candidate's technical interview answer using LangChain llm.invoke().
 */
export async function evaluateInterviewAnswer({
  topic,
  difficulty,
  question,
  candidateAnswer,
  referenceAnswer,
}) {
  const messages = buildEvaluationMessages({
    topic,
    difficulty,
    question,
    candidateAnswer,
    referenceAnswer,
  });

  const aiMessage = await llm.invoke(messages);
  const text = extractMessageText(aiMessage);

  if (!text) {
    throw new Error("Model returned an empty evaluation response.");
  }

  return text;
}

/**
 * Minimal harmless invoke() check used to inspect an AIMessage and verify connectivity.
 */
export async function checkLangChainConnectivity() {
  const aiMessage = await llm.invoke("Reply with the single word: READY");
  const text = extractMessageText(aiMessage);

  if (!text) {
    throw new Error("Model returned an empty connectivity check response.");
  }

  return {
    text,
    messageType: aiMessage?.constructor?.name ?? typeof aiMessage,
    metadataKeys: Object.keys(aiMessage?.response_metadata ?? {}),
  };
}
