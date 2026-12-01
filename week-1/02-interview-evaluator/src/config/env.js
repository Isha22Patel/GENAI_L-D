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
  port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT,
});

export function assertGeminiConfig() {
  if (!config.geminiApiKey) {
    throw new Error(
      "Missing GEMINI_API_KEY (or GOOGLE_API_KEY) environment variable. Add it to your .env file before starting the server."
    );
  }

  if (!config.geminiModel) {
    throw new Error(
      "Missing GEMINI_MODEL environment variable. Add a valid Gemini model name to your .env file."
    );
  }
}
