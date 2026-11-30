import express from "express";
import { validateSupportRequest } from "./validation/supportValidation.js";

/**
 * Creates the Express application.
 * Accepts generateReply so tests can verify HTTP behavior without calling a paid API.
 */
export function createApp({ generateReply }) {
  if (typeof generateReply !== "function") {
    throw new TypeError("createApp requires a generateReply function.");
  }

  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.post("/support/reply", async (req, res) => {
    const validation = validateSupportRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: "Invalid request payload.",
        details: validation.errors,
      });
    }

    try {
      const reply = await generateReply(validation.data);
      const responseText = typeof reply === "string" ? reply.trim() : "";

      if (!responseText) {
        console.error("Model error: received empty reply text.");
        return res.status(502).json({
          error: "Unable to generate a support reply right now. Please try again later.",
        });
      }

      return res.status(200).json({ response: responseText });
    } catch (error) {
      // Log only a safe error message; never leak credentials or raw SDK internals to clients.
      console.error("Model error:", error?.message ?? "Unknown upstream error");
      return res.status(502).json({
        error: "Unable to generate a support reply right now. Please try again later.",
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
