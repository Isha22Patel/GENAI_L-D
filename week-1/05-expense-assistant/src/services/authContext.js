import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Request-scoped authorization context for write tools (e.g., add_expense).
 * Enforced in application logic rather than relying solely on LLM instructions.
 */
export const requestAuthStorage = new AsyncLocalStorage();

export function isExpenseWriteAuthorized() {
  const ctx = requestAuthStorage.getStore();
  return ctx?.allowExpenseUpdates === true;
}
