import { tokens } from "@/shared/ui/theme/tokens";

export type MoneyKind = "INCOME" | "EXPENSE" | "income" | "expense";

/**
 * Single source of truth for money color across the app.
 *
 * Income is green; spending is plain text, because it is the normal case and red
 * is kept for "over budget" and "delete". The printed sign carries direction.
 */
export function amountColor(kind: MoneyKind) {
  const isIncome = kind === "INCOME" || kind === "income";
  return isIncome ? tokens.semantic.income : tokens.semantic.expense;
}

/** Tint behind a money value (status pills, icon tiles). */
export function amountSoftColor(kind: MoneyKind) {
  const isIncome = kind === "INCOME" || kind === "income";
  return isIncome ? tokens.colors.incomeSoft : tokens.colors.neutralSoft;
}

/**
 * Color for a net/balance figure, which is neutral when positive and red when
 * negative. A balance is not an income/expense, so it does not use
 * `amountColor`: green on every positive balance would be noise.
 */
export function balanceColor(amountMinor: number) {
  return amountMinor < 0 ? tokens.colors.danger : tokens.semantic.text;
}
