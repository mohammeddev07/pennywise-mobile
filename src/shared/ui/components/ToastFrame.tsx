import { useEffect, type PropsWithChildren } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { tokens } from "@/shared/ui/theme/tokens";
import { useExportToastStore } from "@/shared/ui/state/useExportToastStore";
import { useUndoToastStore } from "@/shared/ui/state/useUndoToastStore";

/**
 * Shared shell for every toast. Toasts showing together stack: an error sits in
 * front, then an export result, then a waiting update, each peeking out behind.
 */
export function ToastFrame({ kind, visible, children }: PropsWithChildren<{ kind: "error" | "export" | "update"; visible: boolean }>) {
  const insets = useSafeAreaInsets();
  const error = useUndoToastStore((s) => s.visible);
  const exported = useExportToastStore((s) => s.visible);
  const depth = kind === "error" ? 0 : kind === "export" ? Number(error) : Number(error) + Number(exported);

  const shown = useSharedValue(0);
  const back = useSharedValue(depth);
  useEffect(() => {
    shown.value = withTiming(visible ? 1 : 0, { duration: tokens.motion.fast });
  }, [shown, visible]);
  useEffect(() => {
    back.value = withTiming(depth, { duration: tokens.motion.base });
  }, [back, depth]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * 22 - back.value * 10 }, { scale: 1 - back.value * 0.05 }],
  }));

  return (
    <Animated.View
      pointerEvents={visible && depth === 0 ? "auto" : "none"}
      style={[
        { position: "absolute", left: 0, right: 0, bottom: (insets.bottom || 0) + 12, paddingHorizontal: tokens.layout.screenPaddingX, zIndex: 3 - depth },
        style,
      ]}
    >
      <View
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
      </View>
    </Animated.View>
  );
}

export default ToastFrame;
