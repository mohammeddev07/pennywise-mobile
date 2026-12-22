import { withBookScope } from "@/features/books/ui/BookScope";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { tokens } from "@/shared/ui/theme/tokens";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { useCategoriesStore } from "@/features/categories/store";
import { useBooksStore } from "@/features/books/store";
import { useBudgetsStore } from "@/features/budgets/store";
import { useSettingsStore } from "@/features/settings/store";
import { AppText } from "@/shared/ui/components/AppText";
import { MoneyAmount } from "@/shared/ui/components/MoneyAmount";
import { FormField } from "@/shared/ui/components/FormField";
import { EmptyState } from "@/shared/ui/components/EmptyState";
import { Skeleton } from "@/shared/ui/components/Skeleton";
import { LinkButton } from "@/shared/ui/components/Button";
import { IconButton } from "@/shared/ui/components/IconButton";
import { ScreenHeader } from "@/shared/ui/components/ScreenHeader";
import { Container, useScreenPaddingX, useTabBarClearance } from "@/shared/ui/components/Screen";
import { formatCurrency } from "@/shared/utils/formatCurrency";
import type { CurrencyCode, TransactionType } from "@/shared/types/models";
import * as summaryApi from "@/shared/api/summary";
import { Icon } from "@/shared/ui/components/Icon";

function nowMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

type CategoryTile = {
  id: string;
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  type: TransactionType;
  spentCents: number | null;
  budgetCents: number;
  isGhost?: boolean;
};

