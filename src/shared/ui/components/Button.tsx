import React, { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { tokens } from "@/shared/ui/theme/tokens";
import { withAlpha } from "@/shared/ui/theme/color";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { AppText } from "@/shared/ui/components/AppText";

/**
 * `primary` and `secondary` are the two buttons the app should reach for.
 * `danger` is destructive, `outline`/`ghost` are quiet variants kept because
 * existing screens use them - `outline` resolves to the same secondary
 * treatment so there is only one quiet filled button in the product.
 */
type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "lg" | "md";

const HEIGHT: Record<Size, number> = {
  lg: tokens.layout.controlHeight, // 56
  md: tokens.layout.controlHeightSm, // 48
};

function surfaceFor(variant: Variant, pressed: boolean) {
  if (variant === "danger") return pressed ? withAlpha(tokens.colors.danger, 0.2) : tokens.colors.redSoft;
  if (variant === "ghost") return pressed ? tokens.colors.neutralSoft : "transparent";
  return pressed ? tokens.colors.surfacePressed : tokens.colors.surfaceAlt;
}

function labelColorFor(variant: Variant) {
  if (variant === "primary") return tokens.colors.onAccent;
  if (variant === "danger") return tokens.colors.danger;
  if (variant === "ghost") return tokens.colors.muted;
  return tokens.colors.text;
}

/** Fills toward 90% while a request runs, so waiting shows movement instead of a spinner. */
function ProgressFill() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(0.9, { duration: 2600, easing: Easing.out(Easing.cubic) });
  }, [progress]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: withAlpha(tokens.colors.white, 0.18) }, fill]}
    />
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "lg",
  disabled,
  loading,
  leftIcon,
  onDisabledPress,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: ReactNode;
  /**
   * Called instead of `onPress` while the button is disabled.
   *
   * A disabled CTA that swallows the tap silently reads as a broken button.
   * When a caller supplies this the button still looks disabled and still
   * reports `disabled` to assistive technology, but it can say why - the add
   * flow uses it to fire the Error haptic when Continue is pressed at zero.
   */
  onDisabledPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [pressed, setPressed] = useState(false);
  const isDisabled = !!disabled || !!loading;
  const isPrimary = variant === "primary";
  // Loading always swallows the press - a second submit is never wanted.
  const answersWhileDisabled = isDisabled && !loading && !!onDisabledPress;

  const labelColor = labelColorFor(variant);

  // A disabled button must still read as a button. Dropping opacity to 0.4
  // made the primary CTA vanish into the dark background, so disabled keeps a
  // visible surface and only mutes the label.
  const disabledSurface = isPrimary ? tokens.colors.surfaceAlt : tokens.colors.surface;

  const working = isPrimary && !!loading;
  const content = loading && !isPrimary ? (
    <ActivityIndicator color={isDisabled ? tokens.colors.muted : labelColor} accessibilityLabel="Loading" />
  ) : (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
      {leftIcon ? <View style={{ marginRight: tokens.space[2] }}>{leftIcon}</View> : null}
      <AppText
        variant="base"
        weight="semibold"
        numberOfLines={1}
        style={{ color: working ? tokens.colors.white : isDisabled ? tokens.colors.subtle : labelColor }}
      >
        {label}
      </AppText>
    </View>
  );

  const frame: ViewStyle = {
    width: "100%",
    height: HEIGHT[size],
    borderRadius: tokens.radii.md,
    overflow: "hidden",
  };

  return (
    <HapticPressable
      disabled={isDisabled && !answersWhileDisabled}
      onPress={answersWhileDisabled ? onDisabledPress : onPress}
      // A button press is navigation or a submit; the submit's own confirmation
      // fires the haptic. Silent here keeps the policy "haptics confirm writes".
      haptic="none"
      pressScale={answersWhileDisabled ? 1 : 0.97}
      pressOpacity={1}
      // Disabled paints its own muted surface + label; fading it again dropped
      // the label to ~2:1 and made the control vanish (see docs/design-system.md section 7).
      disabledOpacity={1}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: !!loading }}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      android_ripple={{
        color: isPrimary ? tokens.colors.rippleOnAccent : tokens.colors.ripple,
      }}
      style={[frame, style]}
    >
      {isPrimary && (!isDisabled || working) ? (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: tokens.space[4],
            backgroundColor: working ? tokens.colors.progress : pressed ? tokens.colors.accentPressed : tokens.colors.accent,
          }}
        >
          {working ? <ProgressFill /> : null}
          {content}
        </View>
      ) : (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: tokens.space[4],
            backgroundColor: isDisabled ? disabledSurface : surfaceFor(variant, pressed),
            borderWidth: variant === "ghost" ? 0 : 1,
            borderColor:
              variant === "danger"
                ? withAlpha(tokens.colors.danger, 0.35)
                : tokens.colors.stroke,
            borderRadius: tokens.radii.md,
          }}
        >
          {content}
        </View>
      )}
    </HapticPressable>
  );
}

/**
 * Text-only action ("Retry", "View 12 in Activity", "Show as table"). One
 * component so every inline link shares the 44px target, weight and colour.
 * `tone="muted"` is for quiet secondary links; `accent` is the default.
 */
export function LinkButton({
  label,
  onPress,
  tone = "accent",
  disabled,
  accessibilityLabel,
  accessibilityState,
}: {
  label: string;
  onPress: () => void;
  tone?: "accent" | "muted";
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: { expanded?: boolean };
}) {
  return (
    <HapticPressable
      onPress={onPress}
      disabled={disabled}
      haptic="none"
      pressScale={0.99}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled, ...accessibilityState }}
      style={{ minHeight: tokens.layout.minTap, justifyContent: "center", alignSelf: "flex-start" }}
    >
      <AppText variant="sm" weight="bold" style={{ color: tone === "accent" ? tokens.colors.accent : tokens.colors.muted }}>
        {label}
      </AppText>
    </HapticPressable>
  );
}

export default Button;
