import type { Transaction, PaymentMethod } from "./model";

/** Category ids by how often they were used, most recent first on a tie. `rows` is newest first. */
export function frequentCategoryIds(rows: Transaction[], kind: Transaction["type"]): string[] {
  const counts = new Map<string, number>();
  for (const tx of rows) if (tx.type === kind) counts.set(tx.categoryId, (counts.get(tx.categoryId) ?? 0) + 1);
  // Map keeps first-seen (newest) order and sort is stable, which is the tie-break.
  return [...counts].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** Payment methods actually used before, most used first. Cash until there is any history. */
export function usedPaymentMethods(rows: Transaction[]): PaymentMethod[] {
  const counts = new Map<PaymentMethod, number>();
  for (const tx of rows) if (tx.paymentMethod) counts.set(tx.paymentMethod, (counts.get(tx.paymentMethod) ?? 0) + 1);
  return counts.size === 0 ? ["CASH"] : [...counts].sort((a, b) => b[1] - a[1]).map(([method]) => method);
}
