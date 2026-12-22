import { useAddTransactionDraftStore } from "@/features/transactions/addDraftStore";
import { minorToDecimalText } from "@/features/transactions/filterModel";
import { ymdToLocalDate } from "@/shared/utils/ledgerDate";
import type { RepeatPayment } from "./repeats";

/** Fills the add flow with a repeating payment, so the amount can be checked before it is saved. */
export function draftFromRepeat(payment: RepeatPayment, bookId: string, currency: string) {
  const when = ymdToLocalDate(payment.nextOn);
  when.setHours(12, 0, 0, 0);
  useAddTransactionDraftStore.getState().reset();
  useAddTransactionDraftStore.setState({
    bookId,
    kind: "EXPENSE",
    amount: minorToDecimalText(payment.amountMinor, currency),
    title: payment.title,
    categoryId: payment.categoryId,
    categoryName: payment.categoryName,
    paymentMethod: payment.paymentMethod,
    // Noon today may still be ahead; a payment is never logged in the future.
    occurredAt: new Date(Math.min(when.getTime(), Date.now())).toISOString(),
  });
}
