import { create } from "zustand";
import { useEffect, type PropsWithChildren } from "react";
import { Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

import { tokens } from "@/shared/ui/theme/tokens";
import { useExportToastStore } from "@/shared/ui/state/useExportToastStore";
import { useUndoToastStore } from "@/shared/ui/state/useUndoToastStore";
import { useUpdateToastStore } from "@/shared/ui/state/useUpdateToastStore";

/** Whether the pile is spread out. */
const usePile = create<{ open: boolean }>(() => ({ open: false }));
const SPREAD = 72;

/**
 * Shared shell for every toast. Toasts showing together stack: an error sits in
 * front, then an export result, then a waiting update, each peeking out behind.
 * Tapping the pile spreads it so every one can be read; tapping again closes it.
 */
export function ToastFrame({ kind, visible, children }: PropsWithChildren<{ kind: "error" | "export" | "update"; visible: boolean }>) {
  const insets = useSafeAreaInsets();
  const error = useUndoToastStore((s) => s.visible);
  const exported = useExportToastStore((s) => s.visible);
  const update = useUpdateToastStore((s) => s.visible);
  const piled = Number(error) + Number(exported) + Number(update) > 1;
  const open = usePile((s) => s.open) && piled;
  const depth = kind === "error" ? 0 : kind === "export" ? Number(error) : Number(error) + Number(exported);

  const shown = useSharedValue(0);
  const back = useSharedValue(depth);
  const spread = useSharedValue(0);
  useEffect(() => {
    shown.value = withTiming(visible ? 1 : 0, { duration: tokens.motion.fast });
  }, [shown, visible]);
  useEffect(() => {
    back.value = withTiming(depth, { duration: tokens.motion.base });
  }, [back, depth]);
  useEffect(() => {
    spread.value = withSpring(Number(open), tokens.spring.gentle);
    if (!piled) usePile.setState({ open: false });
  }, [open, piled, spread]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * 22 - back.value * (10 + (SPREAD - 10) * spread.value) }, { scale: 1 - back.value * 0.05 * (1 - spread.value) }],
  }));

  return (
    <Animated.View
      pointerEvents={visible && (depth === 0 || open) ? "auto" : "none"}
      style={[
        { position: "absolute", left: 0, right: 0, bottom: (insets.bottom || 0) + tokens.layout.tabBarHeight + 12, paddingHorizontal: tokens.layout.screenPaddingX, zIndex: 3 - depth },
        style,
      ]}
    >
      <Pressable
        accessible={false}
        disabled={!piled}
        onPress={() => usePile.setState({ open: !open })}
        style={{
          borderRadius: tokens.radii.lg,
          borderWidth: 1,
          borderColor: tokens.colors.stroke,
          backgroundColor: tokens.colors.surfaceAlt,
          paddingVertical: 12,
          paddingHorizontal: 14,
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export default ToastFrame;
