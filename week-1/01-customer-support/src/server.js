import { config } from "./config/env.js";
import { createApp } from "./app.js";
import { generateSupportReply } from "./services/geminiClient.js";

const app = createApp({ generateReply: generateSupportReply });

app.listen(config.port, () => {
  console.log(
    `AI Customer Support Assistant listening on http://localhost:${config.port}`
  );
  console.log(`Configured Gemini model: ${config.geminiModel}`);
});
