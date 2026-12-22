import React, { useState } from "react";
import { View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
  withTiming,
  Easing,
  useReducedMotion,
} from "react-native-reanimated";

import { AppText } from "@/shared/ui/components/AppText";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { tokens } from "@/shared/ui/theme/tokens";
import { withAlpha } from "@/shared/ui/theme/color";
import { Icon, type IconName } from "./Icon";

export type SegmentItem<T extends string> = {
  label: string;
  value: T;
  icon?: IconName;
  /** Color of the selected state. Defaults to the accent. */
  color?: string;
};

const PAD = 4;

/**
 * Equal-width segmented control with a sliding selection.
 *
 * The indicator is one animated view rather than a background per segment, so
 * the selection genuinely slides and its color cross-fades when the two
 * options mean different things (expense red vs income green).
 *
 * By default the indicator settles with a short ease-out, without overshoot.
 */
export function SegmentedControl<T extends string>({
  items,
  value,
  onChange,
  disabled,
  haptic = "selection",
  motion = "calm",
  compact,
}: {
  items: SegmentItem<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  motion?: "spring" | "calm";
  /** Shorter, with smaller words, for use inside a settings row. */
  compact?: boolean;
  /** Mode switches (expense/income) commit a decision and use `impactMedium`. */
  haptic?: "selection" | "impactMedium" | "none";
}) {
  const [width, setWidth] = useState(0);

  const index = Math.max(
    0,
    items.findIndex((i) => i.value === value)
  );
  const segmentWidth = width > 0 ? (width - PAD * 2) / items.length : 0;

  const reducedMotion = useReducedMotion();
  const progress = useDerivedValue(() => reducedMotion ? index : motion === "calm"
    ? withTiming(index, { duration: 160, easing: Easing.out(Easing.cubic) })
    : withSpring(index, tokens.spring.thumb), [index, motion, reducedMotion]);

  // rgba, not 8-digit hex: interpolateColor needs the former.
  const colors = items.map((i) => withAlpha(i.color ?? tokens.colors.accent, 0.14));

  const borders = items.map((i) => withAlpha(i.color ?? tokens.colors.accent, 0.35));

  const indicator = useAnimatedStyle(() => ({
    width: segmentWidth,
    transform: [{ translateX: progress.value * segmentWidth }],
    backgroundColor:
      colors.length > 1
        ? interpolateColor(
            progress.value,
            items.map((_, i) => i),
            colors
          )
        : colors[0],
    borderColor:
      borders.length > 1
        ? interpolateColor(
            progress.value,
            items.map((_, i) => i),
            borders
          )
        : borders[0],
  }));

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        width: "100%",
        height: compact ? tokens.layout.minTap : tokens.layout.controlHeight,
        flexDirection: "row",
        alignItems: "center",
        borderRadius: tokens.radii.md,
        backgroundColor: tokens.colors.surface,
        borderWidth: 1,
        borderColor: tokens.colors.stroke,
        padding: PAD,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              left: PAD,
              top: PAD,
              bottom: PAD,
              borderRadius: tokens.radii.sm,
              borderWidth: 1,
            },
            indicator,
          ]}
        />
      ) : null}

      {items.map((item) => {
        const active = item.value === value;
        const color = item.color ?? tokens.colors.accent;

        return (
          <HapticPressable
            key={item.value}
            onPress={() => onChange(item.value)}
            disabled={disabled}
            haptic={haptic}
            pressScale={motion === "calm" ? 1 : 0.98}
            pressOpacity={1}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={{
              flex: 1,
              height: "100%",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: tokens.space[2],
            }}
          >
            {item.icon ? (
              <Icon
                name={item.icon}
                size={tokens.icon.chip}
                color={active ? color : tokens.colors.muted}
              />
            ) : null}
            <AppText
              variant={compact ? "sm" : "base"}
              weight="semibold"
              numberOfLines={1}
              style={{ color: active ? color : tokens.colors.muted }}
            >
              {item.label}
            </AppText>
          </HapticPressable>
        );
      })}
    </View>
  );
}

export default SegmentedControl;
