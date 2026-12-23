import { useRef, useState } from "react";
import { Appearance, View } from "react-native";

import { SegmentedControl } from "@/shared/ui/components/SegmentedControl";
import { SettingsRow } from "@/shared/ui/components/SettingsRow";
import { useThemeRevealStore } from "@/shared/ui/state/useThemeRevealStore";
import { resolveAppearance, useResolvedAppearance, type AppearancePreference } from "@/shared/ui/theme/appearance";
import { useSettingsStore } from "../store";

const OPTIONS: Array<{ value: AppearancePreference; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** System, light or dark in place. The new theme spreads from the finger. */
export function AppearanceSetting() {
  const appearance = useSettingsStore((s) => s.appearance);
  const setAppearance = useSettingsStore((s) => s.setAppearance);
  const shown = useResolvedAppearance();
  const reveal = useThemeRevealStore((s) => s.reveal);
  // The choice moves at once; the theme follows when its picture is ready.
  const [picked, setPicked] = useState<AppearancePreference | null>(null);
  const touch = useRef({ x: 0, y: 0 });

  const apply = (next: AppearancePreference) => {
    const target = resolveAppearance(next, Appearance.getColorScheme());
    const save = () => {
      setAppearance(next);
      setPicked(null);
    };
    if (target === shown) return save();
    reveal({ ...touch.current, apply: save });
  };
  const choose = (next: AppearancePreference) => {
    if (picked || next === appearance) return;
    setPicked(next);
    if (next !== "system") return apply(next);
    // A fixed choice also overrides what the device reports, so lift it before asking.
    Appearance.setColorScheme("unspecified");
    setTimeout(() => apply("system"), 60);
  };

  return (
    <SettingsRow
      icon="moon-outline"
      label="Appearance"
      right={
        <View
          style={{ width: 216 }}
          onTouchStart={(e) => {
            touch.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
          }}
        >
          <SegmentedControl compact items={OPTIONS} value={picked ?? appearance} onChange={choose} />
        </View>
      }
    />
  );
}
