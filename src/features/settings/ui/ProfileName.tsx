import { useState } from "react";
import { TextInput } from "react-native";

import { AppText } from "@/shared/ui/components/AppText";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { Icon } from "@/shared/ui/components/Icon";
import { tokens } from "@/shared/ui/theme/tokens";
import { DISPLAY_NAME_MAX, useSettingsStore } from "../store";

/** The account name, edited where it stands. Saved as it is typed, on this device only. */
export function ProfileName() {
  const displayName = useSettingsStore((s) => s.displayName);
  const setDisplayName = useSettingsStore((s) => s.setDisplayName);
  const [draft, setDraft] = useState<string | null>(null);

  if (draft !== null)
    return (
      <TextInput
        accessibilityLabel="Your name"
        value={draft}
        onChangeText={(text) => {
          setDraft(text);
          setDisplayName(text);
        }}
        onBlur={() => setDraft(null)}
        placeholder="Your name"
        placeholderTextColor={tokens.colors.subtle}
        selectionColor={tokens.colors.accent}
        autoCapitalize="words"
        autoFocus
        maxLength={DISPLAY_NAME_MAX}
        returnKeyType="done"
        style={[tokens.typography.xl, { height: 32, padding: 0, color: tokens.colors.text }]}
      />
    );

  return (
    <HapticPressable
      accessibilityRole="button"
      accessibilityLabel={displayName ? `${displayName}, edit name` : "Add your name"}
      hitSlop={{ top: 8, bottom: 4 }}
      onPress={() => setDraft(displayName)}
      style={{ height: 32, flexDirection: "row", alignItems: "center", gap: tokens.space[2] }}
    >
      <AppText variant="xl" weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
        {displayName || "Add your name"}
      </AppText>
      <Icon name="pencil" size={14} color={tokens.colors.muted} />
    </HapticPressable>
  );
}
