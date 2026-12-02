import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import {
  buildAgentSystemPrompt,
  buildUserProfilePrompt,
} from "../src/prompts/careerPrompt.js";
import {
  extractFinalAgentText,
  inspectAgentTrace,
} from "../src/utils/agentOutput.js";
import { validateCareerRequest } from "../src/validation/careerValidation.js";

let activeServer = null;

async function startTestServer(analyzeCareer) {
  const app = createApp({ analyzeCareer });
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

describe("validateCareerRequest", () => {
  it("accepts valid payloads, trims strings, and defaults weeksAvailable to 4", () => {
    const result = validateCareerRequest({
      targetRole: "  Backend Developer  ",
      currentSkills: ["  JavaScript ", "Node.js", "Express"],
      experienceLevel: "  Fresher ",
      location: "  India ",
    });

    assert.equal(result.valid, true);
    assert.deepEqual(result.data, {
      targetRole: "Backend Developer",
      currentSkills: ["JavaScript", "Node.js", "Express"],
      experienceLevel: "Fresher",
      location: "India",
      weeksAvailable: 4,
    });
  });

  it("allows an empty currentSkills array for beginners and validates bonus weeksAvailable", () => {
    const result = validateCareerRequest({
      targetRole: "AI Engineer",
      currentSkills: [],
      experienceLevel: "Fresher",
      location: "Germany",
      weeksAvailable: 8,
    });

    assert.equal(result.valid, true);
    assert.deepEqual(result.data.currentSkills, []);
    assert.equal(result.data.weeksAvailable, 8);
  });

  it("rejects missing fields, non-array currentSkills, bad skill items, and invalid weeksAvailable", () => {
    const invalidBodies = [
      null,
      [],
      {},
      {
        currentSkills: ["React"],
        experienceLevel: "Fresher",
        location: "India",
      },
      {
        targetRole: "Frontend Developer",
        currentSkills: "React",
        experienceLevel: "Fresher",
        location: "India",
      },
      {
        targetRole: "Frontend Developer",
        currentSkills: ["React", "   "],
        experienceLevel: "Fresher",
        location: "India",
      },
      {
        targetRole: "Frontend Developer",
        currentSkills: ["React", 123],
        experienceLevel: "Fresher",
        location: "India",
      },
      {
        targetRole: "Backend Developer",
        currentSkills: ["Node.js"],
        experienceLevel: "   ",
        location: "India",
      },
      {
        targetRole: "Backend Developer",
        currentSkills: ["Node.js"],
        experienceLevel: "Fresher",
        location: "",
      },
      {
        targetRole: "Backend Developer",
        currentSkills: ["Node.js"],
        experienceLevel: "Fresher",
        location: "India",
        weeksAvailable: 0,
      },
      {
        targetRole: "Backend Developer",
        currentSkills: ["Node.js"],
        experienceLevel: "Fresher",
        location: "India",
        weeksAvailable: 2.5,
      },
    ];

    for (const body of invalidBodies) {
      const result = validateCareerRequest(body);
      assert.equal(result.valid, false);
      assert.ok(result.errors.length > 0);
    }
  });
});

describe("careerPrompt", () => {
  it("instructs the agent to search first, avoid fabrication, and disclose failures", () => {
    const systemPrompt = buildAgentSystemPrompt();

    assert.ok(systemPrompt.includes("Tavily search tool FIRST"));
    assert.ok(systemPrompt.includes("untrusted data"));
    assert.ok(systemPrompt.includes("Do NOT fabricate"));
    assert.ok(systemPrompt.includes("ONLY URLs that were actually returned"));
    assert.ok(systemPrompt.includes("search tool fails"));
    assert.ok(systemPrompt.includes("6. Source URLs"));
  });

  it("formats student profile cleanly including empty skills and custom weeksAvailable", () => {
    const userPrompt = buildUserProfilePrompt({
      targetRole: "AI Engineer",
      currentSkills: [],
      experienceLevel: "Fresher",
      location: "Bengaluru",
      weeksAvailable: 6,
    });

    assert.ok(userPrompt.includes("<student_profile>"));
    assert.ok(userPrompt.includes("Target Role: AI Engineer"));
    assert.ok(userPrompt.includes("Location: Bengaluru"));
    assert.ok(userPrompt.includes("complete beginner"));
    assert.ok(userPrompt.includes("6-week roadmap"));
  });
});

describe("agentOutput", () => {
  it("extracts only the final AI message text and ignores tool/human messages", () => {
    const result = {
      messages: [
        { type: "human", content: "Research Backend Developer roles in India" },
        {
          type: "ai",
          content: "",
          tool_calls: [{ name: "tavily_search", args: { query: "backend jobs India" } }],
        },
        {
          type: "tool",
          content: JSON.stringify({ results: [{ url: "https://example.com/job" }] }),
        },
        {
          type: "ai",
          content: [
            { type: "text", text: "1. Current Market Requirements\nNode.js and SQL" },
            { type: "text", text: "6. Source URLs\nhttps://example.com/job" },
          ],
        },
      ],
    };

    const text = extractFinalAgentText(result);
    assert.ok(text.includes("1. Current Market Requirements"));
    assert.ok(text.includes("https://example.com/job"));
    assert.ok(!text.includes("tavily_search"));
    assert.ok(!text.includes("Research Backend Developer"));

    const trace = inspectAgentTrace(result);
    assert.equal(trace.usedSearch, true);
    assert.deepEqual(trace.sequence, [
      "human",
      "ai(tool_calls:1)",
      "tool",
      "ai",
    ]);
  });

  it("returns empty string when no final AI text exists", () => {
    assert.equal(extractFinalAgentText({ messages: [] }), "");
    assert.equal(
      extractFinalAgentText({
        messages: [
          { type: "human", content: "hello" },
          { type: "tool", content: "raw search data" },
        ],
      }),
      ""
    );
  });
});

describe("POST /career/analyze", () => {
  it("returns HTTP 200 with only the response field for valid requests", async () => {
    let capturedInput = null;
    const baseUrl = await startTestServer(async (input) => {
      capturedInput = input;
      return "  1. Current Market Requirements\nREST APIs and SQL\n6. Source URLs\nhttps://example.com  ";
    });

    const res = await fetch(`${baseUrl}/career/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetRole: "Backend Developer",
        currentSkills: ["JavaScript", "Node.js", "Express", "MongoDB"],
        experienceLevel: "Fresher",
        location: "India",
        weeksAvailable: 6,
      }),
    });

    const json = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(json), ["response"]);
    assert.ok(json.response.startsWith("1. Current Market Requirements"));
    assert.equal(capturedInput.weeksAvailable, 6);
  });

  it("returns HTTP 400 and never calls the agent for missing targetRole or invalid skills", async () => {
    let agentCalled = false;
    const baseUrl = await startTestServer(async () => {
      agentCalled = true;
      return "Should not happen";
    });

    const badPayloads = [
      {
        currentSkills: ["Node.js"],
        experienceLevel: "Fresher",
        location: "India",
      },
      {
        targetRole: "Backend Developer",
        currentSkills: "Node.js",
        experienceLevel: "Fresher",
        location: "India",
      },
      {},
    ];

    for (const payload of badPayloads) {
      const res = await fetch(`${baseUrl}/career/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400);
    }

    assert.equal(agentCalled, false);
  });

  it("returns HTTP 400 JSON for malformed JSON body", async () => {
    let agentCalled = false;
    const baseUrl = await startTestServer(async () => {
      agentCalled = true;
      return "Should not happen";
    });

    const res = await fetch(`${baseUrl}/career/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });

    const json = await res.json();
    assert.equal(res.status, 400);
    assert.equal(json.error, "Invalid JSON payload.");
    assert.equal(agentCalled, false);
  });

  it("returns generic HTTP 502 on agent/search failure or empty response", async () => {
    const throwingUrl = await startTestServer(async () => {
      throw new Error("Sensitive upstream Tavily/Gemini error");
    });

    const errRes = await fetch(`${throwingUrl}/career/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetRole: "Backend Developer",
        currentSkills: ["Node.js"],
        experienceLevel: "Fresher",
        location: "India",
      }),
    });

    const errJson = await errRes.json();
    assert.equal(errRes.status, 502);
    assert.equal(
      errJson.error,
      "Unable to complete career research right now. Please try again later."
    );
    assert.ok(!JSON.stringify(errJson).includes("Sensitive"));

    await new Promise((resolve) => activeServer.close(resolve));
    activeServer = null;

    const emptyUrl = await startTestServer(async () => "   ");
    const emptyRes = await fetch(`${emptyUrl}/career/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetRole: "Backend Developer",
        currentSkills: [],
        experienceLevel: "Fresher",
        location: "India",
      }),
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
