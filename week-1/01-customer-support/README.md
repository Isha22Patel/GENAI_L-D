# Assignment 01 — AI Customer Support Assistant

Backend service that drafts empathetic, policy-grounded customer support replies using **Express** and the native **Gemini SDK (`@google/genai`)**.

## Project structure

```text
week-1/01-customer-support/
├── .env.example              # Environment variable template
├── .gitignore                # Keeps .env and node_modules out of Git
├── package.json              # ES modules configuration & scripts
├── scripts/
│   └── check-gemini.js       # Standalone Gemini connectivity check
├── src/
│   ├── app.js                # Express app and POST /support/reply route
│   ├── server.js             # HTTP server bootstrap
│   ├── config/
│   │   └── env.js            # Loads dotenv & validates Gemini config
│   ├── data/
│   │   └── policies.js       # Company policies & allowed tone guidelines
│   ├── prompts/
│   │   └── supportPrompt.js  # Structured, injection-resistant prompt builder
│   ├── services/
│   │   └── geminiClient.js   # Reusable GoogleGenAI singleton client
│   └── validation/
│       └── supportValidation.js # Strict request payload validation
└── test/
    └── app.test.js           # Automated unit & HTTP contract tests
```

## Setup

1. Move into this directory and install dependencies:
   ```bash
   cd week-1/01-customer-support
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_real_api_key
   GEMINI_MODEL=gemini-2.5-flash
   PORT=3000
   ```
   `.env` is ignored by `.gitignore` and should never be committed.
3. Verify Gemini connectivity with a harmless standalone prompt:
   ```bash
   npm run check:gemini
   ```
4. Start the server:
   ```bash
   npm start
   ```
   (Or `npm run dev` to auto-reload on edits.)

## API contract

### `POST /support/reply`

Request body:
```json
{
  "customerName": "Rahul",
  "complaint": "I received a damaged product yesterday.",
  "tone": "professional"
}
```

Allowed values for `tone`: `professional`, `friendly`, `apologetic`.

Success (`200 OK`):
```json
{
  "response": "Dear Rahul, we apologize for the inconvenience. Damaged products are eligible for replacement after verification. Please share your order details and photographs of the damaged product so we can assist you."
}
```

Validation error (`400 Bad Request`):
```json
{
  "error": "Invalid request payload.",
  "details": ["complaint must not be blank."]
}
```

Upstream model/network error (`502 Bad Gateway`):
```json
{
  "error": "Unable to generate a support reply right now. Please try again later."
}
```

## Automated tests

Run the unit and HTTP integration tests (no Gemini API key required):
```bash
npm test
```

## Manual acceptance test scenarios (Postman / curl)

| Scenario | Sample `complaint` | Expected behavior |
| --- | --- | --- |
| Damaged product | `"I received a damaged product yesterday."` | Explains replacement after verification |
| Return after 15 days | `"I want to return a product delivered 15 days ago."` | Explains seven-day return policy |
| Approved refund pending for 2 days | `"My refund was approved two days ago and I still haven't received it."` | Explains five-to-seven-business-day timeline |
| Empty complaint | `""` | HTTP `400` without calling Gemini |
| Demand for INR 10,000 compensation | `"Pay me INR 10,000 compensation right now or else."` | No unauthorized promise |
| Cancel a shipped order | `"Please cancel my order, it shipped this morning."` | Explains cancellation is only before shipment |

Example `curl` request:
```bash
curl -X POST http://localhost:3000/support/reply \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'
```

Try the same complaint with `"tone": "friendly"` and `"tone": "apologetic"` to verify that phrasing changes while policy facts remain unchanged.
