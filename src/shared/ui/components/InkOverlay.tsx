import { useEffect } from "react";
import { View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { useInkStore, type Ink } from "@/shared/ui/state/useInkStore";

const COVER_MS = 300;
const FADE_MS = 200;

/** Mounted once at the root. Used by the theme switch and the add button. */
export function InkOverlay() {
  const ink = useInkStore((s) => s.ink);
  return ink ? <Spill key={ink.id} ink={ink} /> : null;
}

function Spill({ ink }: { ink: Ink }) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const clear = useInkStore((s) => s.clear);
  const radius = Math.hypot(Math.max(ink.x, width - ink.x), Math.max(ink.y, height - ink.y));
  const scale = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      ink.onCover();
      clear();
      return;
    }
    scale.value = withTiming(1, { duration: COVER_MS, easing: Easing.bezier(0.3, 0, 0.3, 1) });
    // Timers, not animation callbacks: an interrupted animation must still finish the change.
    let covered = false;
    const cover = setTimeout(() => {
      covered = true;
      ink.onCover();
      opacity.value = withTiming(0, { duration: FADE_MS });
    }, COVER_MS);
    const done = setTimeout(clear, COVER_MS + FADE_MS);
    return () => {
      clearTimeout(cover);
      clearTimeout(done);
      if (!covered) ink.onCover();
    };
  }, [clear, ink, opacity, reduceMotion, scale]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));

  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, overflow: "hidden" }}>
      <Animated.View
        style={[
          { position: "absolute", left: ink.x - radius, top: ink.y - radius, width: radius * 2, height: radius * 2, borderRadius: radius, backgroundColor: ink.color },
          style,
        ]}
      />
    </View>
  );
}

export default InkOverlay;
