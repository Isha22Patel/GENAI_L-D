import { config } from "../src/config/env.js";
import { checkExpenseAgent } from "../src/services/expenseAgent.js";

const samplePrompts = [
  "Where am I spending the most money and how much budget is left?",
  "Can I spend another INR 8,000?",
  "How much did I spend on rent?",
];

console.log(`Testing expense agent (Gemini model: ${config.geminiModel})\n`);

try {
  for (const prompt of samplePrompts) {
    console.log(`Prompt: ${prompt}`);
    const { trace, finalText } = await checkExpenseAgent(prompt);
    console.log(
      `Trace: [${trace.sequence.join(" -> ")}] | toolCalls=${trace.toolCallCount} | usedTool=${trace.usedTool}`
    );
    console.log(`Response: ${finalText}\n`);
  }
} catch (error) {
  console.error("Expense agent check failed:", error?.message ?? error);
  process.exitCode = 1;
}
