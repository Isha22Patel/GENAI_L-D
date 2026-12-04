export const CURRENCY = "INR";
export const MONTHLY_BUDGET = 20000;

/**
 * Simulated monthly expense records (frozen to avoid accidental mutation).
 */
export const INITIAL_EXPENSES = Object.freeze([
  Object.freeze({ id: 1, category: "food", amount: 450 }),
  Object.freeze({ id: 2, category: "travel", amount: 1200 }),
  Object.freeze({ id: 3, category: "shopping", amount: 2500 }),
  Object.freeze({ id: 4, category: "food", amount: 800 }),
  Object.freeze({ id: 5, category: "entertainment", amount: 1500 }),
  Object.freeze({ id: 6, category: "travel", amount: 600 }),
  Object.freeze({ id: 7, category: "food", amount: 950 }),
  Object.freeze({ id: 8, category: "shopping", amount: 3000 }),
  Object.freeze({ id: 9, category: "utilities", amount: 1800 }),
  Object.freeze({ id: 10, category: "entertainment", amount: 700 }),
]);
