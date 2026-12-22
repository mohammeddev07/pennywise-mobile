import { useEffect } from "react";
import Svg, { Circle, Path } from "react-native-svg";
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { tokens } from "@/shared/ui/theme/tokens";

const ACircle = Animated.createAnimatedComponent(Circle);
const APath = Animated.createAnimatedComponent(Path);
const RING = 2 * Math.PI * 21;
const TICK = 26;

/** The success mark: a ring, then a tick, drawn once like a signature. */
export function SuccessCheck({ size = 72 }: { size?: number }) {
  const reduceMotion = useReducedMotion();
  const ring = useSharedValue(RING);
  const tick = useSharedValue(TICK);

  useEffect(() => {
    const ease = Easing.bezier(0.4, 0, 0.2, 1);
    ring.value = withTiming(0, { duration: reduceMotion ? 0 : 420, easing: ease });
    tick.value = withDelay(reduceMotion ? 0 : 300, withTiming(0, { duration: reduceMotion ? 0 : 260, easing: ease }));
  }, [reduceMotion, ring, tick]);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: ring.value }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: tick.value }));
  const stroke = { fill: "none", stroke: tokens.colors.success, strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

  return (
    <Svg width={size} height={size} viewBox="0 0 46 46">
      <ACircle cx={23} cy={23} r={21} rotation={-90} origin="23, 23" strokeDasharray={[RING, RING]} animatedProps={ringProps} {...stroke} />
      <APath d="M14 24l6.5 6.5L33 17" strokeDasharray={[TICK, TICK]} animatedProps={tickProps} {...stroke} />
    </Svg>
  );
}

export default SuccessCheck;
