import dotenv from "dotenv";

dotenv.config();

const DEFAULT_MODEL = "gemini-2.5-flash";
const DEFAULT_PORT = 3000;

const parsedPort = Number.parseInt(process.env.PORT ?? "", 10);

export const config = Object.freeze({
  geminiApiKey:
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    "",
  geminiModel: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
  tavilyApiKey: process.env.TAVILY_API_KEY?.trim() || "",
  port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT,
});

export function assertAdvisorConfig() {
  const missing = [];

  if (!config.geminiApiKey) {
    missing.push("GEMINI_API_KEY (or GOOGLE_API_KEY)");
  }

  if (!config.tavilyApiKey) {
    missing.push("TAVILY_API_KEY");
  }

  if (!config.geminiModel) {
    missing.push("GEMINI_MODEL");
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. Add them to your .env file before starting the server.`
    );
  }
}
