# Assignment 06 — AI Shopping Advisor and Market Comparison Agent

Multi-tool shopping assistant that combines **deterministic internal store catalogue tools** (Zod-validated) with **Tavily Search** for explicit external market comparisons. Built with **Express**, **LangChain `createAgent()`**, **`ChatGoogle` (`@langchain/google`)**, **`@langchain/tavily`**, and **Zod**.

## Project structure

```text
week-1/06-shopping-advisor/
├── .env.example                  # Environment variable template (Gemini + Tavily)
├── .gitignore                    # Keeps .env and node_modules out of Git
├── package.json                  # ES modules configuration & scripts
├── scripts/
│   ├── check-catalog.js          # Step 3 & 4: tests business rules & Zod tools
│   └── check-agent.js            # Step 8: tests internal, comparison & general queries
├── src/
│   ├── app.js                    # Express app and POST /shopping/chat route
│   ├── server.js                 # HTTP server bootstrap (handles EADDRINUSE)
│   ├── config/
│   │   └── env.js                # Loads dotenv & validates Gemini + Tavily keys
│   ├── data/
│   │   └── products.js           # Frozen fictional store catalogue (INR)
│   ├── prompts/
│   │   └── shoppingPrompt.js     # Tool routing, stock & comparison grounding rules
│   ├── services/
│   │   ├── catalogService.js     # Deterministic search, filter, stock & bundle math
│   │   └── shoppingAgent.js      # Reusable ChatGoogle, TavilySearch & createAgent()
│   ├── tools/
│   │   └── shoppingTools.js      # 3 required tools + bonus bundle calculator (Zod)
│   ├── utils/
│   │   └── agentOutput.js        # Extracts final AI text & internal/Tavily trace
│   └── validation/
│       └── shoppingValidation.js # Validates POST /shopping/chat payload
└── test/
    └── app.test.js               # Automated rules, tool, trace & HTTP tests
```

## Tool contracts

| Tool | Type | Input / Responsibility |
| --- | --- | --- |
| `search_product` | Custom | `productName: string` — retrieves product details from internal store catalogue |
| `filter_products` | Custom | `category: string`, `maxPrice?: number` (inclusive), `minRamGB?: number` — returns matching products with stock status |
| `check_stock` | Custom | `productName: string` — checks internal availability |
| `calculate_bundle_price` | Custom (Bonus) | `items: [{ productName, quantity }]`, `maxBudget?: number` — sums prices, checks stock sufficiency and budget fit |
| `tavily_search` | External | Researches external prices/specifications only when requested |

## Setup

1. Move into this folder and install dependencies:
   ```bash
   cd week-1/06-shopping-advisor
   npm install
   ```
2. Verify catalog rules and Zod tool validation directly (no API keys needed):
   ```bash
   npm run check:catalog
   ```
3. Copy `.env.example` to `.env` and add both API keys:
   ```env
   GEMINI_API_KEY=your_real_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   TAVILY_API_KEY=your_real_tavily_api_key
   PORT=3000
   ```
4. Test end-to-end tool selection (verifies internal-only queries don't trigger Tavily):
   ```bash
   npm run check:agent
   ```
5. Start the server:
   ```bash
   npm start
   ```
   (Set a different `PORT`, e.g., `3005`, if another assignment server is on `3000`.)

## API contract

### `POST /shopping/chat`

Request body:
```json
{
  "prompt": "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"
}
```

Success (`200 OK`):
```json
{
  "response": "The ASUS Vivobook costs INR 55,000, has 16GB RAM and is in stock. The Dell Inspiron also meets the budget and RAM requirements but is out of stock."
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
  "error": "Unable to process your shopping request right now. Please try again later."
}
```

## Automated tests

```bash
npm test
```

## Manual acceptance test scenarios

| Prompt | Expected behavior |
| --- | --- |
| `"Price of MacBook Air?"` | Internal lookup only: INR 90,000 (no Tavily) |
| `"Laptops under or equal to INR 60,000?"` | Lenovo, ASUS, and Dell; discloses stock |
| `"Is Dell Inspiron available?"` | Out of stock (0 available) |
| `"Recommend an available 16GB laptop within INR 60,000"` | ASUS Vivobook (INR 55,000) |
| `"Compare ASUS Vivobook with online prices"` | Internal tool + Tavily; source links & model-variant uncertainty |
| `"Laptop and accessories within INR 60,000"` | Multi-tool lookup + JS bundle sum (`ASUS Vivobook + Mouse + Keyboard = INR 60,000`) |
| `"What is an operating system?"` | Direct LLM answer (no tool call) |

Example `curl` command (single line for Git Bash):
```bash
curl -sS -w "\n\nHTTP Status: %{http_code}\n" -X POST http://localhost:3000/shopping/chat -H "Content-Type: application/json" -d '{"prompt":"I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"}'
```
