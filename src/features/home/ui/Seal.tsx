import { memo, useEffect, useRef } from "react";
import Svg, { Path } from "react-native-svg";
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { tokens } from "@/shared/ui/theme/tokens";

const APath = Animated.createAnimatedComponent(Path);
const MAX_LINES = 28;
/** Longer than any single line, so one dash covers it. */
const DASH = 700;

/** One engraved line. Each turns a little further, so together they interlace like a banknote rosette. */
function line(i: number) {
  let d = "";
  for (let k = 0; k <= 144; k++) {
    const a = (k / 144) * Math.PI * 2;
    const r = 43 + (7 + (i % 4) * 4.6) * Math.cos(9 * a + i * 0.46);
    d += `${k ? "L" : "M"}${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
}
const LINES = Array.from({ length: MAX_LINES }, (_, i) => line(i));

function NewLine({ d, color }: { d: string; color: string }) {
  const reduceMotion = useReducedMotion();
  const offset = useSharedValue(DASH);
  useEffect(() => {
    offset.value = withTiming(0, { duration: reduceMotion ? 0 : 1100, easing: Easing.bezier(0.4, 0, 0.2, 1) });
  }, [offset, reduceMotion]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: offset.value }));
  return <APath d={d} fill="none" stroke={color} strokeWidth={0.8} strokeDasharray={[DASH, DASH]} animatedProps={animatedProps} />;
}

/** Gains one line per entry this week. A line added while it is on screen draws itself in. */
export const Seal = memo(function Seal({ entries, size = 208, color = tokens.colors.foil }: { entries: number; size?: number; color?: string }) {
  const count = Math.min(MAX_LINES, entries);
  const settled = useRef(count);
  const fresh = count > settled.current;
  useEffect(() => {
    if (count < settled.current) settled.current = count;
  }, [count]);

  return (
    <Svg width={size} height={size} viewBox="-66 -66 132 132">
      {LINES.slice(0, count).map((d, i) =>
        fresh && i >= settled.current ? (
          <NewLine key={i} d={d} color={color} />
        ) : (
          <Path key={i} d={d} fill="none" stroke={color} strokeWidth={0.42} opacity={0.8} />
        )
      )}
    </Svg>
  );
});

export default Seal;
