import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { universityInformation } from "../src/data/universityData.js";
import { buildHelpdeskSystemPrompt } from "../src/prompts/helpdeskPrompt.js";
import {
  getAvailableTopics,
  lookupUniversityInformation,
} from "../src/services/universityLookup.js";
import { universityInfoTool } from "../src/tools/universityInfoTool.js";
import {
  extractFinalAgentText,
  inspectAgentTrace,
} from "../src/utils/agentOutput.js";
import { validateHelpdeskRequest } from "../src/validation/helpdeskValidation.js";

let activeServer = null;

async function startTestServer(askHelpdesk) {
  const app = createApp({ askHelpdesk });
  activeServer = await new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
  const { port } = activeServer.address();
  return `http://127.0.0.1:${port}`;
}

afterEach(async () => {
  if (activeServer) {
    await new Promise((resolve, reject) => {
      activeServer.close((err) => (err ? reject(err) : resolve()));
    });
    activeServer = null;
  }
});

describe("lookupUniversityInformation", () => {
  it("matches existing topics with case and whitespace normalization", () => {
    const result = lookupUniversityInformation("  Attendance  ");
    assert.deepEqual(result, {
      found: true,
      topic: "attendance",
      information: "Students must maintain a minimum attendance of 75%.",
    });

    for (const entry of universityInformation) {
      const found = lookupUniversityInformation(entry.topic.toUpperCase());
      assert.equal(found.found, true);
      assert.equal(found.information, entry.information);
    }
  });

  it("returns structured not-found result for unknown or blank topics", () => {
    const unknown = lookupUniversityInformation("hostel wifi");
    assert.equal(unknown.found, false);
    assert.ok(Array.isArray(unknown.availableTopics));
    assert.deepEqual(unknown.availableTopics, getAvailableTopics());

    const blank = lookupUniversityInformation("   ");
    assert.equal(blank.found, false);
  });
});

describe("universityInfoTool", () => {
  it("has the required name, description, and schema", () => {
    assert.equal(universityInfoTool.name, "get_university_information");
    assert.ok(universityInfoTool.description.length > 0);
  });

  it("returns JSON policy string for valid topic and not-found JSON for unknown topic", async () => {
    const rawFound = await universityInfoTool.invoke({ topic: "fees" });
    const parsedFound = JSON.parse(rawFound);
    assert.equal(parsedFound.found, true);
    assert.equal(
      parsedFound.information,
      "The semester fee payment deadline is December 5."
    );

    const rawMissing = await universityInfoTool.invoke({ topic: "parking" });
    const parsedMissing = JSON.parse(rawMissing);
    assert.equal(parsedMissing.found, false);
  });

  it("rejects invalid argument types via Zod schema validation", async () => {
    await assert.rejects(() => universityInfoTool.invoke({ topic: 123 }));
    await assert.rejects(() => universityInfoTool.invoke({ topic: "   " }));
  });
});

describe("buildHelpdeskSystemPrompt", () => {
  it("lists canonical topic names without pasting policy facts into the prompt", () => {
    const prompt = buildHelpdeskSystemPrompt();

    for (const topic of getAvailableTopics()) {
      assert.ok(prompt.includes(topic), `Missing topic name: ${topic}`);
    }

    // Policy facts must come from the tool, not be hardcoded in the system prompt.
    assert.ok(!prompt.includes("75%"));
    assert.ok(!prompt.includes("December 15"));
    assert.ok(!prompt.includes("December 5"));
    assert.ok(!prompt.includes("8 AM to 10 PM"));
    assert.ok(!prompt.includes("10% per day"));
    assert.ok(!prompt.includes("CGPA above 9"));
  });
});

describe("validateHelpdeskRequest", () => {
  it("accepts non-empty prompt and trims whitespace", () => {
    const result = validateHelpdeskRequest({
      prompt: "  When must I pay fees?  ",
    });
    assert.equal(result.valid, true);
    assert.deepEqual(result.data, { prompt: "When must I pay fees?" });
  });

  it("rejects missing, blank, non-string prompts and non-object bodies", () => {
    const invalid = [null, [], {}, { prompt: "" }, { prompt: "   " }, { prompt: 42 }];
    for (const body of invalid) {
      assert.equal(validateHelpdeskRequest(body).valid, false);
    }
  });
});

describe("agentOutput", () => {
  it("extracts only final AI text and counts multiple tool calls", () => {
    const result = {
      messages: [
        { type: "human", content: "When are exams and fees due?" },
        {
          type: "ai",
          content: "",
          tool_calls: [
            { name: "get_university_information", args: { topic: "examination" } },
            { name: "get_university_information", args: { topic: "fees" } },
          ],
        },
        { type: "tool", content: '{"found":true,"topic":"examination"}' },
        { type: "tool", content: '{"found":true,"topic":"fees"}' },
        {
          type: "ai",
          content:
            "End-term examinations begin on December 15, and the fee payment deadline is December 5.",
        },
      ],
    };

    const text = extractFinalAgentText(result);
    assert.equal(
      text,
      "End-term examinations begin on December 15, and the fee payment deadline is December 5."
    );
    assert.ok(!text.includes("found"));

    const trace = inspectAgentTrace(result);
    assert.equal(trace.usedTool, true);
    assert.equal(trace.toolCallCount, 2);
  });
});

describe("POST /helpdesk/chat", () => {
  it("returns HTTP 200 with only the response field for valid prompts", async () => {
    let capturedPrompt = null;
    const baseUrl = await startTestServer(async (prompt) => {
      capturedPrompt = prompt;
      return "  The semester fee payment deadline is December 5.  ";
    });

    const res = await fetch(`${baseUrl}/helpdesk/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "  When must I pay fees?  " }),
    });

    const json = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(json), ["response"]);
    assert.equal(json.response, "The semester fee payment deadline is December 5.");
    assert.equal(capturedPrompt, "When must I pay fees?");
  });

  it("returns HTTP 400 without calling the agent for blank or malformed requests", async () => {
    let called = false;
    const baseUrl = await startTestServer(async () => {
      called = true;
      return "Should not happen";
    });

    const emptyRes = await fetch(`${baseUrl}/helpdesk/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "   " }),
    });
    assert.equal(emptyRes.status, 400);

    const badJsonRes = await fetch(`${baseUrl}/helpdesk/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(badJsonRes.status, 400);
    assert.equal((await badJsonRes.json()).error, "Invalid JSON payload.");
    assert.equal(called, false);
  });

  it("returns generic HTTP 502 on agent error or empty answer", async () => {
    const errUrl = await startTestServer(async () => {
      throw new Error("Sensitive upstream error details");
    });

    const errRes = await fetch(`${errUrl}/helpdesk/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Is 70% attendance enough?" }),
    });
    const errJson = await errRes.json();
    assert.equal(errRes.status, 502);
    assert.ok(!JSON.stringify(errJson).includes("Sensitive"));

    await new Promise((resolve) => activeServer.close(resolve));
    activeServer = null;

    const emptyUrl = await startTestServer(async () => "   ");
    const emptyRes = await fetch(`${emptyUrl}/helpdesk/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "Is 70% attendance enough?" }),
    });
    assert.equal(emptyRes.status, 502);
  });

  it("exposes GET /health", async () => {
    const baseUrl = await startTestServer(async () => "ok");
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "ok" });
  });
});
