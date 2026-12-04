# Assignment 05 — AI Smart Expense Assistant

Budgeting assistant that answers natural-language spending questions using **deterministic JavaScript calculations** wrapped in **Zod-validated LangChain tools**, orchestrated by **Express**, **LangChain `createAgent()`**, and **`ChatGoogle` (`@langchain/google`)**.

## Project structure

```text
week-1/05-expense-assistant/
├── .env.example                    # Environment variable template (Gemini only)
├── .gitignore                      # Keeps .env and node_modules out of Git
├── package.json                    # ES modules configuration & scripts
├── scripts/
│   ├── check-calculations.js       # Step 3: verifies reference totals & edge cases
│   └── check-agent.js              # Step 7: tests live multi-tool orchestration
├── src/
│   ├── app.js                      # Express app and POST /expenses/chat route
│   ├── server.js                   # HTTP server bootstrap (handles EADDRINUSE)
│   ├── config/
│   │   └── env.js                  # Loads dotenv & validates Gemini credentials
│   ├── data/
│   │   └── expenseData.js          # Frozen starter expenses & INR 20,000 budget
│   ├── prompts/
│   │   └── expensePrompt.js        # Grounding rules (no LLM arithmetic)
│   ├── services/
│   │   ├── authContext.js          # AsyncLocalStorage request authorization flag
│   │   ├── expenseService.js       # Deterministic JS calculations & bonus addExpense
│   │   └── expenseAgent.js         # Reusable ChatGoogle & createAgent() singleton
│   ├── tools/
│   │   └── expenseTools.js         # 4 required tools + bonus add_expense with Zod
│   ├── utils/
│   │   └── agentOutput.js          # Extracts final AI text & inspects tool trace
│   └── validation/
│       └── expenseValidation.js    # Validates prompt & optional allowExpenseUpdates
└── test/
    └── app.test.js                 # Automated calculation, tool & HTTP tests
```

## Reference values (INR)

| Category | Amount (INR) |
| --- | ---: |
| Food | 2,200 |
| Travel | 1,800 |
| Shopping | 5,500 |
| Entertainment | 2,200 |
| Utilities | 1,800 |
| **Total** | **13,500** |
| **Remaining budget** | **6,500** |

## Setup

1. Move into this folder and install dependencies:
   ```bash
   cd week-1/05-expense-assistant
   npm install
   ```
2. Verify all deterministic calculations directly (no API key needed):
   ```bash
   npm run check:calc
   ```
3. Copy `.env.example` to `.env` and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_real_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   PORT=3000
   ```
4. Test live multi-tool orchestration:
   ```bash
   npm run check:agent
   ```
5. Start the server:
   ```bash
   npm start
   ```
   (Set a different `PORT`, e.g., `3004`, if another assignment server is using `3000`.)

## API contract

### `POST /expenses/chat`

Request body (`allowExpenseUpdates` is an optional bonus boolean, defaulting to `false`):
```json
{
  "prompt": "Where am I spending the most money and how much budget is left?"
}
```

Success (`200 OK`):
```json
{
  "response": "Shopping is your highest spending category at INR 5,500. You have spent INR 13,500 of your INR 20,000 budget, leaving INR 6,500. Consider reducing discretionary shopping."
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
  "error": "Unable to analyze your expenses right now. Please try again later."
}
```

### Bonus: `add_expense` authorization

To add an expense to in-memory data (which resets when the server restarts), the caller must explicitly authorize the write in the HTTP payload:
```json
{
  "prompt": "Add an expense of INR 250 for coffee",
  "allowExpenseUpdates": true
}
```
Authorization is enforced in server-side application logic (`AsyncLocalStorage` + `authCheck()`), not solely in prompt instructions.

## Automated tests

```bash
npm test
```

## Manual acceptance test scenarios

| Prompt | Expected result |
| --- | --- |
| `"How much have I spent?"` | INR 13,500 |
| `"How much did I spend on food?"` | INR 2,200 |
| `"Which category is highest?"` | Shopping (INR 5,500) |
| `"How much budget remains?"` | INR 6,500 |
| `"Can I spend another INR 8,000?"` | Exceeds budget by INR 1,500 |
| `"How can I reduce expenses?"` | Suggestions grounded in breakdown |
| `"How much did I spend on rent?"` | No recorded category |

Example `curl` command (single line for Git Bash):
```bash
curl -sS -w "\n\nHTTP Status: %{http_code}\n" -X POST http://localhost:3000/expenses/chat -H "Content-Type: application/json" -d '{"prompt":"Where am I spending the most money and how much budget is left?"}'
```
