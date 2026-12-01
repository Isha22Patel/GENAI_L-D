import express from "express";
import { validateEvaluationRequest } from "./validation/interviewValidation.js";

/**
 * Creates the Express application.
 * Accepts evaluateAnswer so tests can verify HTTP behavior without calling Gemini.
 */
export function createApp({ evaluateAnswer }) {
  if (typeof evaluateAnswer !== "function") {
    throw new TypeError("createApp requires an evaluateAnswer function.");
  }

  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.post("/interview/evaluate", async (req, res) => {
    const validation = validateEvaluationRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: "Invalid request payload.",
        details: validation.errors,
      });
    }

    try {
      const feedback = await evaluateAnswer(validation.data);
      const responseText = typeof feedback === "string" ? feedback.trim() : "";

      if (!responseText) {
        console.error("Model error: received empty evaluation text.");
        return res.status(502).json({
          error: "Unable to evaluate the answer right now. Please try again later.",
        });
      }

      return res.status(200).json({ response: responseText });
    } catch (error) {
      // Log only a safe error message; never leak credentials or raw SDK internals to clients.
      console.error("Model error:", error?.message ?? "Unknown upstream error");
      return res.status(502).json({
        error: "Unable to evaluate the answer right now. Please try again later.",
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
