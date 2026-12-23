import { useEffect } from "react";
import { View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { useInkStore, type Ink } from "@/shared/ui/state/useInkStore";

/** `COVERED_MS` is when the oversized ink has passed the far corner. The change runs then, out of sight. */
const SPREAD_MS = 240;
const COVERED_MS = 280;
const FADE_MS = 200;
/** The change blocks drawing for a moment; the fade waits for it, or most of it would be skipped. */
const SETTLE_MS = 48;

/** Mounted once at the root. Used by the add button; a theme change uses `ThemeReveal`. */
export function InkOverlay() {
  const ink = useInkStore((s) => s.ink);
  return ink ? <Spill key={ink.id} ink={ink} /> : null;
}

function Spill({ ink }: { ink: Ink }) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const clear = useInkStore((s) => s.clear);
  // Oversized, so the far corner is covered even if a slow change holds the last frames.
  const radius = 1.15 * Math.hypot(Math.max(ink.x, width - ink.x), Math.max(ink.y, height - ink.y));
  const scale = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      ink.onCover();
      clear();
      return;
    }
    scale.value = withTiming(1, { duration: SPREAD_MS, easing: Easing.bezier(0.3, 0, 0.3, 1) });
    // Timers, not animation callbacks: an interrupted animation must still finish the change.
    let covered = false;
    let next: ReturnType<typeof setTimeout>;
    const cover = setTimeout(() => {
      covered = true;
      ink.onCover();
      next = setTimeout(() => {
        opacity.value = withTiming(0, { duration: FADE_MS, easing: Easing.inOut(Easing.quad) });
        next = setTimeout(clear, FADE_MS + SETTLE_MS);
      }, SETTLE_MS);
    }, COVERED_MS);
    return () => {
      clearTimeout(cover);
      clearTimeout(next);
      if (!covered) ink.onCover();
    };
  }, [clear, ink, opacity, reduceMotion, scale]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, overflow: "hidden" }, fade]}>
      <Animated.View
        style={[{ position: "absolute", left: ink.x - radius, top: ink.y - radius, width: radius * 2, height: radius * 2, borderRadius: radius, backgroundColor: ink.color }, grow]}
      />
    </Animated.View>
  );
}

export default InkOverlay;
