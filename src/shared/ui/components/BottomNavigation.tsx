import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, interpolate, Extrapolation, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { useResolvedAppearance } from "@/shared/ui/theme/appearance";
import { tokens } from "@/shared/ui/theme/tokens";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { AppText } from "@/shared/ui/components/AppText";
import { useInkStore } from "@/shared/ui/state/useInkStore";
import { useDuePayments } from "@/features/review/useDuePayments";
import { Icon } from "./Icon";

/**
 * The app's only bottom navigation: words on the page background, flush with
 * the bottom edge, under a hairline that carries a platinum marker. Screens
 * must never render their own.
 *
 * The marker and labels move on the UI thread from the moment of touch, so the
 * bar answers at once even while the next screen is still being built.
 */

const ADD_WIDTH = 72;
const MARK_WIDTH = 28;
const EDGE = tokens.space[2];

const LABELS: Record<string, string> = {
  home: "Home",
  transactions: "Activity",
  analytics: "Review",
  categories: "Categories",
  settings: "Profile",
};

/**
 * Tabs the bar shows, in order. `categories` is a registered route but not a
 * bar slot: a six-item bar left no room for the center action, and the screen
 * is reached from Profile > Manage categories instead. Nothing is unreachable.
 */
const VISIBLE_TABS = ["home", "transactions", "analytics", "settings"];

/** The add button. Its press floods the screen from the button, and the amount screen opens under it. */
function AddButton({ onPrepare, onPress }: { onPrepare: () => void; onPress: () => void }) {
  const spill = useInkStore((s) => s.spill);
  const face = useRef<View>(null);
  const size = tokens.layout.fabSize;

  const open = () => {
    if (!face.current?.measure) return onPress();
    // Built while the ink spreads, so there is something to show the moment it covers.
    onPrepare();
    face.current.measure((_x, _y, w, h, x, y) => spill({ x: x + w / 2, y: y + h / 2, color: tokens.colors.app, onCover: onPress }));
  };

  return (
    <HapticPressable
      // Silent: opening a screen is a read. The write it leads to is what
      // gets the haptic.
      haptic="none"
      pressScale={0.9}
      pressOpacity={1}
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel="Add transaction"
      style={{ width: ADD_WIDTH, height: tokens.layout.tabBarHeight, alignItems: "center", justifyContent: "center" }}
    >
      <View
        ref={face}
        collapsable={false}
        style={{ width: size, height: size, borderRadius: tokens.radii.lg, alignItems: "center", justifyContent: "center", backgroundColor: tokens.colors.brand }}
      >
        <Icon name="add" size={24} color={tokens.colors.onBrand} />
      </View>
    </HapticPressable>
  );
}

