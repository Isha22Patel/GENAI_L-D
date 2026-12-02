# Assignment 03 — AI Career Research Assistant

Search-enabled backend that researches current job requirements with **Tavily Search**, compares them against a student's profile, and returns a grounded learning roadmap using **Express**, **LangChain `createAgent()`**, and **`ChatGoogle` (`@langchain/google`)**.

## Project structure

```text
week-1/03-career-research/
├── .env.example                 # Environment variable template (Gemini + Tavily)
├── .gitignore                   # Keeps .env and node_modules out of Git
├── package.json                 # ES modules configuration & scripts
├── scripts/
│   └── check-agent.js           # Standalone agent run showing trace & search usage
├── src/
│   ├── app.js                   # Express app and POST /career/analyze route
│   ├── server.js                # HTTP server bootstrap (handles EADDRINUSE)
│   ├── config/
│   │   └── env.js               # Loads dotenv & validates Gemini + Tavily keys
│   ├── prompts/
│   │   └── careerPrompt.js      # Grounded agent instructions & student profile prompt
│   ├── services/
│   │   └── careerAgent.js       # Reusable ChatGoogle, TavilySearch & createAgent()
│   ├── utils/
│   │   └── agentOutput.js       # Extracts final AI message & inspects tool trace
│   └── validation/
│       └── careerValidation.js  # Validates profile & optional weeksAvailable bonus
└── test/
    └── app.test.js              # Automated unit & HTTP contract tests
```

## Setup

1. Move into this folder and install dependencies:
   ```bash
   cd week-1/03-career-research
   npm install
   ```
2. Copy `.env.example` to `.env` and add both API keys:
   ```env
   GEMINI_API_KEY=your_real_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   TAVILY_API_KEY=your_real_tavily_api_key
   PORT=3000
   ```
3. Run the standalone check to verify Gemini + Tavily tool calling and inspect the trace:
   ```bash
   npm run check:agent
   ```
4. Start the server:
   ```bash
   npm start
   ```
   (Use a different `PORT`, e.g., `3002`, if Assignment 01 or 02 is still running on `3000`.)

## API contract

### `POST /career/analyze`

Request body (`weeksAvailable` is optional — bonus integer `1–52`, defaults to `4`; `currentSkills` may be `[]` for beginners):
```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India",
  "weeksAvailable": 4
}
```

Success (`200 OK`): returns a single `response` string containing only the final agent output with:
1. Current Market Requirements (Observed from Search)
2. Existing Strengths
3. Skill Gaps and Priorities
4. Learning Roadmap (adapted to `weeksAvailable`, default 4 weeks)
5. Project Recommendations
6. Source URLs (only URLs actually retrieved through search)

Validation error (`400 Bad Request`):
```json
{
  "error": "Invalid request payload.",
  "details": ["targetRole must be a non-empty string."]
}
```

Upstream failure / empty response (`502 Bad Gateway`):
```json
{
  "error": "Unable to complete career research right now. Please try again later."
}
```

## Automated tests

Run the unit and HTTP integration tests (no Gemini/Tavily keys required):
```bash
npm test
```

## Manual acceptance test scenarios

| Scenario | Change to request payload | Expected behavior |
| --- | --- | --- |
| Frontend role | `targetRole: "Frontend Developer"`, `currentSkills: ["HTML", "CSS", "React"]` | Frontend-specific roadmap |
| Backend role | `targetRole: "Backend Developer"`, `currentSkills: ["JavaScript", "Node.js", "Express", "MongoDB"]` | Backend-specific roadmap |
| AI Engineer beginner | `targetRole: "AI Engineer"`, `currentSkills: []` | Beginner-friendly plan |
| Different location | `location: "Germany"` or `"Canada"` | Location-relevant search & links |
| Search failure | Temporarily set an invalid `TAVILY_API_KEY` | Discloses search failure (no invented evidence) or returns HTTP `502` |
| Missing target role | Omit `targetRole` | HTTP `400` without invoking the agent |

Example `curl` command (single line for Git Bash):
```bash
curl -sS -w "\n\nHTTP Status: %{http_code}\n" -X POST http://localhost:3000/career/analyze -H "Content-Type: application/json" -d '{"targetRole":"Backend Developer","currentSkills":["JavaScript","Node.js","Express","MongoDB"],"experienceLevel":"Fresher","location":"India"}'
```
