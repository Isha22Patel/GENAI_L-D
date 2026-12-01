import { config } from "./config/env.js";
import { createApp } from "./app.js";
import { evaluateInterviewAnswer } from "./services/geminiClient.js";

const app = createApp({ evaluateAnswer: evaluateInterviewAnswer });

app.listen(config.port, () => {
  console.log(
    `AI Interview Feedback System listening on http://localhost:${config.port}`
  );
  console.log(`Configured Gemini model: ${config.geminiModel}`);
});
