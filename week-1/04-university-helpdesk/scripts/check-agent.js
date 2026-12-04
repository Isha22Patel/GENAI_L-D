import { config } from "../src/config/env.js";
import { checkHelpdeskAgent } from "../src/services/helpdeskAgent.js";

const testPrompts = [
  "Can I enter the library at 9 PM?",
  "When are exams and fees due?",
  "What is the hostel Wi-Fi password?",
];

console.log(`Testing helpdesk agent (Gemini model: ${config.geminiModel})\n`);

try {
  for (const prompt of testPrompts) {
    console.log(`Prompt: ${prompt}`);
    const { trace, finalText } = await checkHelpdeskAgent(prompt);
    console.log(
      `Trace: [${trace.sequence.join(" -> ")}] | toolCalls=${trace.toolCallCount} | usedTool=${trace.usedTool}`
    );
    console.log(`Response: ${finalText}\n`);
  }
} catch (error) {
  console.error("Helpdesk agent check failed:", error?.message ?? error);
  process.exitCode = 1;
}
