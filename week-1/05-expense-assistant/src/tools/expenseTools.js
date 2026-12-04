import { tool } from "langchain";
import { z } from "zod";
import { isExpenseWriteAuthorized } from "../services/authContext.js";
import { expenseStore } from "../services/expenseService.js";

function logToolCall(toolName, args, result) {
  console.log(
    `[tool:${toolName}] args=${JSON.stringify(args)} -> ${JSON.stringify(result)}`
  );
}

/**
 * Factory creating the four required read-only expense tools plus the bonus
 * authorization-gated add_expense tool bound to a given expense store.
 */
export function createExpenseTools(store = expenseStore, authCheck = isExpenseWriteAuthorized) {
  const getTotalExpensesTool = tool(
    async () => {
      const result = store.getTotalExpenses();
      logToolCall("get_total_expenses", {}, result);
      return JSON.stringify(result);
    },
    {
      name: "get_total_expenses",
      description:
        "Returns the total expenditure in INR across all recorded expenses for the current month.",
      schema: z.object({}),
    }
  );

  const getCategoryExpensesTool = tool(
    async ({ category }) => {
      const result = store.getCategoryExpenses(category);
      logToolCall("get_category_expenses", { category }, result);
      return JSON.stringify(result);
    },
    {
      name: "get_category_expenses",
      description:
        "Returns the total expenditure in INR for a single expense category, or a not-found result if no expenses exist for that category.",
      schema: z.object({
        category: z
          .string()
          .trim()
          .min(1, "category must not be blank.")
          .describe(
            "The expense category name to look up (for example: food, travel, shopping, entertainment, utilities, rent)."
          ),
      }),
    }
  );

  const getExpenseBreakdownTool = tool(
    async () => {
      const result = store.getExpenseBreakdown();
      logToolCall("get_expense_breakdown", {}, result);
      return JSON.stringify(result);
    },
    {
      name: "get_expense_breakdown",
      description:
        "Returns spending grouped and summed by category in INR, sorted from highest to lowest, along with percentage share and highest spending category.",
      schema: z.object({}),
    }
  );

  const getBudgetStatusTool = tool(
    async ({ proposedAmount }) => {
      const result =
        proposedAmount !== undefined
          ? store.getBudgetStatus({ proposedAmount })
          : store.getBudgetStatus();
      logToolCall(
        "get_budget_status",
        proposedAmount !== undefined ? { proposedAmount } : {},
        result
      );
      return JSON.stringify(result);
    },
    {
      name: "get_budget_status",
      description:
        "Returns the monthly budget, total spent, and remaining balance in INR. Optionally accepts proposedAmount to deterministically compute whether an additional purchase fits within the remaining budget and by how much it exceeds it.",
      schema: z.object({
        proposedAmount: z
          .number()
          .finite()
          .positive("proposedAmount must be a positive number.")
          .optional()
          .describe(
            "Optional positive additional spending amount in INR to check against the remaining budget."
          ),
      }),
    }
  );

  const addExpenseTool = tool(
    async ({ category, amount }) => {
      const authorized = authCheck() === true;
      const result = store.addExpense({ category, amount, authorized });
      logToolCall("add_expense", { category, amount, authorized }, result);
      return JSON.stringify(result);
    },
    {
      name: "add_expense",
      description:
        "Bonus write tool that adds a new expense to in-memory storage (resets on server restart). Requires explicit user authorization enforced by the server via allowExpenseUpdates: true.",
      schema: z.object({
        category: z
          .string()
          .trim()
          .min(1, "category must not be blank.")
          .describe("The expense category to record (e.g., food, travel, shopping)."),
        amount: z
          .number()
          .finite()
          .positive("amount must be a positive number.")
          .describe("Positive expense amount in INR."),
      }),
    }
  );

  return [
    getTotalExpensesTool,
    getCategoryExpensesTool,
    getExpenseBreakdownTool,
    getBudgetStatusTool,
    addExpenseTool,
  ];
}

export const expenseTools = createExpenseTools();
