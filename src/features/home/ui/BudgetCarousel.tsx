import { View, useWindowDimensions } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { AppText } from "@/shared/ui/components/AppText";
import { Card } from "@/shared/ui/components/Card";
import { MoneyAmount } from "@/shared/ui/components/MoneyAmount";
import { tokens } from "@/shared/ui/theme/tokens";

export type BudgetItem = { categoryId: string; categoryName: string; spentMinor: number; budgetMinor: number };

const GAP = 12;

/** Neighbours sit slightly back and out of focus, and the row leans with the speed of the swipe. */
export function BudgetCarousel({ items, money, inset }: { items: BudgetItem[]; money: (minor: number) => string; inset: number }) {
  const { width } = useWindowDimensions();
  const card = Math.min(280, Math.round(width * 0.66));
  const x = useSharedValue(0);
  const tilt = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      const moved = e.contentOffset.x - x.value;
      x.value = e.contentOffset.x;
      tilt.value = withTiming(Math.max(-5, Math.min(5, moved * 0.35)), { duration: 90 });
    },
    onMomentumEnd: () => {
      tilt.value = withTiming(0, { duration: 220 });
    },
    onEndDrag: () => {
      tilt.value = withTiming(0, { duration: 320 });
    },
  });

  return (
    <Animated.ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      decelerationRate="fast"
      snapToInterval={card + GAP}
      style={{ marginHorizontal: -inset }}
      contentContainerStyle={{ gap: GAP, paddingHorizontal: inset, paddingTop: tokens.space[3] }}
    >
      {items.map((item, index) => (
        <BudgetCard key={item.categoryId} item={item} index={index} width={card} x={x} tilt={tilt} money={money} />
      ))}
    </Animated.ScrollView>
  );
}

function BudgetCard({ item, index, width, x, tilt, money }: { item: BudgetItem; index: number; width: number; x: SharedValue<number>; tilt: SharedValue<number>; money: (minor: number) => string }) {
  const reduceMotion = useReducedMotion();
  const style = useAnimatedStyle(() => {
    if (reduceMotion) return {};
    const away = x.value / (width + GAP) - index;
    return {
      filter: [{ blur: interpolate(Math.abs(away), [0.15, 1], [0, 2], Extrapolation.CLAMP) }],
      opacity: interpolate(away, [-1, 0, 1], [0.7, 1, 0.5], Extrapolation.CLAMP),
      transform: [
        { perspective: 700 },
        { scale: interpolate(away, [-1, 0, 1], [0.95, 1, 0.92], Extrapolation.CLAMP) },
        { rotateY: `${tilt.value}deg` },
      ],
    };
  });
  const left = item.budgetMinor - item.spentMinor;
  const over = left < 0;

  return (
    <Animated.View style={[{ width }, style]}>
      <Card padding={16}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.space[2] }}>
          <AppText weight="medium" numberOfLines={1} style={{ flex: 1 }}>
            {item.categoryName}
          </AppText>
          <AppText variant="sm" tone={over ? "danger" : "muted"}>
            {money(Math.abs(left))} {over ? "over" : "left"}
          </AppText>
        </View>
        <View style={{ height: 3, marginVertical: tokens.space[4], borderRadius: 2, backgroundColor: tokens.colors.neutralSoft }}>
          <View
            style={{
              width: `${Math.min(100, Math.round((item.spentMinor / Math.max(1, item.budgetMinor)) * 100))}%`,
              height: 3,
              borderRadius: 2,
              backgroundColor: over ? tokens.colors.danger : tokens.colors.accent,
            }}
          />
        </View>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.space[1] }}>
          <MoneyAmount value={money(item.spentMinor)} tone="neutral" />
          <AppText variant="sm" tone="muted">
            of {money(item.budgetMinor)}
          </AppText>
        </View>
      </Card>
    </Animated.View>
  );
}

export default BudgetCarousel;
