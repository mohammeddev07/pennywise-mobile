import { useEffect } from "react";
import { View, type DimensionValue, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { withAlpha } from "@/shared/ui/theme/color";
import { tokens } from "@/shared/ui/theme/tokens";

type Props = {
  width?: DimensionValue;
  height: number;
  borderRadius?: number; // snapped to the token radii
  style?: ViewStyle;
};

/** Snaps any requested radius to the nearest token so a skeleton matches the surface it stands in for. */
function normalizeRadius(r?: number) {
  const allowed = [tokens.radii.sm, tokens.radii.md, tokens.radii.lg] as number[];
  if (!r) return tokens.radii.md;
  return allowed.reduce((best, curr) => (Math.abs(curr - r) < Math.abs(best - r) ? curr : best), allowed[1]);
}

export function Skeleton({ width = "100%", height, borderRadius = tokens.radii.md, style }: Props) {
  const sweep = useSharedValue(-1);

  useEffect(() => {
    sweep.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, false, undefined, ReduceMotion.System);
  }, [sweep]);

  const shimmer = useAnimatedStyle(() => ({ transform: [{ translateX: `${sweep.value * 100}%` }] }));

  const r = normalizeRadius(borderRadius);

  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: r,
          backgroundColor: tokens.colors.surface,
          borderWidth: 1,
          borderColor: tokens.colors.stroke,
          overflow: "hidden",
        },
        style,
      ]}
    >
      <Animated.View style={[{ flex: 1 }, shimmer]}>
        <LinearGradient
          colors={[withAlpha(tokens.colors.surfacePressed, 0), withAlpha(tokens.colors.surfacePressed, 0.7), withAlpha(tokens.colors.surfacePressed, 0)]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ flex: 1 }}
        />
      </Animated.View>
    </View>
  );
}

export default Skeleton;
