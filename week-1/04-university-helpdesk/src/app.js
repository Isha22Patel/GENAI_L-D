import express from "express";
import { validateHelpdeskRequest } from "./validation/helpdeskValidation.js";

/**
 * Creates the Express application.
 * Accepts askHelpdesk so tests can verify HTTP behavior without calling Gemini.
 */
export function createApp({ askHelpdesk }) {
  if (typeof askHelpdesk !== "function") {
    throw new TypeError("createApp requires an askHelpdesk function.");
  }

  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.post("/helpdesk/chat", async (req, res) => {
    const validation = validateHelpdeskRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: "Invalid request payload.",
        details: validation.errors,
      });
    }

    try {
      const answer = await askHelpdesk(validation.data.prompt);
      const responseText = typeof answer === "string" ? answer.trim() : "";

      if (!responseText) {
        console.error("Agent error: received empty final response text.");
        return res.status(502).json({
          error: "Unable to answer your question right now. Please try again later.",
        });
      }

      return res.status(200).json({ response: responseText });
    } catch (error) {
      // Log only a safe error message; never leak credentials or raw SDK internals to clients.
      console.error("Agent error:", error?.message ?? "Unknown upstream error");
      return res.status(502).json({
        error: "Unable to answer your question right now. Please try again later.",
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
