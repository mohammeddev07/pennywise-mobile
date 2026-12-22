import { useRef } from "react";
import { View } from "react-native";

import { IconButton } from "@/shared/ui/components/IconButton";
import { useInkStore } from "@/shared/ui/state/useInkStore";
import { useResolvedAppearance } from "@/shared/ui/theme/appearance";
import { darkTokens, lightColors } from "@/shared/ui/theme/tokens";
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
      <IconButton
        icon={next === "light" ? "sunny-outline" : "moon-outline"}
        accessibilityLabel={`Switch to ${next} mode`}
        onPress={() => {
          button.current?.measureInWindow((x, y, w, h) =>
            spill({
              x: x + w / 2,
              y: y + h / 2,
              color: next === "light" ? lightColors.app : darkTokens.colors.app,
              onCover: () => setAppearance(next),
            })
          );
        }}
      />
    </View>
  );
}

export default ThemeToggle;
