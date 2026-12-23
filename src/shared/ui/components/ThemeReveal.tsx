import { useEffect, useRef, useState, type RefObject } from "react";
import { Image, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";

import { useThemeRevealStore, type ThemeChange } from "@/shared/ui/state/useThemeRevealStore";
import { captureView, releaseView } from "@/shared/ui/utils/captureView";

const SPREAD_MS = 600;
/** Time for the new theme, and any colour still easing, to be drawn before it is pictured. */
const SETTLE_MS = 80;
/** A picture that never loads must not leave the screen covered. */
const LOAD_LIMIT_MS = 600;
/** Never zero: the picture inside is scaled by the inverse. */
const START = 0.01;

type Blot = { angle: number; out: number; size: number };
/** The main drop, then bulges around it as fractions of its radius. Uneven, so the edge reads as liquid and not as a circle. */
const INK: Blot[] = [
  { angle: 0, out: 0, size: 1 },
  { angle: 0.3, out: 0.8, size: 0.4 },
  { angle: 1.15, out: 0.88, size: 0.22 },
  { angle: 1.9, out: 0.76, size: 0.44 },
  { angle: 2.75, out: 0.9, size: 0.2 },
  { angle: 3.5, out: 0.8, size: 0.32 },
  { angle: 4.3, out: 0.86, size: 0.26 },
  { angle: 5.05, out: 0.78, size: 0.35 },
  { angle: 5.8, out: 0.9, size: 0.21 },
  // Drops thrown ahead of the edge.
  { angle: 0.8, out: 1.24, size: 0.05 },
  { angle: 2.3, out: 1.3, size: 0.035 },
  { angle: 3.1, out: 1.2, size: 0.045 },
  { angle: 4.7, out: 1.28, size: 0.03 },
  { angle: 5.4, out: 1.22, size: 0.055 },
];

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Mounted once at the root, beside `screen`. A theme change repaints every view at once, so it
 * is shown with two pictures: the old theme stays up while the new one spreads over it like ink.
 */
export function ThemeReveal({ screen }: { screen: RefObject<View | null> }) {
  const change = useThemeRevealStore((s) => s.change);
  return change ? <Reveal change={change} screen={screen} /> : null;
}

function Reveal({ change, screen }: { change: ThemeChange; screen: RefObject<View | null> }) {
  const { width, height } = useWindowDimensions();
  const [size, setSize] = useState({ width, height });
  const reduceMotion = useReducedMotion();
  const clear = useThemeRevealStore((s) => s.clear);
  const [before, setBefore] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const loading = useRef({ left: 0, done: () => {} });
  const scale = useSharedValue(START);

  useEffect(() => {
    let live = true;
    let applied = false;
    const apply = () => {
      if (!applied) change.apply();
      applied = true;
    };
    const taken: string[] = [];
    const show = async (set: (uri: string) => void, copies: number) => {
      const uri = await captureView(screen);
      if (!uri) return false;
      taken.push(uri);
      if (!live) return false;
      const ready = new Promise<void>((done) => (loading.current = { left: copies, done }));
      set(uri);
      await Promise.race([ready, wait(LOAD_LIMIT_MS)]);
      return live;
    };

    void (async () => {
      const covered = !reduceMotion && (await show(setBefore, 1));
      if (live) apply();
      if (covered) {
        await wait(SETTLE_MS);
        if (live && (await show(setAfter, INK.length))) {
          scale.value = withTiming(1, { duration: SPREAD_MS, easing: Easing.bezier(0.4, 0, 0.3, 1) });
          await wait(SPREAD_MS + 50);
        }
      }
      if (live) clear();
    })();

    return () => {
      live = false;
      apply();
      taken.forEach(releaseView);
    };
  }, [change, clear, reduceMotion, scale, screen]);

  const radius = Math.hypot(Math.max(change.x, size.width - change.x), Math.max(change.y, size.height - change.y));
  const onLoad = () => {
    if (--loading.current.left === 0) loading.current.done();
  };

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {before ? <Image source={{ uri: before }} fadeDuration={0} resizeMode="stretch" onLoad={onLoad} style={StyleSheet.absoluteFill} /> : null}
      {after
        ? INK.map((blot, i) => <Window key={i} blot={blot} uri={after} x={change.x} y={change.y} reach={radius} size={size} scale={scale} onLoad={onLoad} />)
        : null}
    </View>
  );
}

/** One blot of ink: a round hole onto the new theme's picture, which stays still while the hole moves and grows. */
function Window({
  blot,
  uri,
  x,
  y,
  reach,
  size,
  scale,
  onLoad,
}: {
  blot: Blot;
  uri: string;
  x: number;
  y: number;
  reach: number;
  size: { width: number; height: number };
  scale: SharedValue<number>;
  onLoad: () => void;
}) {
  const radius = reach * blot.size;
  const dx = Math.cos(blot.angle) * blot.out * reach;
  const dy = Math.sin(blot.angle) * blot.out * reach;
  const hole = useAnimatedStyle(() => ({ transform: [{ translateX: dx * scale.value }, { translateY: dy * scale.value }, { scale: scale.value }] }));
  const still = useAnimatedStyle(() => ({ transform: [{ scale: 1 / scale.value }, { translateX: -dx * scale.value }, { translateY: -dy * scale.value }] }));

  return (
    <Animated.View style={[{ position: "absolute", left: x - radius, top: y - radius, width: radius * 2, height: radius * 2, borderRadius: radius, overflow: "hidden" }, hole]}>
      <Animated.View style={[StyleSheet.absoluteFill, still]}>
        <Image
          source={{ uri }}
          fadeDuration={0}
          resizeMode="stretch"
          onLoad={onLoad}
          style={{ position: "absolute", left: radius - x, top: radius - y, width: size.width, height: size.height }}
        />
      </Animated.View>
    </Animated.View>
  );
}

export default ThemeReveal;
