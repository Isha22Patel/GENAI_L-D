import { createExpenseStore } from "../src/services/expenseService.js";

const store = createExpenseStore();

console.log("=== Reference Calculations Check ===");
console.log("Total:", store.getTotalExpenses());
console.log("Food:", store.getCategoryExpenses("food"));
console.log("Rent (unknown):", store.getCategoryExpenses("rent"));
console.log("Breakdown:", JSON.stringify(store.getExpenseBreakdown(), null, 2));
console.log("Budget status:", store.getBudgetStatus());
console.log(
  "Proposed purchase INR 8,000:",
  store.getBudgetStatus({ proposedAmount: 8000 })
);

console.log("\n=== Edge Cases ===");
const emptyStore = createExpenseStore({ expenses: [], monthlyBudget: 10000 });
console.log("Empty dataset total:", emptyStore.getTotalExpenses());
console.log("Empty dataset breakdown:", emptyStore.getExpenseBreakdown());
console.log("Empty dataset budget:", emptyStore.getBudgetStatus());

const overBudgetStore = createExpenseStore({
  expenses: [{ id: 1, category: "rent", amount: 25000 }],
  monthlyBudget: 20000,
});
console.log("Over-budget status:", overBudgetStore.getBudgetStatus());

console.log("\n=== Bonus add_expense Authorization Check ===");
console.log(
  "Without authorization:",
  store.addExpense({ category: "coffee", amount: 200, authorized: false })
);
console.log(
  "With invalid amount:",
  store.addExpense({ category: "coffee", amount: -50, authorized: true })
);
