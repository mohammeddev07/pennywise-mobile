import type { PaymentMethod, Transaction } from "@/features/transactions/model";
import { addDaysYmd, addMonthsYmd, diffDaysYmd, type Ymd } from "@/shared/utils/ledgerDate";

/** A payment that keeps coming back: a subscription, rent, a weekly class. */
export type RepeatPayment = {
  /** Title plus the date it is expected, so ignoring one month never hides the next. */
  key: string;
  title: string;
  categoryId: string;
  categoryName: string;
  /** The last amount paid. */
  amountMinor: number;
  paymentMethod: PaymentMethod | null;
  cadence: "week" | "month";
  lastOn: Ymd;
  nextOn: Ymd;
};

/** Gaps inspected: enough to trust a pattern, few enough that an old gap doesn't hide a current one. */
const RECENT_GAPS = 3;
/** A subscription may change price a little; a grocery shop changes by much more. */
const AMOUNT_TOLERANCE = 1.15;

const within = (gaps: number[], lo: number, hi: number) => gaps.every((g) => g >= lo && g <= hi);

export function findRepeats(rows: Transaction[]): RepeatPayment[] {
  const groups = new Map<string, Transaction[]>();
  for (const tx of rows) {
    const name = tx.title?.trim().toLowerCase();
    if (tx.type !== "EXPENSE" || !name) continue;
    groups.set(name, [...(groups.get(name) ?? []), tx]);
  }

  const out: RepeatPayment[] = [];
  for (const [name, txs] of groups) {
    const sorted = [...txs].sort((a, b) => a.occurredOn.localeCompare(b.occurredOn));
    const recent = sorted.slice(-(RECENT_GAPS + 1));
    const gaps = recent.slice(1).map((tx, i) => Math.abs(diffDaysYmd(recent[i].occurredOn, tx.occurredOn)));
    const amounts = recent.map((tx) => tx.amountMinor);
    if (gaps.length === 0 || Math.max(...amounts) > Math.min(...amounts) * AMOUNT_TOLERANCE) continue;

    const sameAmount = amounts.every((a) => a === amounts[0]);
    // Two matching months are enough only when the amount is identical.
    const monthly = within(gaps, 26, 35) && (gaps.length >= 2 || sameAmount);
    const weekly = within(gaps, 6, 8) && gaps.length >= RECENT_GAPS;
    if (!monthly && !weekly) continue;

    const last = recent[recent.length - 1];
    const nextOn = monthly ? addMonthsYmd(last.occurredOn, 1) : addDaysYmd(last.occurredOn, 7);
    out.push({
      key: `${name}|${nextOn}`,
      title: last.title as string,
      categoryId: last.categoryId,
      categoryName: last.categoryName,
      amountMinor: last.amountMinor,
      paymentMethod: last.paymentMethod ?? null,
      cadence: monthly ? "month" : "week",
      lastOn: last.occurredOn,
      nextOn,
    });
  }
  return out.sort((a, b) => a.nextOn.localeCompare(b.nextOn));
}

/** Expected by today and not logged. After two weeks it is treated as cancelled, not forgotten. */
export function duePayments(repeats: RepeatPayment[], today: Ymd): RepeatPayment[] {
  const oldest = addDaysYmd(today, -14);
  return repeats.filter((r) => r.nextOn <= today && r.nextOn >= oldest);
}
