import { useMemo } from "react";

import { useBooksStore } from "@/features/books/store";
import { useRecentTransactions } from "@/features/transactions/queries";
import { todayInTimeZone } from "@/shared/utils/ledgerDate";
import { duePayments, findRepeats } from "./repeats";
import { useReviewStore } from "./store";

/** Same query (and cache entry) the add flow uses to rank categories. */
export const HISTORY_ROWS = 200;

export function useRepeatPayments() {
  const rows = useRecentTransactions(HISTORY_ROWS).data;
  return useMemo(() => findRepeats(rows ?? []), [rows]);
}

export function useDuePayments() {
  const repeats = useRepeatPayments();
  const bookId = useBooksStore((s) => s.selectedBookId);
  const timezone = useBooksStore((s) => s.books.find((b) => b.id === s.selectedBookId)?.timezone);
  const ignored = useReviewStore((s) => s.ignored);
  const today = todayInTimeZone(timezone);
  return useMemo(
    () => duePayments(repeats, today).filter((p) => !ignored[`${bookId}|${p.key}`]),
    [bookId, ignored, repeats, today]
  );
}
