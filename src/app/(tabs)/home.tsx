import { withBookScope } from "@/features/books/ui/BookScope";
import { BookSwitcherPill } from "@/features/books/ui/BookSwitcherPill";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

import { tokens } from "@/shared/ui/theme/tokens";
import { Screen, useScreenPaddingX } from "@/shared/ui/components/Screen";
import { Card } from "@/shared/ui/components/Card";
import { AppText } from "@/shared/ui/components/AppText";
import { EmptyState } from "@/shared/ui/components/EmptyState";
import { Skeleton } from "@/shared/ui/components/Skeleton";
import { TransactionRow } from "@/shared/ui/components/TransactionRow";
import { SectionHeader } from "@/shared/ui/components/SectionHeader";
import { HeroAmount, MoneyAmount } from "@/shared/ui/components/MoneyAmount";
import { LinkButton } from "@/shared/ui/components/Button";
import { Avatar } from "@/shared/ui/components/Avatar";
import { BudgetCarousel } from "@/features/home/ui/BudgetCarousel";
import { Seal } from "@/features/home/ui/Seal";
import { WeekTally, type TallyDay } from "@/features/home/ui/WeekTally";
import { ThemeToggle } from "@/features/settings/ui/ThemeToggle";

import { useAuthStore } from "@/features/auth/store";
import { useBooksStore } from "@/features/books/store";
import { useWindowAnalysis, useRecentTransactions } from "@/features/transactions/queries";
import { addDaysYmd, todayInTimeZone } from "@/shared/utils/ledgerDate";
import { useBudgetsStore } from "@/features/budgets/store";
import { useSettingsStore } from "@/features/settings/store";
import * as summaryApi from "@/shared/api/summary";
import { currencySymbol, formatCurrency, formatCurrencyDigits } from "@/shared/utils/formatCurrency";
import { balanceColor } from "@/shared/ui/theme/money";
import { useUndoToastStore } from "@/shared/ui/state/useUndoToastStore";
import { useCountUp } from "@/shared/ui/utils/useCountUp";
import { markLaunch } from "@/shared/launchTiming";
import { useHomeSnapshot, useSaveHomeSnapshot } from "@/features/home-snapshot/useHomeSnapshot";

function nowMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function FlowStat({ kind, label, value }: { kind: "INCOME" | "EXPENSE"; label: string; value: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <AppText variant="sm" tone="muted" numberOfLines={1}>
        {label}
      </AppText>
      <MoneyAmount value={value} {...(kind === "INCOME" ? { kind } : { tone: "neutral" as const })} size="lg" style={{ marginTop: 2 }} />
    </View>
  );
}

/** How much of this month's income is already spent - one bar, one sentence. */
function SpendShare({ spent, income }: { spent: number; income: number }) {
  const share = spent / income;
  const over = share > 1;
  const color = over ? tokens.colors.danger : share > 0.8 ? tokens.colors.warning : tokens.colors.accent;
  return (
    <View style={{ marginTop: tokens.space[4] }}>
      <View style={{ height: 3, borderRadius: tokens.radii.pill, backgroundColor: tokens.colors.neutralSoft, overflow: "hidden" }}>
        <View style={{ width: `${Math.min(100, Math.round(share * 100))}%`, height: 3, borderRadius: tokens.radii.pill, backgroundColor: color }} />
      </View>
      <AppText variant="caption" tone="muted" style={{ marginTop: tokens.space[2] }}>
        {over ? `Spent ${Math.round((share - 1) * 100)}% more than you earned this month` : `${Math.round(share * 100)}% of this month's income spent`}
      </AppText>
    </View>
  );
}

