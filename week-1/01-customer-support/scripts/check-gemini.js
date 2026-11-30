import { config } from "../src/config/env.js";
import { checkGeminiConnectivity } from "../src/services/geminiClient.js";

try {
  console.log(`Testing Gemini connectivity with model: ${config.geminiModel}`);
  const reply = await checkGeminiConnectivity();
  console.log("Gemini connectivity check succeeded. Response:", reply);
} catch (error) {
  console.error("Gemini connectivity check failed:", error?.message ?? error);
  process.exitCode = 1;
}
