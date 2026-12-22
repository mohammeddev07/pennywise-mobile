import { useRef } from "react";
import { View } from "react-native";

import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { Icon } from "@/shared/ui/components/Icon";
import { useInkStore } from "@/shared/ui/state/useInkStore";
import { useResolvedAppearance } from "@/shared/ui/theme/appearance";
import { darkTokens, lightColors, tokens } from "@/shared/ui/theme/tokens";
import { useSettingsStore } from "../store";

/** Light or dark in one tap: the new theme spreads out from the button. */
export function ThemeToggle() {
  const appearance = useResolvedAppearance();
  const setAppearance = useSettingsStore((s) => s.setAppearance);
  const spill = useInkStore((s) => s.spill);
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
            spill({
              x: x + w / 2,
              y: y + h / 2,
              color: next === "light" ? lightColors.app : darkTokens.colors.app,
              onCover: () => setAppearance(next),
              slow: true,
            })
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
