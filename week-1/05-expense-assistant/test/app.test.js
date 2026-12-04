import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { INITIAL_EXPENSES } from "../src/data/expenseData.js";
import { buildExpenseSystemPrompt } from "../src/prompts/expensePrompt.js";
import { createExpenseStore } from "../src/services/expenseService.js";
import { createExpenseTools } from "../src/tools/expenseTools.js";
import {
  extractFinalAgentText,
  inspectAgentTrace,
} from "../src/utils/agentOutput.js";
import { validateExpenseRequest } from "../src/validation/expenseValidation.js";

let activeServer = null;

async function startTestServer(askAssistant) {
  const app = createApp({ askAssistant });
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

describe("expenseService reference calculations", () => {
  it("matches all reference totals and never mutates starter data", () => {
    const snapshot = JSON.stringify(INITIAL_EXPENSES);
    const store = createExpenseStore();

    assert.equal(store.getTotalExpenses().totalSpent, 13500);
    assert.equal(store.getCategoryExpenses("food").totalSpent, 2200);
    assert.equal(store.getCategoryExpenses("  TRAVEL ").totalSpent, 1800);
    assert.equal(store.getCategoryExpenses("shopping").totalSpent, 5500);
    assert.equal(store.getCategoryExpenses("entertainment").totalSpent, 2200);
    assert.equal(store.getCategoryExpenses("utilities").totalSpent, 1800);

    const breakdown = store.getExpenseBreakdown();
    assert.equal(breakdown.totalSpent, 13500);
    assert.deepEqual(breakdown.highestCategory.category, "shopping");
    assert.equal(breakdown.highestCategory.amount, 5500);

    const budget = store.getBudgetStatus();
    assert.equal(budget.monthlyBudget, 20000);
    assert.equal(budget.totalSpent, 13500);
    assert.equal(budget.remainingBudget, 6500);
    assert.equal(budget.isOverBudget, false);

    assert.equal(JSON.stringify(INITIAL_EXPENSES), snapshot);
  });

  it("handles proposed purchases deterministically (INR 8,000 exceeds by 1,500)", () => {
    const store = createExpenseStore();
    const result = store.getBudgetStatus({ proposedAmount: 8000 });

    assert.equal(result.projectedTotal, 21500);
    assert.equal(result.projectedRemainingBudget, -1500);
    assert.equal(result.canAfford, false);
    assert.equal(result.exceedsBudgetBy, 1500);

    const affordable = store.getBudgetStatus({ proposedAmount: 5000 });
    assert.equal(affordable.canAfford, true);
    assert.equal(affordable.projectedRemainingBudget, 1500);
    assert.equal(affordable.exceedsBudgetBy, 0);
  });

  it("handles unknown categories, empty datasets, and over-budget states", () => {
    const store = createExpenseStore();
    const rent = store.getCategoryExpenses("rent");
    assert.equal(rent.found, false);
    assert.equal(rent.totalSpent, 0);
    assert.ok(rent.availableCategories.includes("shopping"));

    const empty = createExpenseStore({ expenses: [], monthlyBudget: 5000 });
    assert.equal(empty.getTotalExpenses().totalSpent, 0);
    assert.equal(empty.getExpenseBreakdown().highestCategory, null);
    assert.equal(empty.getBudgetStatus().remainingBudget, 5000);

    const over = createExpenseStore({
      expenses: [{ id: 1, category: "rent", amount: 25000 }],
      monthlyBudget: 20000,
    });
    assert.equal(over.getBudgetStatus().isOverBudget, true);
    assert.equal(over.getBudgetStatus().remainingBudget, -5000);
  });

  it("enforces explicit authorization and positive finite amounts for bonus addExpense", () => {
    const store = createExpenseStore();

    const denied = store.addExpense({
      category: "coffee",
      amount: 250,
      authorized: false,
    });
    assert.equal(denied.added, false);
    assert.equal(store.getTotalExpenses().totalSpent, 13500);

    const invalidAmount = store.addExpense({
      category: "coffee",
      amount: -100,
      authorized: true,
    });
    assert.equal(invalidAmount.added, false);

    const added = store.addExpense({
      category: "  Coffee ",
      amount: 250,
      authorized: true,
    });
    assert.equal(added.added, true);
    assert.equal(added.expense.category, "coffee");
    assert.equal(store.getTotalExpenses().totalSpent, 13750);
    assert.equal(store.getBudgetStatus().remainingBudget, 6250);
    assert.match(added.note, /reset/i);
  });
});

describe("expenseTools (Zod schemas & execution)", () => {
  it("registers all four required tools plus bonus add_expense and executes them accurately", async () => {
    let authorized = false;
    const store = createExpenseStore();
    const tools = createExpenseTools(store, () => authorized);
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));

    assert.ok(byName.get_total_expenses);
    assert.ok(byName.get_category_expenses);
    assert.ok(byName.get_expense_breakdown);
    assert.ok(byName.get_budget_status);
    assert.ok(byName.add_expense);

    assert.equal(
      JSON.parse(await byName.get_total_expenses.invoke({})).totalSpent,
      13500
    );
    assert.equal(
      JSON.parse(await byName.get_category_expenses.invoke({ category: "food" }))
        .totalSpent,
      2200
    );
    assert.equal(
      JSON.parse(await byName.get_expense_breakdown.invoke({})).highestCategory
        .category,
      "shopping"
    );
    assert.equal(
      JSON.parse(await byName.get_budget_status.invoke({ proposedAmount: 8000 }))
        .exceedsBudgetBy,
      1500
    );

    // Bonus write tool blocked until explicit authorization flag is true.
    const blocked = JSON.parse(
      await byName.add_expense.invoke({ category: "books", amount: 500 })
    );
    assert.equal(blocked.added, false);

    authorized = true;
    const allowed = JSON.parse(
      await byName.add_expense.invoke({ category: "books", amount: 500 })
    );
    assert.equal(allowed.added, true);
    assert.equal(allowed.updatedTotalSpent, 14000);

    // Zod validation rejects bad argument types and non-positive amounts.
    await assert.rejects(() =>
      byName.get_category_expenses.invoke({ category: 42 })
    );
    await assert.rejects(() =>
      byName.add_expense.invoke({ category: "books", amount: -10 })
    );
    await assert.rejects(() =>
      byName.get_budget_status.invoke({ proposedAmount: 0 })
    );
  });
});

