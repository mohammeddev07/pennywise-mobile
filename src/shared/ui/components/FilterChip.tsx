import React, { useEffect } from "react";
import { View } from "react-native";
import {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/shared/ui/components/AppText";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { withAlpha } from "@/shared/ui/theme/color";
import { tokens } from "@/shared/ui/theme/tokens";
import { Icon } from "./Icon";

/**
 * The single chip in the product.
 *
 * `icon` covers the category variant, `clearable` marks a filter
 * that is dismissed by pressing it again. Screens must not hand-roll a second chip - if a new need appears,
 * it becomes a prop here so every chip keeps the same height, radius and
 * selected treatment.
 *
 * `role` decides the haptic, and only the haptic. Picking a category is a
 * commit, so it ticks; narrowing a filter is a read, so it stays silent.
 */
export function FilterChip({
  label,
  active,
  onPress,
  icon,
  onLongPress,
  clearable,
  /** `accent` selects in platinum; `income`/`expense` select semantically. */
  tone = "accent",
  role = "filter",
  style,
  accessibilityLabel = label,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: string;
  onLongPress?: () => void;
  /** Show a × on the selected chip, for filters that toggle off on press. */
  clearable?: boolean;
  tone?: "accent" | "income" | "expense";
  /** `category` ticks on select; `filter` is silent. */
  role?: "filter" | "category";
  style?: object;
  /** When the visible label alone does not say what the chip does. */
  accessibilityLabel?: string;
}) {
  const focus = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    focus.value = withTiming(active ? 1 : 0, { duration: tokens.motion.fast });
  }, [active, focus]);

  const selectedColor =
    tone === "income"
      ? tokens.semantic.income
      : tone === "expense"
        ? tokens.semantic.expense
        : tokens.colors.accent;

  // Read here, not in the worklet: that keeps a copy of `tokens` from the first
  // theme it ran in, which left dark chips on a light screen.
  const fill = [tokens.colors.surface, withAlpha(selectedColor, 0.1)];
  const edge = [tokens.colors.stroke, withAlpha(selectedColor, 0.4)];

  // Selected fill/border cross-fade rather than snap, so switching a filter
  // reads as a quick shift in emphasis instead of a hard toggle.
  const colorStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(focus.value, [0, 1], fill),
    borderColor: interpolateColor(focus.value, [0, 1], edge),
  }));

  return (
    <HapticPressable
      onPress={onPress}
      onLongPress={onLongPress}
      haptic={role === "category" ? "selection" : "none"}
      pressScale={1}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      accessibilityHint={clearable && active ? "Removes this filter" : undefined}
      android_ripple={{ color: tokens.colors.ripple }}
      style={[
        {
          height: tokens.layout.chipHeight,
          paddingHorizontal: tokens.space[4],
          borderRadius: tokens.radii.md,
          borderWidth: 1,
          flexDirection: "row",
          alignItems: "center",
        },
        colorStyle,
        style,
      ]}
    >
      {icon ? (
        <View style={{ marginRight: tokens.space[2] }}>
          <Icon
            name={icon as any}
            size={tokens.icon.chip}
            color={active ? selectedColor : tokens.colors.muted}
          />
        </View>
      ) : null}

      <AppText
        variant="sm"
        weight={active ? "semibold" : "medium"}
        numberOfLines={1}
        style={{ color: active ? selectedColor : tokens.colors.text }}
      >
        {label}
      </AppText>

      {active && clearable ? (
        <View style={{ marginLeft: tokens.space[2] }}>
          <Icon name="close" size={14} color={selectedColor} />
        </View>
      ) : null}
    </HapticPressable>
  );
}

export default FilterChip;
