import {
  CURRENCY,
  INITIAL_EXPENSES,
  MONTHLY_BUDGET,
} from "../data/expenseData.js";

/**
 * Creates an isolated in-memory expense store initialized from starter data.
 * Never mutates INITIAL_EXPENSES.
 */
export function createExpenseStore({
  expenses = INITIAL_EXPENSES,
  monthlyBudget = MONTHLY_BUDGET,
  currency = CURRENCY,
} = {}) {
  let records = expenses.map((item) => ({ ...item }));
  let nextId =
    records.length > 0 ? Math.max(...records.map((item) => item.id)) + 1 : 1;

  function normalizeCategory(category) {
    return typeof category === "string" ? category.trim().toLowerCase() : "";
  }

  function sumAmounts(list) {
    return list.reduce((sum, item) => sum + item.amount, 0);
  }

  function getCategories() {
    return [...new Set(records.map((item) => normalizeCategory(item.category)))];
  }

  function getTotalExpenses() {
    return {
      currency,
      totalSpent: sumAmounts(records),
      transactionCount: records.length,
    };
  }

  function getCategoryExpenses(category) {
    const normalized = normalizeCategory(category);
    if (!normalized) {
      return {
        found: false,
        currency,
        category: normalized,
        totalSpent: 0,
        message: "No category was provided.",
        availableCategories: getCategories(),
      };
    }

    const matching = records.filter(
      (item) => normalizeCategory(item.category) === normalized
    );

    if (matching.length === 0) {
      return {
        found: false,
        currency,
        category: normalized,
        totalSpent: 0,
        message: `No recorded expenses found for category "${normalized}".`,
        availableCategories: getCategories(),
      };
    }

    return {
      found: true,
      currency,
      category: normalized,
      totalSpent: sumAmounts(matching),
      transactionCount: matching.length,
    };
  }

  function getExpenseBreakdown() {
    const totalSpent = sumAmounts(records);
    const groupedMap = records.reduce((acc, item) => {
      const cat = normalizeCategory(item.category);
      acc.set(cat, (acc.get(cat) ?? 0) + item.amount);
      return acc;
    }, new Map());

    const breakdown = [...groupedMap.entries()]
      .map(([category, amount]) => ({
        category,
        amount,
        percentageOfTotal:
          totalSpent > 0 ? Number(((amount / totalSpent) * 100).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const highestAmount = breakdown.length > 0 ? breakdown[0].amount : 0;
    const highestCategories =
      breakdown.length > 0
        ? breakdown
            .filter((entry) => entry.amount === highestAmount)
            .map((entry) => entry.category)
        : [];

    return {
      currency,
      totalSpent,
      breakdown,
      highestCategory: breakdown.length > 0 ? breakdown[0] : null,
      highestCategories,
    };
  }

  function getBudgetStatus({ proposedAmount } = {}) {
    const totalSpent = sumAmounts(records);
    const remainingBudget = monthlyBudget - totalSpent;

    const status = {
      currency,
      monthlyBudget,
      totalSpent,
      remainingBudget,
      isOverBudget: remainingBudget < 0,
    };

    if (proposedAmount !== undefined) {
      if (
        typeof proposedAmount !== "number" ||
        !Number.isFinite(proposedAmount) ||
        proposedAmount <= 0
      ) {
        throw new Error("proposedAmount must be a positive finite number.");
      }

      const projectedTotal = totalSpent + proposedAmount;
      const projectedRemainingBudget = monthlyBudget - projectedTotal;

      return {
        ...status,
        proposedAmount,
        projectedTotal,
        projectedRemainingBudget,
        canAfford: projectedRemainingBudget >= 0,
        exceedsBudgetBy:
          projectedRemainingBudget < 0 ? Math.abs(projectedRemainingBudget) : 0,
      };
    }

    return status;
  }

  /**
   * Bonus: modifies in-memory expenses ONLY when explicitly authorized by application logic.
   */
  function addExpense({ category, amount, authorized = false }) {
    if (authorized !== true) {
      return {
        added: false,
        reason:
          "Explicit user authorization is required before modifying expenses. Re-send the request with allowExpenseUpdates: true to add this expense.",
      };
    }

    const normalized = normalizeCategory(category);
    if (!normalized) {
      return {
        added: false,
        reason: "category must be a non-empty string.",
      };
    }

    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      return {
        added: false,
        reason: "amount must be a positive finite number.",
      };
    }

    const newExpense = {
      id: nextId,
      category: normalized,
      amount,
    };
    nextId += 1;
    records = [...records, newExpense];

    return {
      added: true,
      currency,
      expense: newExpense,
      updatedTotalSpent: sumAmounts(records),
      updatedRemainingBudget: monthlyBudget - sumAmounts(records),
      note: "Stored in memory only; changes reset when the server restarts.",
    };
  }

  return {
    getTotalExpenses,
    getCategoryExpenses,
    getExpenseBreakdown,
    getBudgetStatus,
    addExpense,
  };
}

// Default singleton in-memory store used by the Express server.
export const expenseStore = createExpenseStore();
