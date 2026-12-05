import express from "express";
import { validateShoppingRequest } from "./validation/shoppingValidation.js";

/**
 * Creates the Express application.
 * Accepts askAdvisor so tests can verify HTTP behavior without calling paid APIs.
 */
export function createApp({ askAdvisor }) {
  if (typeof askAdvisor !== "function") {
    throw new TypeError("createApp requires an askAdvisor function.");
  }

  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.post("/shopping/chat", async (req, res) => {
    const validation = validateShoppingRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: "Invalid request payload.",
        details: validation.errors,
      });
    }

    try {
      const answer = await askAdvisor(validation.data.prompt);
      const responseText = typeof answer === "string" ? answer.trim() : "";

      if (!responseText) {
        console.error("Agent error: received empty final response text.");
        return res.status(502).json({
          error: "Unable to process your shopping request right now. Please try again later.",
        });
      }

      return res.status(200).json({ response: responseText });
    } catch (error) {
      // Log only a safe error message; never leak credentials or raw SDK internals to clients.
      console.error("Agent error:", error?.message ?? "Unknown upstream error");
      return res.status(502).json({
        error: "Unable to process your shopping request right now. Please try again later.",
      });
    }
  });

  // Handle malformed JSON bodies with HTTP 400 JSON instead of an HTML error page.
  app.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({
        error: "Invalid JSON payload.",
      });
    }
    return next(err);
  });

  return app;
}
