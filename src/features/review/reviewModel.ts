import type { AnalyzeResponse } from "@/shared/types/transactionQuery";
import { addDaysYmd, diffDaysYmd, type Ymd } from "@/shared/utils/ledgerDate";

export type ReviewPeriod = "week" | "month" | "half";

/** `blocks` = how many earlier periods "usual" is taken from. */
const SHAPE: Record<ReviewPeriod, { days: number; blocks: number; bucket: "DAY" | "MONTH" }> = {
  week: { days: 7, blocks: 8, bucket: "DAY" },
  month: { days: 30, blocks: 3, bucket: "DAY" },
  half: { days: 182, blocks: 1, bucket: "MONTH" },
};

export function reviewWindows(period: ReviewPeriod, today: Ymd) {
  const { days, blocks, bucket } = SHAPE[period];
  const startDate = addDaysYmd(today, -(days - 1));
  const endBefore = addDaysYmd(startDate, -1);
  return {
    bucket,
    current: { startDate, endDate: today },
    before: { startDate: addDaysYmd(endBefore, -(days * blocks - 1)), endDate: endBefore },
  };
}

export type ReviewRow = {
  categoryId: string;
  name: string;
  spentMinor: number;
  /** null = no earlier history to compare with. */
  usualMinor: number | null;
};

export type Review = {
  spentMinor: number;
  usualMinor: number | null;
  rows: ReviewRow[];
  /** Categories clearly above usual, largest difference first. */
  savings: Array<ReviewRow & { overMinor: number }>;
};

/** Below this share of the period's spending, a difference is noise rather than somewhere to save. */
const MIN_SHARE = 0.03;

export function buildReview(period: ReviewPeriod, current: AnalyzeResponse, before: AnalyzeResponse): Review {
  const { days, blocks } = SHAPE[period];
  const { endDate } = before.window;
  const blockOf = (start: Ymd) => Math.floor(Math.abs(diffDaysYmd(start, endDate)) / days);
  // Only periods the history actually covers count. A first period missing a few days still does.
  const first = before.buckets.find((b) => b.count > 0);
  const history = first ? Math.abs(diffDaysYmd(first.start, endDate)) + 1 : 0;
  const covered = Math.min(blocks, Math.floor(history / days + 0.15));

  /** The middle period rather than the average, so one rent payment doesn't raise every week's "usual". */
  const usual = (cells: Array<{ start: Ymd; minor: number }>, total: number) => {
    if (covered === 0) return null;
    if (covered === 1) return blocks === 1 ? total : sumBlock(cells, 0);
    const sums = Array.from({ length: covered }, (_, i) => sumBlock(cells, i)).sort((x, y) => x - y);
    const mid = Math.floor(covered / 2);
    return covered % 2 ? sums[mid] : Math.round((sums[mid - 1] + sums[mid]) / 2);
  };
  const sumBlock = (cells: Array<{ start: Ymd; minor: number }>, block: number) =>
    cells.reduce((sum, c) => sum + (blockOf(c.start) === block ? c.minor : 0), 0);

  const startOf = new Map(before.buckets.map((b) => [b.key, b.start]));
  const cells = new Map<string, Array<{ start: Ymd; minor: number }>>();
  for (const cell of before.categoryBuckets) {
    const start = startOf.get(cell.bucketKey);
    if (cell.type !== "EXPENSE" || !start || cell.totalMinor === 0) continue;
    cells.set(cell.categoryId, [...(cells.get(cell.categoryId) ?? []), { start, minor: cell.totalMinor }]);
  }

  const rows = new Map<string, ReviewRow>();
  for (const c of current.categories) {
    if (c.type === "EXPENSE") rows.set(c.categoryId, { categoryId: c.categoryId, name: c.categoryName, spentMinor: c.totalMinor, usualMinor: usual([], 0) });
  }
  for (const c of before.categories) {
    if (c.type !== "EXPENSE") continue;
    const usualMinor = usual(cells.get(c.categoryId) ?? [], c.totalMinor);
    const row = rows.get(c.categoryId);
    if (row || usualMinor) rows.set(c.categoryId, { categoryId: c.categoryId, name: c.categoryName, spentMinor: row?.spentMinor ?? 0, usualMinor });
  }

  const sorted = [...rows.values()].sort((a, b) => b.spentMinor - a.spentMinor || a.name.localeCompare(b.name));
  const savings = sorted
    // Nothing usual means a one-off or a monthly bill, not a habit to cut back.
    .flatMap((r) => (!r.usualMinor ? [] : [{ ...r, overMinor: r.spentMinor - r.usualMinor }]))
    .filter((r) => r.overMinor > 0 && r.overMinor >= current.expenseTotalMinor * MIN_SHARE)
    .sort((a, b) => b.overMinor - a.overMinor)
    .slice(0, 3);

  return { spentMinor: current.expenseTotalMinor, usualMinor: usual(before.buckets.map((b) => ({ start: b.start, minor: b.expenseTotalMinor })), before.expenseTotalMinor), rows: sorted, savings };
}

export function reviewHeadline(review: Review, money: (minor: number) => string): string {
  if (review.spentMinor === 0) return "Nothing spent in this period.";
  if (review.usualMinor === null) return `${money(review.spentMinor)} spent. A comparison appears once there is earlier history.`;
  const diff = review.spentMinor - review.usualMinor;
  if (Math.abs(diff) <= review.usualMinor * 0.03) return "Right on your usual spending.";
  if (diff < 0) return `${money(-diff)} less than usual.`;
  // Not `savings`: when rent is the cause, say rent.
  const top = [...review.rows].sort((a, b) => b.spentMinor - (b.usualMinor ?? 0) - (a.spentMinor - (a.usualMinor ?? 0)))[0];
  return `${money(diff)} more than usual${top ? `, mostly ${top.name}` : ""}.`;
}
