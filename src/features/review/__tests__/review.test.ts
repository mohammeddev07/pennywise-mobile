import type { AnalyzeResponse } from "@/shared/types/transactionQuery";
import type { Transaction } from "@/features/transactions/model";
import { duePayments, findRepeats } from "../repeats";
import { buildReview, reviewHeadline, reviewWindows } from "../reviewModel";

const tx = (title: string | null, occurredOn: string, amountMinor: number, type: "EXPENSE" | "INCOME" = "EXPENSE") =>
  ({ id: `${title}-${occurredOn}`, title, occurredOn, amountMinor, type, categoryId: "c", categoryName: "Subscriptions", paymentMethod: "CARD" }) as Transaction;

describe("repeating payments", () => {
  it("finds a monthly subscription, tolerates a small price change, and predicts the next date", () => {
    const [found] = findRepeats([tx("Netflix", "2026-11-18", 1649), tx("netflix ", "2026-10-18", 1549), tx("Netflix", "2026-09-18", 1549)]);
    expect(found).toMatchObject({ title: "Netflix", cadence: "month", amountMinor: 1649, nextOn: "2026-12-18" });
  });

  it("ignores irregular purchases, varying amounts, untitled rows and income", () => {
    expect(
      findRepeats([
        tx("Coffee", "2026-12-01", 450), tx("Coffee", "2026-12-02", 450), tx("Coffee", "2026-12-09", 450), tx("Coffee", "2026-12-20", 450),
        tx("Market", "2026-10-05", 3000), tx("Market", "2026-11-05", 9000), tx("Market", "2026-12-05", 5000),
        tx(null, "2026-10-01", 100), tx(null, "2026-11-01", 100), tx(null, "2026-12-01", 100),
        tx("Salary", "2026-10-01", 500000, "INCOME"), tx("Salary", "2026-11-01", 500000, "INCOME"), tx("Salary", "2026-12-01", 500000, "INCOME"),
      ])
    ).toEqual([]);
  });

  it("needs four weekly payments, and only identical amounts from two monthly ones", () => {
    const weekly = ["2026-11-24", "2026-12-01", "2026-12-08", "2026-12-15"].map((d) => tx("Yoga", d, 1500));
    expect(findRepeats(weekly)[0]).toMatchObject({ cadence: "week", nextOn: "2026-12-22" });
    expect(findRepeats(weekly.slice(1))).toEqual([]);
    expect(findRepeats([tx("Rent", "2026-10-31", 90000), tx("Rent", "2026-11-30", 90000)])).toHaveLength(1);
    expect(findRepeats([tx("Rent", "2026-10-31", 90000), tx("Rent", "2026-11-30", 91000)])).toEqual([]);
  });

  it("asks from the expected day for two weeks, never early", () => {
    const repeats = findRepeats(["2026-09-18", "2026-10-18", "2026-11-18"].map((d) => tx("Gym", d, 4000)));
    expect(duePayments(repeats, "2026-12-17")).toEqual([]);
    expect(duePayments(repeats, "2026-12-18")).toHaveLength(1);
    expect(duePayments(repeats, "2027-01-01")).toHaveLength(1);
    expect(duePayments(repeats, "2027-01-02")).toEqual([]);
  });
});

describe("review", () => {
  type Spend = [name: string, day: string, minor: number];
  const analysis = (window: { startDate: string; endDate: string }, spends: Spend[]) => {
    const sum = (rows: Spend[]) => rows.reduce((total, [, , m]) => total + m, 0);
    const days = [...new Set(spends.map(([, d]) => d))].sort();
    const names = [...new Set(spends.map(([n]) => n))];
    return {
      window,
      expenseTotalMinor: sum(spends),
      categories: names.map((n) => ({ categoryId: n, categoryName: n, type: "EXPENSE", totalMinor: sum(spends.filter((s) => s[0] === n)), count: 1 })),
      buckets: days.map((d) => ({ key: d, start: d, end: d, count: 1, expenseTotalMinor: sum(spends.filter((s) => s[1] === d)) })),
      categoryBuckets: spends.map(([n, d, m]) => ({ categoryId: n, bucketKey: d, type: "EXPENSE", totalMinor: m })),
    } as unknown as AnalyzeResponse;
  };
  const money = (m: number) => `$${(m / 100).toFixed(2)}`;
  const w = reviewWindows("week", "2026-12-22");

  it("uses adjacent windows that never overlap", () => {
    expect(w.current).toEqual({ startDate: "2026-12-16", endDate: "2026-12-22" });
    expect(w.before).toEqual({ startDate: "2026-10-21", endDate: "2026-12-15" });
    expect(reviewWindows("half", "2026-12-22").before.endDate < reviewWindows("half", "2026-12-22").current.startDate).toBe(true);
  });

  it("takes usual only from weeks with history and names the category to save on", () => {
    const review = buildReview(
      "week",
      analysis(w.current, [["Dining", "2026-12-20", 9000], ["Bus", "2026-12-20", 1000]]),
      analysis(w.before, [["Dining", "2026-12-02", 2000], ["Dining", "2026-12-10", 4000], ["Bus", "2026-12-03", 1000], ["Bus", "2026-12-11", 1000]])
    );
    expect(review.usualMinor).toBe(4000); // two weeks of history, not eight
    expect(review.savings.map((r) => [r.name, r.overMinor])).toEqual([["Dining", 6000]]);
    expect(reviewHeadline(review, money)).toBe("$60.00 more than usual, mostly Dining.");
  });

  it("does not let monthly rent raise every week's usual, or call rent a saving when it lands", () => {
    const before: Spend[] = [["Rent", "2026-11-01", 150000], ["Rent", "2026-12-01", 150000]];
    for (const day of ["10-22", "10-29", "11-05", "11-12", "11-19", "11-26", "12-03", "12-10"]) before.push(["Food", `2026-${day}`, 5000]);
    const quiet = buildReview("week", analysis(w.current, [["Food", "2026-12-20", 8000]]), analysis(w.before, before));
    expect(quiet.usualMinor).toBe(5000);
    expect(quiet.rows.map((r) => r.name)).toEqual(["Food"]);
    const rentWeek = buildReview("week", analysis(w.current, [["Food", "2026-12-20", 5000], ["Rent", "2026-12-21", 150000]]), analysis(w.before, before));
    expect(rentWeek.savings).toEqual([]);
    expect(reviewHeadline(rentWeek, money)).toBe("$1500.00 more than usual, mostly Rent.");
  });

  it("makes no comparison without enough earlier history", () => {
    const none = buildReview("week", analysis(w.current, [["Dining", "2026-12-20", 9000]]), analysis(w.before, []));
    expect(none.usualMinor).toBeNull();
    expect(none.savings).toEqual([]);
    expect(reviewHeadline(none, money)).toContain("$90.00 spent");

    // Four months of history cannot say what six months usually cost.
    const half = reviewWindows("half", "2026-12-22");
    expect(buildReview("half", analysis(half.current, [["Dining", "2026-12-20", 9000]]), analysis(half.before, [["Dining", "2026-03-01", 100]])).usualMinor).toBeNull();
  });
});
