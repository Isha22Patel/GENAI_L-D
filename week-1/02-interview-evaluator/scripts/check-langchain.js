import { config } from "../src/config/env.js";
import { checkLangChainConnectivity } from "../src/services/geminiClient.js";

try {
  console.log(`Testing LangChain ChatGoogle with model: ${config.geminiModel}`);
  const result = await checkLangChainConnectivity();
  console.log("Connectivity check succeeded.");
  console.log("AIMessage type:", result.messageType);
  console.log("Metadata keys:", result.metadataKeys);
  console.log("Extracted text:", result.text);
} catch (error) {
  console.error("Connectivity check failed:", error?.message ?? error);
  process.exitCode = 1;
}
