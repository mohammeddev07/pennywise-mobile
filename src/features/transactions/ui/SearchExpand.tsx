import { useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { FormField } from "@/shared/ui/components/FormField";
import { Icon } from "@/shared/ui/components/Icon";
import { IconButton } from "@/shared/ui/components/IconButton";
import { tokens } from "@/shared/ui/theme/tokens";

/** The page header, which steps aside while the search icon unrolls into a field across it. */
export function SearchExpand({
  open,
  value,
  onChange,
  onClose,
  children,
}: {
  open: boolean;
  value: string;
  onChange: (text: string) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const roll = useSharedValue(0);

  useEffect(() => {
    roll.value = withTiming(open ? 1 : 0, { duration: reduceMotion ? 0 : 280, easing: Easing.bezier(0.3, 0, 0.1, 1) });
  }, [open, reduceMotion, roll]);

  const header = useAnimatedStyle(() => ({ opacity: 1 - roll.value, transform: [{ translateX: -32 * roll.value }] }));
  const field = useAnimatedStyle(() => ({ width: 56 + (width - 56) * roll.value, opacity: Math.min(1, roll.value * 4) }));

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ minHeight: tokens.layout.iconTap }}>
      <Animated.View pointerEvents={open ? "none" : "auto"} accessibilityElementsHidden={open} importantForAccessibility={open ? "no-hide-descendants" : "auto"} style={header}>
        {children}
      </Animated.View>
      {open ? (
        <Animated.View style={[{ position: "absolute", right: 0, top: -4, bottom: -4, flexDirection: "row", alignItems: "center", gap: tokens.space[2], overflow: "hidden" }, field]}>
          <FormField
            value={value}
            onChangeText={onChange}
            placeholder="Search title or note"
            accessibilityLabel="Search text"
            autoCorrect={false}
            autoCapitalize="none"
            autoFocus
            returnKeyType="search"
            leftIcon={<Icon name="search" size={tokens.icon.row} color={tokens.colors.muted} />}
            containerStyle={{ flex: 1, minWidth: 0 }}
          />
          <IconButton icon="close" accessibilityLabel="Close search" onPress={onClose} />
        </Animated.View>
      ) : null}
    </View>
  );
}
