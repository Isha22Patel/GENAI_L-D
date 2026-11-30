import { GoogleGenAI } from "@google/genai";
import { assertGeminiConfig, config } from "../config/env.js";
import { buildSupportPrompt } from "../prompts/supportPrompt.js";

// Fail fast if required credentials are missing, without logging the API key.
assertGeminiConfig();

// Reuse a single GoogleGenAI client instance across all requests.
const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });

/**
 * Generates a policy-grounded customer support reply using Gemini.
 */
export async function generateSupportReply({ customerName, complaint, tone }) {
  const { systemInstruction, userPrompt } = buildSupportPrompt({
    customerName,
    complaint,
    tone,
  });

  const result = await ai.models.generateContent({
    model: config.geminiModel,
    contents: userPrompt,
    config: {
      systemInstruction,
      temperature: 0.3,
    },
  });

  const text = typeof result?.text === "string" ? result.text.trim() : "";
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}

/**
 * Minimal harmless prompt helper used by the standalone connectivity check.
 */
export async function checkGeminiConnectivity() {
  const result = await ai.models.generateContent({
    model: config.geminiModel,
    contents: "Reply with the single word: READY",
  });

  const text = typeof result?.text === "string" ? result.text.trim() : "";
  if (!text) {
    throw new Error("Gemini returned an empty connectivity check response.");
  }

  return text;
}
