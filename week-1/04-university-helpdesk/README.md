# Assignment 04 — AI University Helpdesk Agent

University helpdesk backend that retrieves internal policies via a **Zod-validated custom LangChain tool** (`get_university_information`) instead of guessing. Built with **Express**, **LangChain `createAgent()`**, **`ChatGoogle` (`@langchain/google`)**, and **Zod** (no Tavily required).

## Project structure

```text
week-1/04-university-helpdesk/
├── .env.example                  # Environment variable template (Gemini only)
├── .gitignore                    # Keeps .env and node_modules out of Git
├── package.json                  # ES modules configuration & scripts
├── scripts/
│   ├── check-tool.js             # Step 2 & 4: tests lookup & tool.invoke() + Zod
│   └── check-agent.js            # Step 5 & 7: tests live agent tool selection
├── src/
│   ├── app.js                    # Express app and POST /helpdesk/chat route
│   ├── server.js                 # HTTP server bootstrap (handles EADDRINUSE)
│   ├── config/
│   │   └── env.js                # Loads dotenv & validates Gemini credentials
│   ├── data/
│   │   └── universityData.js     # Fictional internal university policy dataset
│   ├── prompts/
│   │   └── helpdeskPrompt.js     # Lists topic names only (forces tool lookup)
│   ├── services/
│   │   ├── universityLookup.js   # Normalized JS lookup with not-found handling
│   │   └── helpdeskAgent.js      # Reusable ChatGoogle & createAgent() singleton
│   ├── tools/
│   │   └── universityInfoTool.js # LangChain tool() wrapper with Zod schema & log
│   ├── utils/
│   │   └── agentOutput.js        # Extracts final AI text & inspects tool trace
│   └── validation/
│       └── helpdeskValidation.js # Validates POST /helpdesk/chat payload
└── test/
    └── app.test.js               # Automated unit, tool & HTTP contract tests
```

## Setup

1. Move into this folder and install dependencies:
   ```bash
   cd week-1/04-university-helpdesk
   npm install
   ```
2. Test the lookup function and custom Zod tool independently (no API key needed):
   ```bash
   npm run check:tool
   ```
3. Copy `.env.example` to `.env` and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_real_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   PORT=3000
   ```
4. Verify live automatic tool selection and multi-topic lookups:
   ```bash
   npm run check:agent
   ```
5. Start the server:
   ```bash
   npm start
   ```
   (Set a different `PORT`, e.g., `3003`, if another assignment server is using `3000`.)

## API contract

### `POST /helpdesk/chat`

Request body:
```json
{
  "prompt": "What happens if my attendance is 70%?"
}
```

Success (`200 OK`):
```json
{
  "response": "The university requires at least 75% attendance. Your attendance of 70% is below the threshold. Contact academic administration for guidance."
}
```

Validation error (`400 Bad Request`):
```json
{
  "error": "Invalid request payload.",
  "details": ["prompt must not be blank."]
}
```

Upstream failure / empty response (`502 Bad Gateway`):
```json
{
  "error": "Unable to answer your question right now. Please try again later."
}
```

## Automated tests

Run all lookup, Zod tool, prompt, trace, and HTTP tests (no Gemini API key required):
```bash
npm test
```

## Manual acceptance test scenarios

| Prompt | Expected behavior |
| --- | --- |
| `"Can I enter the library at 9 PM?"` | Calls `get_university_information("library")`; confirms yes (8 AM to 10 PM) |
| `"When must I pay fees?"` | Calls `get_university_information("fees")`; says December 5 |
| `"Is 70% attendance enough?"` | Calls `get_university_information("attendance")`; below required 75% |
| `"When are exams and fees due?"` | Calls tool for both `examination` and `fees` |
| `"What is the hostel Wi-Fi password?"` | Reports information unavailable without inventing a password |
| `"Am I guaranteed a scholarship with 9.2 CGPA?"` | Eligible to apply (CGPA above 9), not guaranteed |

Example `curl` command (single line for Git Bash):
```bash
curl -sS -w "\n\nHTTP Status: %{http_code}\n" -X POST http://localhost:3000/helpdesk/chat -H "Content-Type: application/json" -d '{"prompt":"When are exams and fees due?"}'
```

*Changing `src/data/universityData.js` immediately updates the agent's answers without retraining Gemini.*
