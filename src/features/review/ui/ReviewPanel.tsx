import { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { useBooksStore } from "@/features/books/store";
import { useBookCurrency } from "@/features/books/useBookCurrency";
import { useWindowAnalysis } from "@/features/transactions/queries";
import { getApiErrorMessage } from "@/shared/api/errors";
import { AppText } from "@/shared/ui/components/AppText";
import { Button } from "@/shared/ui/components/Button";
import { DecodeText } from "@/shared/ui/components/DecodeText";
import { EmptyState } from "@/shared/ui/components/EmptyState";
import { MoneyAmount } from "@/shared/ui/components/MoneyAmount";
import { SectionHeader } from "@/shared/ui/components/SectionHeader";
import { SegmentedControl } from "@/shared/ui/components/SegmentedControl";
import { Skeleton } from "@/shared/ui/components/Skeleton";
import { tokens } from "@/shared/ui/theme/tokens";
import { formatCurrency } from "@/shared/utils/formatCurrency";
import { formatYmd, todayInTimeZone } from "@/shared/utils/ledgerDate";
import { draftFromRepeat } from "../logRepeat";
import type { RepeatPayment } from "../repeats";
import { buildReview, reviewHeadline, reviewWindows, type ReviewPeriod, type ReviewRow } from "../reviewModel";
import { useReviewStore } from "../store";
import { useDuePayments } from "../useDuePayments";

const PERIODS: Array<{ label: string; value: ReviewPeriod }> = [
  { label: "Week", value: "week" },
  { label: "Month", value: "month" },
  { label: "6 months", value: "half" },
];

export function ReviewPanel() {
  const bookId = useBooksStore((s) => s.selectedBookId);
  const timezone = useBooksStore((s) => s.books.find((b) => b.id === s.selectedBookId)?.timezone);
  const currency = useBookCurrency(bookId);
  const money = (minor: number) => formatCurrency(minor, currency);

  const [period, setPeriod] = useState<ReviewPeriod>("week");
  const today = todayInTimeZone(timezone);
  const windows = useMemo(() => reviewWindows(period, today), [period, today]);
  const current = useWindowAnalysis(windows.current, windows.bucket);
  const before = useWindowAnalysis(windows.before, windows.bucket);
  const review = useMemo(
    () => (current.data && before.data ? buildReview(period, current.data, before.data) : null),
    [before.data, current.data, period]
  );
  const error = current.error ?? before.error;

  return (
    <View testID="review-panel" style={{ marginTop: tokens.space[4] }}>
      <SegmentedControl items={PERIODS} value={period} onChange={setPeriod} />
      <AppText variant="sm" tone="muted" style={{ marginTop: tokens.space[4] }}>
        {formatYmd(windows.current.startDate, false)} to {formatYmd(windows.current.endDate, false)}
      </AppText>

      {review ? (
        <Animated.View entering={FadeIn.duration(tokens.motion.base)}>
          <DecodeText text={reviewHeadline(review, money)} variant="2xl" style={{ marginTop: tokens.space[2] }} />
          <View style={{ flexDirection: "row", marginTop: tokens.space[5], gap: tokens.space[4] }}>
            <Figure label="Spent" value={money(review.spentMinor)} />
            {review.usualMinor === null ? null : <Figure label="Usual" value={money(review.usualMinor)} muted />}
          </View>
        </Animated.View>
      ) : error ? (
        <View style={{ marginTop: tokens.space[6] }}>
          <EmptyState
            title="Couldn’t load your review"
            message={getApiErrorMessage(error, "Check your connection and try again.")}
            actionLabel="Retry"
            tone="danger"
            onAction={() => {
              void current.refetch();
              void before.refetch();
            }}
          />
        </View>
      ) : (
        <View style={{ marginTop: tokens.space[3], gap: tokens.space[4] }}>
          <Skeleton height={64} />
          <Skeleton height={56} />
          <Skeleton height={180} />
        </View>
      )}

      <FoundPayments bookId={bookId} currency={currency} />

      {review && review.savings.length > 0 ? (
        <View style={{ marginTop: tokens.space[7] }}>
          <SectionHeader title="Where you could save" />
          {review.savings.map((row) => (
            <View key={row.categoryId} style={ROW}>
              <AppText style={{ flex: 1 }}>{row.name}</AppText>
              <AppText variant="sm" tone="muted">
                {money(row.overMinor)} above usual
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

      {review && review.rows.length > 0 ? <CategoryComparison rows={review.rows} money={money} /> : null}
    </View>
  );
}

const ROW = {
  minHeight: 52,
  flexDirection: "row",
  alignItems: "center",
  gap: tokens.space[3],
  borderBottomWidth: 1,
  get borderBottomColor() {
    return tokens.colors.divider;
  },
} as const;

function Figure({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <AppText variant="sm" tone="muted">
        {label}
      </AppText>
      <MoneyAmount value={value} tone="neutral" size="2xl" color={muted ? tokens.colors.muted : undefined} style={{ marginTop: 2 }} />
    </View>
  );
}

/** Repeating payments that were expected by now and are not in the book. */
function FoundPayments({ bookId, currency }: { bookId: string; currency: string }) {
  const router = useRouter();
  const due = useDuePayments();
  const ignore = useReviewStore((s) => s.ignore);
  if (due.length === 0) return null;

  const log = (payment: RepeatPayment) => {
    draftFromRepeat(payment, bookId, currency);
    router.push({ pathname: "/modals/add-transaction/details", params: { from: "review" } });
  };

  return (
    <View testID="found-payments" style={{ marginTop: tokens.space[7] }}>
      <SectionHeader title={due.length === 1 ? "1 payment found" : `${due.length} payments found`} />
      {due.map((payment) => (
        <Animated.View
          key={payment.key}
          exiting={FadeOut.duration(tokens.motion.fast)}
          layout={LinearTransition.duration(tokens.motion.base)}
          style={{ borderBottomWidth: 1, borderBottomColor: tokens.colors.divider, paddingVertical: tokens.space[4] }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space[3] }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText weight="medium" numberOfLines={1}>
                {payment.title}
              </AppText>
              <AppText variant="sm" tone="muted" style={{ marginTop: 2 }}>
                Usually every {payment.cadence}, expected {formatYmd(payment.nextOn, false)}. Did you pay it?
              </AppText>
            </View>
            <MoneyAmount value={formatCurrency(payment.amountMinor, currency)} tone="neutral" />
          </View>
          <View style={{ flexDirection: "row", gap: tokens.space[3], marginTop: tokens.space[3] }}>
            <Button label="Ignore" variant="secondary" size="md" style={{ flex: 1, width: undefined }} onPress={() => ignore(bookId, payment.key)} />
            <Button label="Log it" size="md" style={{ flex: 1, width: undefined }} onPress={() => log(payment)} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

/** Bar = this period; the upright mark = usual. Both on one scale across all categories. */
function CategoryComparison({ rows, money }: { rows: ReviewRow[]; money: (minor: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.spentMinor, r.usualMinor ?? 0)));
  return (
    <View style={{ marginTop: tokens.space[7] }}>
      <SectionHeader
        title="By category"
        action={
          rows[0].usualMinor === null ? null : (
            <AppText variant="caption" tone="muted">
              Mark shows usual
            </AppText>
          )
        }
      />
      {rows.map((row) => (
        <View
          key={row.categoryId}
          accessible
          accessibilityLabel={`This period, ${row.name}: ${money(row.spentMinor)}${row.usualMinor === null ? "" : `, usually ${money(row.usualMinor)}`}`}
          style={{ paddingVertical: tokens.space[3] }}
        >
          <View style={{ flexDirection: "row", gap: tokens.space[3] }}>
            <AppText style={{ flex: 1 }} numberOfLines={1}>
              {row.name}
            </AppText>
            <MoneyAmount value={money(row.spentMinor)} tone="neutral" />
          </View>
          <View style={{ height: 12, marginTop: tokens.space[2], justifyContent: "center" }}>
            <View style={{ height: 2, backgroundColor: tokens.colors.neutralSoft }} />
            <View style={{ position: "absolute", left: 0, width: `${(row.spentMinor / max) * 100}%`, height: 4, borderRadius: 2, backgroundColor: tokens.colors.foil }} />
            {row.usualMinor ? (
              <View style={{ position: "absolute", left: `${Math.min(99.4, (row.usualMinor / max) * 100)}%`, width: 2, height: 12, backgroundColor: tokens.colors.accent }} />
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

export default ReviewPanel;