/** One category on a line: what it is, how it stands against its budget, and the way to change either. */
function CategoryRow({ item, currency }: { item: CategoryTile; currency: CurrencyCode }) {
  const money = (minor: number) => formatCurrency(minor, currency, 0);
  const canBudget = item.type === "EXPENSE";
  const hasBudget = canBudget && item.budgetCents > 0;
  const spent = item.spentCents;
  const over = hasBudget && spent !== null && spent > item.budgetCents;
  const detail = !canBudget
    ? "Income"
    : spent === null
      ? "Spending unavailable"
      : hasBudget
        ? `${money(spent)} of ${money(item.budgetCents)}`
        : `${money(spent)} spent`;

  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: tokens.colors.divider }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space[3] }}>
        <HapticPressable
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${detail}`}
          onPress={() =>
            item.isGhost
              ? router.push("/modals/category-editor")
              : router.push({ pathname: "/modals/category-editor", params: { id: item.categoryId } })
          }
          pressScale={0.995}
          style={{ flex: 1, minHeight: 68, flexDirection: "row", alignItems: "center", gap: tokens.space[4] }}
        >
          <Icon name={item.icon as any} size={tokens.icon.nav} color={tokens.colors.muted} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText weight="medium" numberOfLines={1}>
              {item.name}
            </AppText>
            <AppText variant="sm" tone={over ? "danger" : "muted"} numberOfLines={1} style={{ marginTop: 2 }}>
              {detail}
            </AppText>
          </View>
          {canBudget ? null : <Icon name="chevron-forward" color={tokens.colors.muted} />}
        </HapticPressable>
        {canBudget ? (
          <LinkButton
            label={hasBudget ? "Edit budget" : "Set budget"}
            tone={hasBudget ? "muted" : "accent"}
            accessibilityLabel={`${hasBudget ? "Edit" : "Set"} ${item.name} budget`}
            onPress={() => router.push({ pathname: "/modals/budget-editor", params: { categoryId: item.categoryId } })}
          />
        ) : null}
      </View>
      {hasBudget && spent !== null ? <Meter progress={spent / item.budgetCents} over={over} style={{ marginBottom: tokens.space[4] }} /> : null}
    </View>
  );
}

function Meter({ progress, over, style }: { progress: number; over?: boolean; style?: object }) {
  return (
    <View style={[{ height: 3, borderRadius: 2, backgroundColor: tokens.colors.neutralSoft }, style]}>
      <View
        style={{ width: `${Math.round(Math.min(1, progress) * 100)}%`, height: 3, borderRadius: 2, backgroundColor: over ? tokens.colors.danger : tokens.colors.foil }}
      />
    </View>
  );
}

function CategoriesScreen() {
  const insets = useSafeAreaInsets();
  const paddingX = useScreenPaddingX();
  const tabClearance = useTabBarClearance();

  const categories = useCategoriesStore((s) => s.categories);
  const selectedBookId = useBooksStore((s) => s.selectedBookId);
  const books = useBooksStore((s) => s.books);
  const budgets = useBudgetsStore((s) => s.budgets);
  const primaryCurrency = useSettingsStore((s) => s.primaryCurrency);
  const month = useMemo(() => nowMonthKey(), []);

  const catsPersist = (useCategoriesStore as any).persist;
  const booksPersist = (useBooksStore as any).persist;
  const budgetsPersist = (useBudgetsStore as any).persist;

  const [catsHydrated, setCatsHydrated] = useState<boolean>(() => catsPersist?.hasHydrated?.() ?? true);
  const [booksHydrated, setBooksHydrated] = useState<boolean>(() => booksPersist?.hasHydrated?.() ?? true);
  const [budgetsHydrated, setBudgetsHydrated] = useState<boolean>(() => budgetsPersist?.hasHydrated?.() ?? true);
  const [hydrationError, setHydrationError] = useState(false);

  const [query, setQuery] = useState("");

  useEffect(() => {
    const unsubs: Array<() => void> = [];

    if (catsPersist?.onFinishHydration) {
      const unsub = catsPersist.onFinishHydration(() => setCatsHydrated(true));
      unsubs.push(unsub);
      if (catsPersist?.hasHydrated && !catsPersist.hasHydrated()) catsPersist?.rehydrate?.();
    }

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
      const catsReady = catsPersist?.hasHydrated ? catsPersist.hasHydrated() : true;
      const booksReady = booksPersist?.hasHydrated ? booksPersist.hasHydrated() : true;
      const budgetsReady = budgetsPersist?.hasHydrated ? budgetsPersist.hasHydrated() : true;
      if (!catsReady || !booksReady || !budgetsReady) {
        setHydrationError(true);
      }
    }, 3000);

    return () => {
      clearTimeout(timeoutId);
      for (const unsub of unsubs) unsub?.();
    };
  }, [booksPersist, budgetsPersist, catsPersist]);

  const retryHydration = () => {
    setHydrationError(false);
    setCatsHydrated(catsPersist?.hasHydrated?.() ?? true);
    setBooksHydrated(booksPersist?.hasHydrated?.() ?? true);
    setBudgetsHydrated(budgetsPersist?.hasHydrated?.() ?? true);
    catsPersist?.rehydrate?.();
    booksPersist?.rehydrate?.();
    budgetsPersist?.rehydrate?.();
  };

  const hydrated = catsHydrated && booksHydrated && budgetsHydrated;
  const summaryQuery = useQuery({
    queryKey: ["summary", selectedBookId, month],
    queryFn: () => summaryApi.getMonthlySummary(selectedBookId, month),
    enabled: Boolean(selectedBookId),
  });
  const currency =
    summaryQuery.data?.currencyCode ??
    books.find((book) => book.id === selectedBookId)?.currencyCode ??
    primaryCurrency;

  const tiles = useMemo<CategoryTile[]>(() => {
    const bookId = selectedBookId ?? "personal";

    const budgetByCat = new Map<string, number>();
    for (const b of budgets) {
      if ((b.bookId ?? "personal") !== bookId || b.month !== month) continue;
      const cat = String(b.categoryId ?? "");
      const cents = Number(b.amountMinor ?? 0) || 0;
      if (!cat) continue;
      budgetByCat.set(cat, cents);
    }

    const spentByCat = new Map<string, number>();
    for (const item of summaryQuery.data?.byCategory ?? []) {
      if (item.type !== "EXPENSE") continue;
      spentByCat.set(item.categoryId, item.totalMinor);
    }

    const out: CategoryTile[] = categories
      .filter((category) => category.bookId === bookId)
      .map((c) => ({
      id: c.id,
      categoryId: c.id,
      name: c.name,
      icon: c.icon,
      color: c.color,
      type: c.type,
      spentCents: c.type === "EXPENSE" && summaryQuery.data ? (spentByCat.get(c.id) ?? 0) : null,
      budgetCents: budgetByCat.get(c.id) ?? 0,
      }));

    const addGhost = (categoryId: string, name: string, color = tokens.colors.muted) => {
      if (out.some((x) => x.name === name)) return;
      out.unshift({
        id: `ghost_${categoryId}`,
        categoryId,
        name,
        icon: "pricetag-outline",
        color,
        type: "EXPENSE",
        spentCents: summaryQuery.data ? (spentByCat.get(categoryId) ?? 0) : null,
        budgetCents: budgetByCat.get(categoryId) ?? 0,
        isGhost: true,
      });
    };

    for (const categoryId of new Set([...spentByCat.keys(), ...budgetByCat.keys()])) {
      const budget = budgets.find(
        (b) => b.bookId === bookId && b.month === month && b.categoryId === categoryId,
      );
      addGhost(categoryId, budget?.categoryName ?? "Uncategorized");
    }

    const q = query.trim().toLowerCase();
    const filtered = q ? out.filter((t) => t.name.toLowerCase().includes(q)) : out;

    return filtered.sort((a, b) => a.name.localeCompare(b.name));
  }, [budgets, categories, month, query, selectedBookId, summaryQuery.data]);

  const totalBudgetCents = budgets
    .filter((budget) => budget.bookId === selectedBookId && budget.month === month)
    .reduce((sum, budget) => sum + budget.amountMinor, 0);
  const totalSpentCents = summaryQuery.data?.expenseTotalMinor ?? null;
  const remainingCents = totalSpentCents === null ? null : totalBudgetCents - totalSpentCents;
  const budgetProgress = totalSpentCents !== null && totalBudgetCents > 0 ? totalSpentCents / totalBudgetCents : 0;

  return (
    <View className="flex-1 bg-app" style={{ paddingTop: insets.top + 12 }}>
      <Container width="content" style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: paddingX }}>
          <ScreenHeader
            title="Categories"
            left={
              <IconButton
                icon="chevron-back"
                accessibilityLabel="Back"
                onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/settings"))}
              />
            }
            right={
              <IconButton
                icon="add"
                tone="soft"
                accessibilityLabel="New category"
                onPress={() => router.push("/modals/category-editor")}
              />
            }
          />

          <View style={{ marginTop: tokens.space[6] }}>
            <AppText variant="sm" tone="muted">
              Budget this month
            </AppText>
            <MoneyAmount value={formatCurrency(totalBudgetCents, currency)} tone="neutral" size="amount" style={{ marginTop: tokens.space[1] }} />
            {totalSpentCents === null || remainingCents === null ? (
              summaryQuery.isError ? <LinkButton label="Retry monthly totals" onPress={() => void summaryQuery.refetch()} /> : null
            ) : (
              <>
                <Meter progress={budgetProgress} over={budgetProgress > 1} style={{ marginTop: tokens.space[4] }} />
                <AppText variant="sm" tone="muted" style={{ marginTop: tokens.space[2] }}>
                  {formatCurrency(totalSpentCents, currency)} spent, {formatCurrency(Math.abs(remainingCents), currency)} {remainingCents < 0 ? "over" : "left"}
                </AppText>
              </>
            )}
          </View>

          <FormField
            value={query}
            onChangeText={setQuery}
            placeholder="Search categories..."
            autoCorrect={false}
            autoCapitalize="none"
            pill
            leftIcon={<Icon name="search" size={tokens.icon.row} color={tokens.colors.muted} />}
            containerStyle={{ marginTop: tokens.space[5] }}
          />
        </View>

        <View className="flex-1 mt-4" style={{ paddingHorizontal: paddingX }}>
          {hydrationError ? (
            <View className="flex-1 justify-center">
              <EmptyState
                title="Couldn’t load categories"
                message="Retry to refresh category and budget data."
                actionLabel="Retry"
                onAction={retryHydration}
                className="px-0"
              />
            </View>
          ) : !hydrated ? (
            <View style={{ gap: tokens.space[3] }}>
              <Skeleton height={68} />
              <Skeleton height={68} />
              <Skeleton height={68} />
            </View>
          ) : tiles.length === 0 ? (
            <View className="flex-1 justify-center">
              <EmptyState
                title={query.trim().length ? "No categories found" : "No categories yet"}
                message={
                  query.trim().length
                    ? "Try a different search term."
                    : "Create your first category to start organizing spending."
                }
                actionLabel="Create category"
                onAction={() => router.push("/modals/category-editor")}
                className="px-0"
              />
            </View>
          ) : (
            <FlashList
              data={tiles}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <CategoryRow item={item} currency={currency as CurrencyCode} />}
              contentContainerStyle={{ paddingBottom: tabClearance, paddingTop: 4 }}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </Container>
    </View>
  );
}

export default withBookScope(CategoriesScreen);
