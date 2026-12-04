import { config } from "./config/env.js";
import { createApp } from "./app.js";
import { askUniversityHelpdesk } from "./services/helpdeskAgent.js";

const app = createApp({ askHelpdesk: askUniversityHelpdesk });

app.listen(config.port, (error) => {
  if (error) {
    if (error.code === "EADDRINUSE") {
      console.error(
        `Port ${config.port} is already in use. Stop the other server or set a different PORT in .env.`
      );
    } else {
      console.error("Failed to start server:", error.message);
    }
    process.exit(1);
  }

  console.log(
    `AI University Helpdesk Agent listening on http://localhost:${config.port}`
  );
  console.log(`Configured Gemini model: ${config.geminiModel}`);
});
