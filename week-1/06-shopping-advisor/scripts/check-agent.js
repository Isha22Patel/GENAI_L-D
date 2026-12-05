import { config } from "../src/config/env.js";
import { checkShoppingAgent } from "../src/services/shoppingAgent.js";

const testPrompts = [
  "What is the price of MacBook Air?",
  "Recommend an available 16GB laptop within INR 60,000.",
  "Compare ASUS Vivobook with online prices in India.",
  "Can I buy a laptop and both accessories within INR 60,000?",
  "What is an operating system?",
];

console.log(`Testing shopping advisor (Gemini model: ${config.geminiModel})\n`);

try {
  for (const prompt of testPrompts) {
    console.log(`Prompt: ${prompt}`);
    const { trace, finalText } = await checkShoppingAgent(prompt);
    console.log(
      `Trace: [${trace.sequence.join(" -> ")}] | internal=${trace.usedInternalTools} | tavily=${trace.usedTavily}`
    );
    console.log(`Response: ${finalText}\n`);
  }
} catch (error) {
  console.error("Shopping agent check failed:", error?.message ?? error);
  process.exitCode = 1;
}
