/**
 * Extracts plain textual output from a LangChain AIMessage response.
 * An AIMessage is an object with content and metadata, not a raw string.
 */
export function extractMessageText(message) {
  if (!message || typeof message !== "object") {
    return "";
  }

  if (typeof message.text === "string" && message.text.trim()) {
    return message.text.trim();
  }

  if (typeof message.content === "string") {
    return message.content.trim();
  }

  if (Array.isArray(message.content)) {
    const parts = message.content
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }
        if (part && typeof part === "object" && part.type === "text" && typeof part.text === "string") {
          return part.text;
        }
        return "";
      })
      .filter((text) => text.trim().length > 0);

    return parts.join("\n").trim();
  }

  return "";
}
