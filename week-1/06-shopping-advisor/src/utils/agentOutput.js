function extractTextFromContent(content, textGetter) {
  if (typeof textGetter === "string" && textGetter.trim()) {
    return textGetter.trim();
  }

  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    const parts = content
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }
        if (
          part &&
          typeof part === "object" &&
          part.type === "text" &&
          typeof part.text === "string"
        ) {
          return part.text;
        }
        return "";
      })
      .filter((text) => text.trim().length > 0);

    return parts.join("\n").trim();
  }

  return "";
}

function getMessageType(message) {
  if (!message || typeof message !== "object") {
    return "";
  }
  if (typeof message.getType === "function") {
    return message.getType();
  }
  if (typeof message._getType === "function") {
    return message._getType();
  }
  if (typeof message.type === "string") {
    return message.type;
  }
  const ctorName = message.constructor?.name ?? "";
  if (ctorName === "AIMessage" || ctorName === "AIMessageChunk") {
    return "ai";
  }
  if (ctorName === "ToolMessage") {
    return "tool";
  }
  if (ctorName === "HumanMessage") {
    return "human";
  }
  return "";
}

/**
 * Extracts ONLY the final AI answer text from an agent.invoke() result.
 */
export function extractFinalAgentText(result) {
  const messages = Array.isArray(result?.messages) ? result.messages : [];

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (getMessageType(message) !== "ai") {
      continue;
    }

    const text = extractTextFromContent(message.content, message.text);
    if (text) {
      return text;
    }
  }

  return "";
}

/**
 * Summarizes which tools ran (separating internal catalog tools vs Tavily search)
 * for terminal verification without exposing raw tool messages to clients.
 */
export function inspectAgentTrace(result) {
  const messages = Array.isArray(result?.messages) ? result.messages : [];
  const calledTools = [];

  const sequence = messages.map((msg) => {
    const type = getMessageType(msg) || "unknown";
    const calls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];
    for (const call of calls) {
      if (call?.name) {
        calledTools.push(call.name);
      }
    }
    return calls.length > 0 ? `${type}(tool_calls:${calls.map((c) => c.name).join(",")})` : type;
  });

  const usedTavily = calledTools.some((name) =>
    name.toLowerCase().includes("tavily")
  );
  const usedInternalTools = calledTools.some(
    (name) => !name.toLowerCase().includes("tavily")
  );

  return {
    sequence,
    calledTools,
    usedTavily,
    usedInternalTools,
  };
}