function NavItem({
  name,
  slot,
  at,
  isFocused,
  badge = 0,
  onPress,
  onPressIn,
  onPressOut,
}: {
  name: string;
  slot: number;
  /** Where the marker is, in slots. */
  at: SharedValue<number>;
  /** Items waiting on that screen. */
  badge?: number;
  isFocused: boolean;
  onPress: () => void;
  onPressIn: () => void;
  onPressOut: () => void;
}) {
  const lit = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs(at.value - slot), [0, 1], [1, 0.62], Extrapolation.CLAMP) }));
  return (
    <HapticPressable
      // The one read that ticks: the bar is touched constantly and should feel physical.
      haptic="selection"
      pressScale={0.92}
      pressOpacity={1}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={badge ? `${LABELS[name] ?? name}, ${badge} to check` : (LABELS[name] ?? name)}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={{ flex: 1, height: tokens.layout.tabBarHeight, alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View style={lit}>
        <AppText variant="base" weight="semibold" numberOfLines={1} maxFontSizeMultiplier={1.2} >
          {LABELS[name] ?? name}
        </AppText>
        {badge ? (
          <View style={{ position: "absolute", top: 1, right: -9, width: 6, height: 6, borderRadius: 3, backgroundColor: tokens.colors.accent }} />
        ) : null}
      </Animated.View>
    </HapticPressable>
  );
}

/**
 * Only the two fields the bar actually reads.
 *
 * expo-router and @react-navigation/bottom-tabs each publish their own
 * `BottomTabBarProps` and the two drifted apart in SDK 57, so naming either one
 * makes this component fail to typecheck against the other. A structural type
 * satisfies both and says exactly what the bar depends on.
 */
type NavBarProps = {
  state: {
    index: number;
    routes: readonly { key: string; name: string }[];
  };
  navigation: {
    emit(event: { type: "tabPress"; target: string; canPreventDefault: true }): {
      defaultPrevented: boolean;
    };
    navigate(name: never): void;
    preload(name: never): void;
  };
};

export function BottomNavigation({ state, navigation }: NavBarProps) {
  useResolvedAppearance();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const due = useDuePayments().length;

  // The add button is not a route - it opens the add-transaction modal - so it
  // is spliced into the middle of the real tabs rather than registered as one.
  const visible = VISIBLE_TABS.map((name) => state.routes.find((r) => r.name === name)).filter(
    (r): r is (typeof state.routes)[number] => Boolean(r)
  );
  const half = Math.ceil(visible.length / 2);
  const items = [
    ...visible.slice(0, half),
    { key: "__add__", name: "__add__" } as (typeof state.routes)[number],
    ...visible.slice(half),
  ];

  // Built once Home has settled, so the first visit to a tab is as quick as the second.
  useEffect(() => {
    const timer = setTimeout(() => {
      for (const name of VISIBLE_TABS) if (name !== "home") navigation.preload(name as never);
    }, 1500);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Categories has no slot of its own; it opens from Profile, so Profile stays marked.
  const active = state.routes[state.index]?.name;
  const current = visible.findIndex((r) => r.name === (active === "categories" ? "settings" : active));
  const reduceMotion = useReducedMotion();
  const at = useSharedValue(Math.max(0, current));
  const goal = useRef(current);
  const [width, setWidth] = useState(0);
  const moveTo = (slot: number) => {
    at.value = withTiming(slot, { duration: reduceMotion ? 0 : 200, easing: Easing.out(Easing.cubic) });
  };
  useEffect(() => {
    goal.current = current;
    if (current >= 0) moveTo(current);
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

  const slotWidth = (width - EDGE * 2 - ADD_WIDTH) / visible.length;
  const mark = useAnimatedStyle(() => ({
    transform: [{ translateX: EDGE + slotWidth * (at.value + 0.5) + ADD_WIDTH * interpolate(at.value, [half - 1, half], [0, 1], Extrapolation.CLAMP) - MARK_WIDTH / 2 }],
  }));

  return (
    <View style={{ backgroundColor: tokens.colors.app, paddingBottom: insets.bottom, alignItems: "center", borderTopWidth: 1, borderTopColor: tokens.colors.divider }}>
      {/* Capped so the labels stay together on tablet and web. */}
      <View style={{ width: "100%", maxWidth: tokens.layout.container.form, flexDirection: "row", paddingHorizontal: EDGE }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && current >= 0 ? (
        <Animated.View pointerEvents="none" style={[{ position: "absolute", top: -1, left: 0, width: MARK_WIDTH, height: 2, borderRadius: 1, backgroundColor: tokens.colors.foil }, mark]} />
      ) : null}
      {items.map((route) => {
        if (route.name === "__add__") {
          return <AddButton key="__add__" onPrepare={() => router.prefetch("/modals/add-transaction")} onPress={() => router.push("/modals/add-transaction")} />;
        }

        const index = state.routes.findIndex((r) => r.key === route.key);
        const isFocused = state.index === index;
        const slot = visible.indexOf(route);

        return (
          <NavItem
            key={route.key}
            name={route.name}
            slot={slot}
            at={at}
            onPressIn={() => moveTo(slot)}
            // A finger that slides off without choosing sends the marker home.
            onPressOut={() => setTimeout(() => goal.current >= 0 && moveTo(goal.current), 120)}
            isFocused={isFocused}
            badge={route.name === "analytics" ? due : 0}
            onPress={() => {
              goal.current = slot;
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name as never);
              }
            }}
          />
        );
      })}
      </View>
    </View>
  );
}

export default BottomNavigation;
