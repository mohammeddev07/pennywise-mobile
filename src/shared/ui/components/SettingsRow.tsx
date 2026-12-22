import React, { type ReactNode } from "react";
import { View } from "react-native";

import { AppText } from "@/shared/ui/components/AppText";
import { MoneyAmount } from "@/shared/ui/components/MoneyAmount";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { tokens } from "@/shared/ui/theme/tokens";
import { Icon, type IconName } from "./Icon";

type Props = {
  label: string;
  value?: string;
  /** Renders a lock instead of a chevron and makes the row non-interactive. */
  locked?: boolean;
  onPress?: () => void;
  tone?: "default" | "danger";
  icon?: IconName;
  right?: ReactNode;
  /**
   * Renders `value` as a currency figure - Sora with tabular figures - rather
   * than as body text. A settings row holding an amount is still an amount.
   */
  valueIsMoney?: boolean;
};

/**
 * One row shape for every settings list: icon, name, current value, then a
 * chevron if it opens something or a lock if it is fixed. Rows sit straight on
 * the page and each draws the hairline under itself; never put them in a card.
 */
export function SettingsRow({
  label,
  value,
  locked,
  onPress,
  tone = "default",
  icon,
  right,
  valueIsMoney,
}: Props) {
  const color = tone === "danger" ? tokens.colors.danger : tokens.colors.text;

  const content = (
    <View
      style={{
        minHeight: 60,
        paddingVertical: tokens.space[2],
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space[4],
        borderBottomWidth: 1,
        borderBottomColor: tokens.colors.divider,
      }}
    >
      {icon ? <Icon name={icon} size={tokens.icon.nav} color={tone === "danger" ? tokens.colors.danger : tokens.colors.muted} /> : null}

      <AppText variant="base" weight="medium" numberOfLines={1} style={{ flexGrow: 1, flexShrink: 0, color }}>
        {label}
      </AppText>

      {value ? (
        valueIsMoney ? (
          <MoneyAmount value={value} tone="neutral" size="sm" weight="semibold" color={tokens.colors.muted} />
        ) : (
          <AppText variant="sm" tone="muted" numberOfLines={1} style={{ flexShrink: 1, textAlign: "right" }}>
            {value}
          </AppText>
        )
      ) : null}

      {right ??
        (locked ? (
          <Icon name="lock-closed" size={tokens.icon.chip} color={tokens.colors.subtle} />
        ) : onPress ? (
          <Icon name="chevron-forward" size={tokens.icon.row} color={tokens.colors.muted} />
        ) : null)}
    </View>
  );

  if (!onPress || locked) return content;

  return (
    <HapticPressable
      onPress={onPress}
      // A chevron row navigates - explicitly silent.
      haptic="none"
      pressScale={0.995}
      android_ripple={{ color: tokens.colors.ripple }}
    >
      {content}
    </HapticPressable>
  );
}

export default SettingsRow;
