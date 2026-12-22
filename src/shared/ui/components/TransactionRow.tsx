import { useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import ReanimatedSwipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { format, isSameDay, parseISO, subDays } from "date-fns";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";

import { tokens } from "@/shared/ui/theme/tokens";
import type { Transaction } from "@/features/transactions/model";
import { useBookCurrency } from "@/features/books/useBookCurrency";
import { deleteTransaction, duplicateTransaction } from "@/features/transactions/actions";
import { alertCompat, confirmDestructive } from "@/shared/ui/utils/confirm";
import { useCategoriesStore } from "@/features/categories/store";
import { useUndoToastStore } from "@/shared/ui/state/useUndoToastStore";
import { Card } from "@/shared/ui/components/Card";
import { AppText } from "@/shared/ui/components/AppText";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { CategoryIcon } from "@/shared/ui/components/CategoryIcon";
import { MoneyAmount } from "@/shared/ui/components/MoneyAmount";
import { formatCurrency } from "@/shared/utils/formatCurrency";
import { Icon, type IconName } from "@/shared/ui/components/Icon";

function safeDate(iso: string) {
  try {
    const d = parseISO(iso);
    if (Number.isNaN(d.getTime())) return null;
    return d;
  } catch {
    return null;
  }
}

function whenLabel(iso: string) {
  const d = safeDate(iso);
  if (!d) return "Unknown";
  const now = new Date();
  if (isSameDay(d, now)) return "Today";
  if (isSameDay(d, subDays(now, 1))) return "Yesterday";
  return format(d, "MMM d");
}

function timeLabel(iso: string) {
  const d = safeDate(iso);
  if (!d) return "";
  return format(d, "h:mm a");
}

/**
 * One transaction, one row.
 *
 * `embedded` is the default shape in a grouped list: no card, no chevron, just
 * the row - grouping is done with dividers and section headers instead of
 * wrapping every item in its own container.
 */
export function TransactionRow({
  item,
  enableActions = true,
  embedded = false,
  /** Hide the day when the row already sits under a day header. */
  showDay = true,
}: {
  item: Transaction;
  enableActions?: boolean;
  embedded?: boolean;
  showDay?: boolean;
}) {
  const router = useRouter();

  const showError = useUndoToastStore((s) => s.showError);
  const currency = useBookCurrency(item.bookId);
  const isIncome = item.type === "INCOME";

  const category = useCategoriesStore((s) => s.categories.find((c) => c.id === item.categoryId));
  const tileIcon = category?.icon ?? (isIncome ? "arrow-down" : "arrow-up");

  const primary = (item.title || "").trim() || (item.categoryName || "").trim() || "Transaction";
  const categoryLabel = (item.categoryName || "Uncategorized").trim() || "Uncategorized";

  const meta = [categoryLabel, showDay ? whenLabel(item.occurredOn || item.occurredAt) : null, timeLabel(item.occurredAt)]
    .filter(Boolean)
    .join(" · ");

  // A deleted row folds shut while the server confirms, and reopens if that fails.
  const open = useSharedValue(1);
  const height = useSharedValue(0);
  const swipe = useRef<SwipeableMethods>(null);
  const swiped = useRef(false);
  useEffect(() => {
    // Lists recycle rows: a new transaction must never inherit a folded or swiped one.
    open.value = 1;
    swiped.current = false;
    swipe.current?.reset?.();
  }, [item.id, open]);
  const fold = useAnimatedStyle(() => ({
    opacity: open.value,
    maxHeight: open.value === 1 ? 1000 : height.value * open.value,
    overflow: "hidden" as const,
  }));

  const onDelete = () => {
    confirmDestructive("Delete transaction?", "This action cannot be undone.", async () => {
      open.value = withTiming(0, { duration: tokens.motion.slow });
      try {
        await deleteTransaction(item);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      } catch (error) {
        open.value = withTiming(1, { duration: tokens.motion.base });
        swipe.current?.close?.();
        showError(error, "Could not delete transaction.");
      }
    });
  };

  const onDuplicate = () => {
    duplicateTransaction(item)
      .then((copy) => {
        if (copy) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      })
      .catch((error) => showError(error, "Could not duplicate transaction."));
  };

  const openActions = () => {
    if (!enableActions) return;
    alertCompat("Transaction actions", primary, [
      { text: "Duplicate", onPress: onDuplicate },
      { text: "Delete", style: "destructive", onPress: onDelete },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const row = (
    <HapticPressable
      onPress={() => {
        // The end of a swipe, or a tap on a row showing its actions, is not a request for details.
        if (swiped.current) return swipe.current?.close?.();
        router.push({ pathname: "/modals/transaction-details", params: { id: item.id, bookId: item.bookId } });
      }}
      onLongPress={openActions}
      // Opening the detail screen is a read - silent. The write it may lead to
      // fires its own confirmation.
      haptic="none"
      pressScale={0.995}
      pressOpacity={1}
      accessibilityRole="button"
      accessibilityLabel={`${primary}, ${isIncome ? "income" : "expense"} ${formatCurrency(item.amountMinor, currency)}, ${meta}`}
      android_ripple={{ color: tokens.colors.ripple }}
      style={{
        minHeight: tokens.layout.listRowHeight,
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: tokens.space[3],
        paddingHorizontal: embedded ? 0 : tokens.space[4],
      }}
    >
      <CategoryIcon icon={tileIcon} size={36} />

      <View style={{ flex: 1, marginLeft: tokens.space[3], paddingRight: tokens.space[3] }}>
        <AppText variant="base" weight="medium" numberOfLines={1}>
          {primary}
        </AppText>
        <AppText variant="sm" tone="muted" numberOfLines={1} style={{ marginTop: 2 }}>
          {meta}
        </AppText>
      </View>

      <MoneyAmount value={formatCurrency(item.amountMinor, currency)} kind={item.type} size="base" weight="bold" />
    </HapticPressable>
  );

  if (embedded && !enableActions) return row;
  if (embedded)
    return (
      <Animated.View
        onLayout={(e) => {
          if (open.value === 1) height.value = e.nativeEvent.layout.height;
        }}
        style={fold}
      >
        <ReanimatedSwipeable
          ref={swipe}
          friction={1.6}
          onSwipeableOpenStartDrag={() => {
            swiped.current = true;
          }}
          onSwipeableClose={() => {
            swiped.current = false;
          }}
          overshootFriction={6}
          rightThreshold={36}
          renderRightActions={(_progress, drag) => (
            <SwipeActions drag={drag}>
              <SwipeAction icon="copy-outline" label={`Duplicate ${primary}`} color={tokens.colors.text} background={tokens.colors.surfaceAlt} onPress={() => { swipe.current?.close?.(); onDuplicate(); }} />
              <SwipeAction icon="trash-outline" label={`Delete ${primary}`} color={tokens.colors.danger} background={tokens.colors.redSoft} onPress={onDelete} />
            </SwipeActions>
          )}
        >
          <View style={{ backgroundColor: tokens.colors.app }}>{row}</View>
        </ReanimatedSwipeable>
      </Animated.View>
    );

  return (
    <Card variant="surface" padding={0} style={{ overflow: "hidden" }}>
      {row}
    </Card>
  );
}

const ACTIONS_WIDTH = 136;

/** Fills the gap behind the row: the buttons stretch when it is pulled past them. */
function SwipeActions({ drag, children }: { drag?: SharedValue<number>; children: ReactNode }) {
  const stretch = useAnimatedStyle(() => ({ width: Math.max(ACTIONS_WIDTH, -(drag?.value ?? 0)) }));
  return (
    // The outer width is fixed because the swipe measures it to decide where to rest.
    <View style={{ width: ACTIONS_WIDTH }}>
      <Animated.View style={[{ position: "absolute", top: 0, right: 0, bottom: 0, flexDirection: "row" }, stretch]}>{children}</Animated.View>
    </View>
  );
}

function SwipeAction({ icon, label, color, background, onPress }: { icon: IconName; label: string; color: string; background: string; onPress: () => void }) {
  return (
    <HapticPressable
      onPress={onPress}
      pressScale={1}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ flex: 1, height: "100%", alignItems: "center", justifyContent: "center", backgroundColor: background }}
    >
      <Icon name={icon} color={color} />
    </HapticPressable>
  );
}

export default TransactionRow;
