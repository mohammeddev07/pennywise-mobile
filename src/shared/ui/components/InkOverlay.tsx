import { useEffect } from "react";
import { View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";

import { useInkStore, type Ink } from "@/shared/ui/state/useInkStore";

/** `covered` is when the oversized ink has passed the far corner. The change runs then, out of sight. */
const QUICK = { spread: 240, covered: 280, fade: 200 };
const SLOW = { spread: 1100, covered: 800, fade: 480 };
/** A theme change blocks drawing for a moment; the fade waits for it, or most of it would be skipped. */
const SETTLE_MS = 48;

/** Bulges around the main drop, as fractions of its radius. Uneven, so the edge reads as liquid and not as a circle. */
const LOBES = [
  { angle: 0.3, out: 0.8, size: 0.4 },
  { angle: 1.15, out: 0.88, size: 0.22 },
  { angle: 1.9, out: 0.76, size: 0.44 },
  { angle: 2.75, out: 0.9, size: 0.2 },
  { angle: 3.5, out: 0.8, size: 0.32 },
  { angle: 4.3, out: 0.86, size: 0.26 },
  { angle: 5.05, out: 0.78, size: 0.35 },
  { angle: 5.8, out: 0.9, size: 0.21 },
];
/** Drops thrown ahead of the edge. The edge swallows them as it slows. */
const DROPS = [
  { angle: 0.8, out: 1.24, size: 0.05 },
  { angle: 2.3, out: 1.3, size: 0.035 },
  { angle: 3.1, out: 1.2, size: 0.045 },
  { angle: 4.7, out: 1.28, size: 0.03 },
  { angle: 5.4, out: 1.22, size: 0.055 },
];

/** Mounted once at the root. Used by the theme switch and the add button. */
export function InkOverlay() {
  const ink = useInkStore((s) => s.ink);
  return ink ? <Spill key={ink.id} ink={ink} /> : null;
}

function Spill({ ink }: { ink: Ink }) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const clear = useInkStore((s) => s.clear);
  // Oversized, so the far corner is covered even if a slow theme change holds the last frames.
  const radius = 1.15 * Math.hypot(Math.max(ink.x, width - ink.x), Math.max(ink.y, height - ink.y));
  const scale = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      ink.onCover();
      clear();
      return;
    }
    const time = ink.slow ? SLOW : QUICK;
    scale.value = withTiming(1, { duration: time.spread, easing: ink.slow ? Easing.bezier(0.35, 0, 0.45, 1) : Easing.bezier(0.3, 0, 0.3, 1) });
    // Timers, not animation callbacks: an interrupted animation must still finish the change.
    let covered = false;
    let next: ReturnType<typeof setTimeout>;
    const cover = setTimeout(() => {
      covered = true;
      ink.onCover();
      next = setTimeout(() => {
        opacity.value = withTiming(0, { duration: time.fade, easing: Easing.inOut(Easing.quad) });
        next = setTimeout(clear, time.fade + SETTLE_MS);
      }, SETTLE_MS);
    }, time.covered);
    return () => {
      clearTimeout(cover);
      clearTimeout(next);
      if (!covered) ink.onCover();
    };
  }, [clear, ink, opacity, reduceMotion, scale]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, overflow: "hidden" }, fade]}>
      <Blot x={ink.x} y={ink.y} radius={radius} color={ink.color} scale={scale} />
      {ink.slow
        ? [...LOBES, ...DROPS].map((b) => (
            <Blot key={b.angle} x={ink.x} y={ink.y} radius={radius * b.size} color={ink.color} scale={scale} dx={Math.cos(b.angle) * b.out * radius} dy={Math.sin(b.angle) * b.out * radius} />
          ))
        : null}
    </Animated.View>
  );
}

function Blot({ x, y, radius, color, scale, dx = 0, dy = 0 }: { x: number; y: number; radius: number; color: string; scale: SharedValue<number>; dx?: number; dy?: number }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: dx * scale.value }, { translateY: dy * scale.value }, { scale: scale.value }],
  }));
  return (
    <Animated.View
      style={[{ position: "absolute", left: x - radius, top: y - radius, width: radius * 2, height: radius * 2, borderRadius: radius, backgroundColor: color }, style]}
    />
  );
}

export default InkOverlay;
