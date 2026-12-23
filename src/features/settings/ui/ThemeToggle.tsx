import { useRef } from "react";
import { View } from "react-native";

import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { Icon } from "@/shared/ui/components/Icon";
import { useThemeRevealStore } from "@/shared/ui/state/useThemeRevealStore";
import { useResolvedAppearance } from "@/shared/ui/theme/appearance";
import { tokens } from "@/shared/ui/theme/tokens";
import { useSettingsStore } from "../store";

/** Light or dark in one tap: the new theme spreads out from the button. */
export function ThemeToggle() {
  const appearance = useResolvedAppearance();
  const setAppearance = useSettingsStore((s) => s.setAppearance);
  const reveal = useThemeRevealStore((s) => s.reveal);
  const button = useRef<View>(null);
  const next = appearance === "dark" ? "light" : "dark";

  return (
    <View ref={button} collapsable={false}>
      <HapticPressable
        pressScale={0.9}
        accessibilityRole="button"
        accessibilityLabel={`Switch to ${next} mode`}
        onPress={() => {
          button.current?.measure((_x, _y, w, h, x, y) =>
            reveal({ x: x + w / 2, y: y + h / 2, apply: () => setAppearance(next) })
          );
        }}
        style={{ width: tokens.layout.minTap, height: tokens.layout.minTap, alignItems: "center", justifyContent: "center", marginRight: -11 }}
      >
        <Icon name={next === "light" ? "sunny-outline" : "moon-outline"} size={tokens.icon.nav} color={tokens.colors.text} />
      </HapticPressable>
    </View>
  );
}

export default ThemeToggle;
