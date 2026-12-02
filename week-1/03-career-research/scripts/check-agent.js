import { config } from "../src/config/env.js";
import { checkCareerAgent } from "../src/services/careerAgent.js";

try {
  console.log(
    `Testing career agent (Gemini model: ${config.geminiModel} + Tavily Search)`
  );
  const { trace, finalText } = await checkCareerAgent();
  console.log("Message sequence:", trace.sequence.join(" -> "));
  console.log("Search tool used:", trace.usedSearch);
  console.log("\nFinal response:\n", finalText);
} catch (error) {
  console.error("Agent connectivity check failed:", error?.message ?? error);
  process.exitCode = 1;
}
