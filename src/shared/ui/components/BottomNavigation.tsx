import { useResolvedAppearance } from "@/shared/ui/theme/appearance";
import { useEffect, useRef } from "react";
import { Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { BlurView } from "expo-blur";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { fonts, tokens } from "@/shared/ui/theme/tokens";
import { withAlpha } from "@/shared/ui/theme/color";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { AppText } from "@/shared/ui/components/AppText";
import { useInkStore } from "@/shared/ui/state/useInkStore";
import { useDuePayments } from "@/features/review/useDuePayments";
import { Icon, type IconName } from "./Icon";

/**
 * The app's only bottom navigation.
 *
 * Height, spacing, icon size, label size, safe-area handling and the active
 * treatment are defined once here, so every tab screen gets an identical bar.
 * Screens must never render their own.
 *
 * It floats and blurs whatever scrolls beneath it - the one place in the app
 * that uses blur.
 */

const ICONS: Record<string, { active: IconName; inactive: IconName }> = {
  home: { active: "home", inactive: "home-outline" },
  transactions: { active: "receipt", inactive: "receipt-outline" },
  analytics: { active: "bar-chart-outline", inactive: "bar-chart-outline" },
  categories: { active: "grid", inactive: "grid-outline" },
  settings: { active: "person", inactive: "person-outline" },
};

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

/**
 * Inactive tabs use the secondary text color rather than the tertiary one the
 * mock draws. Tertiary on this surface lands near 3:1, and these labels are
 * 11px - readability wins over the extra half-step of recession.
 */


/** The add button. Its press floods the screen from the button, and the amount screen opens under it. */
function AddButton({ onPrepare, onPress }: { onPrepare: () => void; onPress: () => void }) {
  const spill = useInkStore((s) => s.spill);
  const circle = useRef<View>(null);
  const size = tokens.layout.fabSize;

  const open = () => {
    if (!circle.current?.measureInWindow) return onPress();
    // Built while the ink spreads, so there is something to show the moment it covers.
    onPrepare();
    circle.current.measureInWindow((x, y, w, h) => spill({ x: x + w / 2, y: y + h / 2, color: tokens.colors.app, onCover: onPress }));
  };

  return (
    <HapticPressable
      // Silent: opening a screen is a read. The write it leads to is what
      // gets the haptic.
      haptic="none"
      pressScale={0.94}
      pressOpacity={1}
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel="Add transaction"
      android_ripple={{ color: tokens.colors.rippleOnAccent, borderless: true }}
      style={{ width: 72, height: tokens.layout.tabBarHeight, alignItems: "center", justifyContent: "center" }}
    >
      <View
        ref={circle}
        collapsable={false}
        style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: tokens.colors.accent }}
      >
        <View style={{ position: "absolute", top: 4, right: 4, bottom: 4, left: 4, borderRadius: size / 2, borderWidth: 1, borderColor: withAlpha(tokens.colors.onAccent, 0.3) }} />
        <Icon name="add" size={24} color={tokens.colors.onAccent} />
      </View>
    </HapticPressable>
  );
}

/** One tab. The icon springs 1 -> 1.12 -> 1 when the tab becomes active. */
function NavItem({
  name,
  isFocused,
  badge = 0,
  onPress,
}: {
  name: string;
  /** Items waiting on that screen. */
  badge?: number;
  isFocused: boolean;
  onPress: () => void;
}) {
  const pop = useSharedValue(1);
  const icon = ICONS[name] ?? { active: "ellipse" as IconName, inactive: "ellipse-outline" as IconName };
  const color = isFocused ? tokens.colors.text : tokens.colors.muted;

  useEffect(() => {
    if (!isFocused) return;
    pop.value = withSequence(withTiming(1.08, { duration: 110 }), withSpring(1, tokens.spring.snappy));
  }, [isFocused, pop]);

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <HapticPressable
      // Tab navigation is explicitly silent - haptics confirm writes, not reads.
      haptic="none"
      pressScale={0.94}
      pressOpacity={1}
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={badge ? `${LABELS[name] ?? name}, ${badge} to check` : (LABELS[name] ?? name)}
      onPress={onPress}
      style={{
        flex: 1,
        height: tokens.layout.tabBarHeight - tokens.space[2],
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
      }}
    >
      <Animated.View style={animated}>
        <Icon name={isFocused ? icon.active : icon.inactive} size={tokens.icon.nav} color={isFocused ? tokens.colors.foil : color} />
        {badge ? (
          <View style={{ position: "absolute", top: -2, right: -4, width: 8, height: 8, borderRadius: 4, backgroundColor: tokens.colors.accent }} />
        ) : null}
      </Animated.View>
      <AppText
        variant="caption"
        numberOfLines={1}
        style={{
          color,
          // Caption is 12; 11 keeps five labels on one line at 320dp and is the floor.
          fontSize: 11,
          lineHeight: 15,
          fontFamily: isFocused ? fonts.semibold : fonts.medium,
        }}
      >
        {LABELS[name] ?? name}
      </AppText>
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
  };
};

export function BottomNavigation({ state, navigation }: NavBarProps) {
  const appearance = useResolvedAppearance();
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

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: tokens.space[3],
        right: tokens.space[3],
        bottom: (insets.bottom || 0) + tokens.space[3],
        alignItems: "center",
      }}
    >
      <View
        style={{
          // Capped so the dock stays a pill on tablet and web instead of
          // stretching edge to edge. Phones are narrower than the cap.
          width: "100%",
          maxWidth: tokens.layout.container.form,
          height: tokens.layout.tabBarHeight,
          borderRadius: tokens.radii.xl,
          borderWidth: 1,
          borderColor: tokens.colors.stroke,
          overflow: "hidden",
        }}
      >
        <BlurView
          intensity={Platform.OS === "android" ? 0 : 18}
          tint={appearance}
          style={{
            flex: 1,
            // The blur alone is too transparent to keep 11px labels legible
            // over scrolling content, so the surface color carries most of it.
            // Only iOS blurs convincingly; web and Android get a near-solid fill.
            backgroundColor: withAlpha(tokens.colors.surfaceAlt, Platform.OS === "ios" ? 0.9 : 0.98),
            paddingHorizontal: tokens.space[2],
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          {items.map((route) => {
            if (route.name === "__add__") {
              return <AddButton key="__add__" onPrepare={() => router.prefetch("/modals/add-transaction")} onPress={() => router.push("/modals/add-transaction")} />;
            }

            const index = state.routes.findIndex((r) => r.key === route.key);
            const isFocused = state.index === index;

            return (
              <NavItem
                key={route.key}
                name={route.name}
                isFocused={isFocused}
                badge={route.name === "analytics" ? due : 0}
                onPress={() => {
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
        </BlurView>
      </View>
    </View>
  );
}

export default BottomNavigation;
