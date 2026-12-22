import { useEffect, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { tokens } from "@/shared/ui/theme/tokens";
import { AppText } from "./AppText";
import { HapticPressable } from "./HapticPressable";
import { Icon, type IconName } from "./Icon";
import { IconButton } from "./IconButton";

export type MenuItem = { label: string; icon: IconName; onPress: () => void; disabled?: boolean };

/** A menu that grows out of what opened it: an icon button, or whatever `trigger` draws. */
export function OriginMenu({ icon, label, items, trigger }: { items: MenuItem[] } & (
  | { icon: IconName; label: string; trigger?: undefined }
  | { icon?: undefined; label?: undefined; trigger: (open: () => void) => ReactNode }
)) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const anchor = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ top: number; right: number }>({ top: 96, right: tokens.layout.screenPaddingX });
  const grow = useSharedValue(0);

  useEffect(() => {
    grow.value = 0;
    if (open) grow.value = withTiming(1, { duration: reduceMotion ? 0 : 180, easing: Easing.out(Easing.cubic) });
  }, [grow, open, reduceMotion]);

  const style = useAnimatedStyle(() => ({ opacity: grow.value, transform: [{ scale: 0.6 + grow.value * 0.4 }] }));

  const show = () => {
    anchor.current?.measure?.((_x, _y, w, h, x, y) => setAt({ top: Math.min(y + h + 6, height - items.length * tokens.layout.iconTap - 64), right: Math.max(8, width - x - w) }));
    setOpen(true);
  };

  return (
    <View ref={anchor} collapsable={false}>
      {trigger ? trigger(show) : <IconButton icon={icon} accessibilityLabel={label} onPress={show} />}
      <Modal visible={open} transparent animationType="none" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close menu" onPress={() => setOpen(false)} />
        <Animated.View
          accessibilityRole="menu"
          style={[
            {
              position: "absolute",
              ...at,
              minWidth: 208,
              borderRadius: tokens.radii.lg,
              borderWidth: 1,
              borderColor: tokens.colors.stroke,
              backgroundColor: tokens.colors.surfaceAlt,
              paddingVertical: tokens.space[1],
              transformOrigin: "top right",
            },
            style,
          ]}
        >
          {items.map((item) => (
            <HapticPressable
              key={item.label}
              accessibilityRole="menuitem"
              accessibilityLabel={item.label}
              disabled={item.disabled}
              onPress={() => {
                setOpen(false);
                item.onPress();
              }}
              style={{ minHeight: tokens.layout.iconTap, flexDirection: "row", alignItems: "center", gap: tokens.space[3], paddingHorizontal: tokens.space[4] }}
            >
              <Icon name={item.icon} color={tokens.colors.muted} />
              <AppText>{item.label}</AppText>
            </HapticPressable>
          ))}
        </Animated.View>
      </Modal>
    </View>
  );
}

export default OriginMenu;