function Home() {
  const router = useRouter();
  const paddingX = useScreenPaddingX();

  const user = useAuthStore((s) => s.user);
  const selectedBookId = useBooksStore((s) => s.selectedBookId);
  const books = useBooksStore((s) => s.books);
  const ensureBook = useBooksStore((s) => s.ensureBook);
  const budgets = useBudgetsStore((s) => s.budgets);
  const primaryCurrency = useSettingsStore((s) => s.primaryCurrency);
  const savedName = useSettingsStore((s) => s.displayName);
  const avatarSeed = useSettingsStore((s) => s.avatarSeed);
  const shuffleAvatar = useSettingsStore((s) => s.shuffleAvatar);
  const showError = useUndoToastStore((s) => s.showError);
  const [isRestoringBook, setIsRestoringBook] = useState(false);

  const booksPersist = (useBooksStore as any).persist;
  const budgetsPersist = (useBudgetsStore as any).persist;

  const [booksHydrated, setBooksHydrated] = useState<boolean>(() => booksPersist?.hasHydrated?.() ?? true);
  const [budgetsHydrated, setBudgetsHydrated] = useState<boolean>(() => budgetsPersist?.hasHydrated?.() ?? true);
  const [hydrationError, setHydrationError] = useState(false);

  useEffect(() => {
    const unsubs: Array<() => void> = [];
    if (booksPersist?.onFinishHydration) {
      const unsub = booksPersist.onFinishHydration(() => setBooksHydrated(true));
      unsubs.push(unsub);
      if (booksPersist?.hasHydrated && !booksPersist.hasHydrated()) booksPersist?.rehydrate?.();
    }
    if (budgetsPersist?.onFinishHydration) {
      const unsub = budgetsPersist.onFinishHydration(() => setBudgetsHydrated(true));
      unsubs.push(unsub);
      if (budgetsPersist?.hasHydrated && !budgetsPersist.hasHydrated()) budgetsPersist?.rehydrate?.();
    }
    const timeoutId = setTimeout(() => {
      const booksReady = booksPersist?.hasHydrated ? booksPersist.hasHydrated() : true;
      const budgetsReady = budgetsPersist?.hasHydrated ? budgetsPersist.hasHydrated() : true;
      if (!booksReady || !budgetsReady) setHydrationError(true);
    }, 3000);
    return () => {
      clearTimeout(timeoutId);
      for (const unsub of unsubs) unsub?.();
    };
  }, [booksPersist, budgetsPersist]);

  const isHydrated = booksHydrated && budgetsHydrated;
  const selectedBookName = useMemo(
    () => books.find((b) => b.id === selectedBookId)?.name ?? "Personal",
    [books, selectedBookId]
  );
  const selectedBook = useMemo(() => books.find((b) => b.id === selectedBookId) ?? null, [books, selectedBookId]);
  const currentMonth = useMemo(() => nowMonthKey(), []);
  const monthShort = useMemo(() => format(new Date(), "MMM"), []);
  const displayName = useMemo(() => {
    if (savedName) return savedName;
    const name = user?.email?.split("@")[0]?.trim();
    return name ? name.slice(0, 1).toUpperCase() + name.slice(1) : selectedBookName;
  }, [savedName, selectedBookName, user?.email]);

  // Last seven days of spending, from the server's per-day totals. Days with no activity
  // render as an empty column rather than being skipped, so the shape of the week stays honest.
  const weekWindow = useMemo(() => {
    const end = todayInTimeZone(selectedBook?.timezone);
    return { startDate: addDaysYmd(end, -6), endDate: end };
  }, [selectedBook?.timezone]);

  // The last data seen for exactly this account, book, month and week paints at once;
  // the queries still refetch it, and keep it on screen if the server is slow or down.
  const snapshotContext = {
    accountId: user?.id ?? "",
    bookId: selectedBookId,
    month: currentMonth,
    weekStart: weekWindow.startDate,
    weekEnd: weekWindow.endDate,
  };
  const snap = useHomeSnapshot(snapshotContext);

  const balanceQuery = useQuery({
    queryKey: ["balance", selectedBookId],
    queryFn: () => summaryApi.getBalance(selectedBookId),
    initialData: snap?.balance,
    initialDataUpdatedAt: snap?.savedAt,
    enabled: Boolean(selectedBookId),
  });

  const summaryQuery = useQuery({
    queryKey: ["summary", selectedBookId, currentMonth],
    queryFn: () => summaryApi.getMonthlySummary(selectedBookId, currentMonth),
    initialData: snap?.summary,
    initialDataUpdatedAt: snap?.savedAt,
    enabled: Boolean(selectedBookId),
  });

  const weekQuery = useWindowAnalysis(weekWindow, "DAY", undefined, snap && { data: snap.weekAnalysis, updatedAt: snap.savedAt });
  const week = useMemo<TallyDay[]>(() => {
    const byDay = new Map((weekQuery.data?.buckets ?? []).map((b) => [b.key, b]));
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDaysYmd(weekWindow.startDate, i);
      return { day, count: byDay.get(day)?.count ?? 0, spentMinor: byDay.get(day)?.expenseTotalMinor ?? 0 };
    });
  }, [weekQuery.data, weekWindow]);
  const weekEntries = week.reduce((sum, d) => sum + d.count, 0);
  const countedToday = useCountUp(weekQuery.data ? week[6].spentMinor : undefined);

  const budgetItems = useMemo(() => {
    const apiItems =
      summaryQuery.data?.byCategory
        .filter((item) => item.type === "EXPENSE" && (item.budgetMinor ?? 0) > 0)
        .map((item) => ({
          categoryId: item.categoryId,
          categoryName: item.categoryName,
          budgetMinor: item.budgetMinor ?? 0,
          spentMinor: item.totalMinor,
        })) ?? [];
    if (apiItems.length > 0)
      return apiItems.sort(
        (a, b) => b.spentMinor / Math.max(1, b.budgetMinor) - a.spentMinor / Math.max(1, a.budgetMinor)
      );

    return budgets
      .filter((b) => b.bookId === selectedBookId && b.month === currentMonth)
      .map((b) => ({
        categoryId: b.categoryId,
        categoryName: b.categoryName,
        budgetMinor: b.amountMinor,
        spentMinor: b.spentMinor,
      }))
      .sort((a, b) => b.spentMinor / Math.max(1, b.budgetMinor) - a.spentMinor / Math.max(1, a.budgetMinor));
  }, [budgets, currentMonth, selectedBookId, summaryQuery.data?.byCategory]);

  const recentQuery = useRecentTransactions(4, undefined, snap && { data: snap.recent, updatedAt: snap.savedAt });
  const recentTransactions = recentQuery.data ?? [];

  useSaveHomeSnapshot(snapshotContext, {
    balance: balanceQuery.data,
    summary: summaryQuery.data,
    weekAnalysis: weekQuery.data,
    recent: recentQuery.data,
  });

  const retryHydration = () => {
    setHydrationError(false);
    setBooksHydrated(booksPersist?.hasHydrated?.() ?? true);
    setBudgetsHydrated(budgetsPersist?.hasHydrated?.() ?? true);
    booksPersist?.rehydrate?.();
    budgetsPersist?.rehydrate?.();
  };

  const restoreBook = async () => {
    if (isRestoringBook) return;
    setIsRestoringBook(true);
    try {
      await ensureBook({ name: "Personal", currencyCode: primaryCurrency, openingBalanceMinor: 0 });
    } catch (error) {
      showError(error, "Couldn’t restore your cash book.");
    } finally {
      setIsRestoringBook(false);
    }
  };

  const dashboardCurrency =
    balanceQuery.data?.currencyCode ??
    summaryQuery.data?.currencyCode ??
    selectedBook?.currencyCode ??
    primaryCurrency;
  const incomeMinor = summaryQuery.data?.incomeTotalMinor;
  const expenseMinor = summaryQuery.data?.expenseTotalMinor;
  const balanceMinor = balanceQuery.data?.balanceMinor;

  // The balance counts up when it first lands and again when a save changes
  // it - never on a plain re-render, so returning to the tab is silent.
  const countedBalance = useCountUp(balanceMinor);

  useEffect(() => { if (balanceQuery.isFetched) markLaunch("home: balance settled"); }, [balanceQuery.isFetched]);
  useEffect(() => { if (summaryQuery.isFetched) markLaunch("home: summary settled"); }, [summaryQuery.isFetched]);
  useEffect(() => { if (weekQuery.isFetched) markLaunch("home: week settled"); }, [weekQuery.isFetched]);
  useEffect(() => { if (recentQuery.isFetched) markLaunch("home: recent settled"); }, [recentQuery.isFetched]);
  const hasBalance = balanceMinor !== undefined;
  useEffect(() => { if (hasBalance) markLaunch("home: first render with data"); }, [hasBalance]);

  return (
    <Screen scroll bottom="tab">
      {/* Greeting */}
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Avatar seed={avatarSeed} size={44} onShuffle={shuffleAvatar} />
        <View style={{ flex: 1, marginLeft: tokens.space[3] }}>
          <AppText variant="sm" tone="muted">
            {greeting()}
          </AppText>
          <AppText variant="xl" numberOfLines={1}>
            {displayName}
          </AppText>
        </View>
        <ThemeToggle />
      </View>

      <BookSwitcherPill />

      {hydrationError ? (
        <View style={{ marginTop: tokens.space[7] }}>
          <EmptyState
            title="Couldn’t load dashboard"
            message="Retry to reload books, transactions, and budgets."
            actionLabel="Retry"
            onAction={retryHydration}
            tone="danger"
          />
        </View>
      ) : !isHydrated ? (
        <View style={{ marginTop: tokens.space[7], gap: tokens.space[4] }}>
          <Skeleton height={96} borderRadius={16} />
          <Skeleton height={180} borderRadius={20} />
          <Skeleton height={200} borderRadius={20} />
        </View>
      ) : !selectedBookId ? (
        <View style={{ marginTop: tokens.space[8] }}>
          <EmptyState
            title="Cash book unavailable"
            message="Your account is signed in, but its cash book could not be restored."
            actionLabel={isRestoringBook ? "Retrying…" : "Retry setup"}
            onAction={() => {
              void restoreBook();
            }}
            tone="danger"
          />
        </View>
      ) : (
        <>
          {/* Balance - the single strongest element on the screen. */}
          <View style={{ marginTop: tokens.space[5] }}>
            {balanceQuery.isPending ? (
              <Skeleton height={196} />
            ) : balanceMinor === undefined ? (
              <Card variant="surface" padding={20}>
                <EmptyState
                  title="Couldn’t load balance"
                  message="The balance stays hidden until it can be verified with the server."
                  actionLabel="Retry"
                  tone="danger"
                  onAction={() => {
                    void balanceQuery.refetch();
                    void summaryQuery.refetch();
                  }}
                />
              </Card>
            ) : (
              <Animated.View entering={FadeIn.duration(tokens.motion.base)}>
                {/* A long amount reaches the seal, so it steps back to stay readable. */}
                <View
                  pointerEvents="none"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={{ position: "absolute", right: -56, top: -16, opacity: week[6].spentMinor >= 100_000 ? 0.25 : 0.8 }}
                >
                  {weekQuery.data ? <Seal entries={weekEntries} color={tokens.colors.foil} /> : null}
                </View>
                <AppText variant="sm" tone="muted">
                  Spent today
                </AppText>
                <View style={{ marginTop: tokens.space[1] }}>
                  {/* The label states the settled figure, so a screen reader never reads a mid-count number. */}
                  <HeroAmount
                    value={formatCurrencyDigits(countedToday, dashboardCurrency)}
                    symbol={currencySymbol(dashboardCurrency)}
                    size={52}
                    accessibilityLabel={`Spent today ${formatCurrency(week[6].spentMinor, dashboardCurrency)}`}
                  />
                </View>
                <AppText variant="sm" tone="muted" style={{ marginTop: tokens.space[5] }}>
                  Balance
                </AppText>
                <View accessible accessibilityLabel={`Total balance ${formatCurrency(balanceMinor, dashboardCurrency)}`}>
                  <MoneyAmount value={formatCurrency(Math.round(countedBalance), dashboardCurrency)} tone="neutral" size="xl" color={balanceColor(balanceMinor)} style={{ marginTop: 2 }} />
                </View>
              </Animated.View>
            )}
          </View>

          <View style={{ marginTop: tokens.space[7] }}>
            {weekQuery.data ? <WeekTally days={week} money={(minor) => formatCurrency(minor, dashboardCurrency)} /> : weekQuery.isPending ? <Skeleton height={96} /> : null}
          </View>

          {/* This month */}
          {incomeMinor === undefined || expenseMinor === undefined ? (
            summaryQuery.isPending ? <Skeleton height={64} style={{ marginTop: tokens.space[7] }} /> : null
          ) : (
            <View style={{ marginTop: tokens.space[7] }}>
              <View style={{ flexDirection: "row", gap: tokens.space[4] }}>
                <FlowStat kind="EXPENSE" label={`Spent in ${monthShort}`} value={formatCurrency(expenseMinor, dashboardCurrency)} />
                <FlowStat kind="INCOME" label={`Income in ${monthShort}`} value={formatCurrency(incomeMinor, dashboardCurrency)} />
              </View>
              {incomeMinor > 0 ? <SpendShare spent={expenseMinor} income={incomeMinor} /> : null}
            </View>
          )}

          {/* Budgets */}
          {budgetItems.length > 0 ? (
            <View style={{ marginTop: tokens.space[7] }}>
              <SectionHeader title="Budgets" action={<LinkButton label="Manage" onPress={() => router.push("/(tabs)/categories")} />} />
              <BudgetCarousel items={budgetItems.slice(0, 6)} money={(minor) => formatCurrency(minor, dashboardCurrency)} inset={paddingX} />
            </View>
          ) : null}

          {/* Recent activity */}
          <View style={{ marginTop: tokens.space[7] }}>
            <SectionHeader
              title="Recent"
              action={
                <LinkButton label="View all" onPress={() => router.push("/(tabs)/transactions")} />
              }
            />

            {recentTransactions.length === 0 ? (
              <View style={{ marginTop: tokens.space[6] }}>
                <EmptyState
                  iconName="receipt-outline"
                  title="No transactions yet"
                  message="Your transactions will appear here."
                  actionLabel="Add transaction"
                  onAction={() => router.push("/modals/add-transaction")}
                />
              </View>
            ) : (
              <View style={{ marginTop: tokens.space[1] }}>
                {recentTransactions.map((tx, index) => (
                  <View key={tx.id}>
                    <TransactionRow item={tx} enableActions={false} embedded />
                    {index !== recentTransactions.length - 1 ? (
                      <View style={{ height: 1, backgroundColor: tokens.colors.divider }} />
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </View>

        </>
      )}
    </Screen>
  );
}

export default withBookScope(Home);