describe("expensePrompt & agentOutput", () => {
  it("forbids LLM arithmetic and requires tool evidence", () => {
    const prompt = buildExpenseSystemPrompt();
    assert.ok(prompt.includes("Do NOT perform mental arithmetic"));
    assert.ok(prompt.includes("get_budget_status"));
    assert.ok(prompt.includes("allowExpenseUpdates: true"));
    assert.ok(prompt.includes("reset when the server restarts"));
  });

  it("extracts only the final AI message text and counts multiple tool calls", () => {
    const result = {
      messages: [
        { type: "human", content: "Where am I spending the most and what is left?" },
        {
          type: "ai",
          content: "",
          tool_calls: [
            { name: "get_expense_breakdown", args: {} },
            { name: "get_budget_status", args: {} },
          ],
        },
        { type: "tool", content: '{"highestCategory":{"category":"shopping"}}' },
        { type: "tool", content: '{"remainingBudget":6500}' },
        {
          type: "ai",
          content: "Shopping is highest at INR 5,500 and INR 6,500 remains.",
        },
      ],
    };

    assert.equal(
      extractFinalAgentText(result),
      "Shopping is highest at INR 5,500 and INR 6,500 remains."
    );
    const trace = inspectAgentTrace(result);
    assert.equal(trace.usedTool, true);
    assert.equal(trace.toolCallCount, 2);
  });
});

describe("validateExpenseRequest", () => {
  it("trims prompt and defaults allowExpenseUpdates to false", () => {
    const res = validateExpenseRequest({ prompt: "  How much have I spent?  " });
    assert.equal(res.valid, true);
    assert.deepEqual(res.data, {
      prompt: "How much have I spent?",
      allowExpenseUpdates: false,
    });

    const authRes = validateExpenseRequest({
      prompt: "Add INR 200 for coffee",
      allowExpenseUpdates: true,
    });
    assert.equal(authRes.valid, true);
    assert.equal(authRes.data.allowExpenseUpdates, true);
  });

  it("rejects blank prompt, non-boolean allowExpenseUpdates, and non-object body", () => {
    for (const bad of [
      null,
      {},
      { prompt: "   " },
      { prompt: 123 },
      { prompt: "Valid", allowExpenseUpdates: "yes" },
    ]) {
      assert.equal(validateExpenseRequest(bad).valid, false);
    }
  });
});

describe("POST /expenses/chat", () => {
  it("returns HTTP 200 with only the response field for valid requests", async () => {
    let captured = null;
    const baseUrl = await startTestServer(async (data) => {
      captured = data;
      return "  Shopping is highest at INR 5,500.  ";
    });

    const res = await fetch(`${baseUrl}/expenses/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: "Which category is highest?",
        allowExpenseUpdates: true,
      }),
    });

    const json = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(json), ["response"]);
    assert.equal(json.response, "Shopping is highest at INR 5,500.");
    assert.deepEqual(captured, {
      prompt: "Which category is highest?",
      allowExpenseUpdates: true,
    });
  });

  it("returns HTTP 400 without calling agent for invalid input or malformed JSON", async () => {
    let called = false;
    const baseUrl = await startTestServer(async () => {
      called = true;
      return "Should not happen";
    });

    const blankRes = await fetch(`${baseUrl}/expenses/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "" }),
    });
    assert.equal(blankRes.status, 400);

    const badJsonRes = await fetch(`${baseUrl}/expenses/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(badJsonRes.status, 400);
    assert.equal((await badJsonRes.json()).error, "Invalid JSON payload.");
    assert.equal(called, false);
  });

  it("returns generic HTTP 502 on agent failure or empty response", async () => {
    const errUrl = await startTestServer(async () => {
      throw new Error("Sensitive upstream failure");
    });

    const errRes = await fetch(`${errUrl}/expenses/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "How much have I spent?" }),
    });
    const errJson = await errRes.json();
    assert.equal(errRes.status, 502);
    assert.ok(!JSON.stringify(errJson).includes("Sensitive"));

    await new Promise((resolve) => activeServer.close(resolve));
    activeServer = null;

    const emptyUrl = await startTestServer(async () => "   ");
    const emptyRes = await fetch(`${emptyUrl}/expenses/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "How much have I spent?" }),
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
