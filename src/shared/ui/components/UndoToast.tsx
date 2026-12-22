import { View } from "react-native";

import { tokens } from "@/shared/ui/theme/tokens";
import { useUndoToastStore } from "@/shared/ui/state/useUndoToastStore";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { ToastFrame } from "@/shared/ui/components/ToastFrame";
import { AppText } from "@/shared/ui/components/AppText";
import { Icon } from "./Icon";

export function UndoToast() {
  const visible = useUndoToastStore((s) => s.visible);
  const title = useUndoToastStore((s) => s.title);
  const message = useUndoToastStore((s) => s.message);
  const hide = useUndoToastStore((s) => s.hide);

  return (
    <ToastFrame kind="error" visible={visible}>
        <View
          style={{
            height: 34,
            width: 34,
            borderRadius: tokens.radii.key,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: tokens.colors.redSoft,
          }}
        >
          <Icon name="alert-circle-outline" size={18} color={tokens.colors.danger} />
        </View>

        <View style={{ flex: 1, marginLeft: 12 }}>
          <AppText variant="sm" weight="semibold">
            {title}
          </AppText>
          <AppText variant="caption" tone="muted" className="mt-0.5">
            {message}
          </AppText>
        </View>

        <HapticPressable
          onPress={hide}
          haptic="selection"
          style={{
            marginLeft: tokens.space[2],
            alignItems: "center",
            justifyContent: "center",
            borderRadius: tokens.radii.pill,
            width: tokens.layout.minTap,
            height: tokens.layout.minTap,
          }}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          android_ripple={{ color: tokens.colors.ripple, borderless: true }}
        >
          <Icon name="close" size={18} color={tokens.colors.muted} />
        </HapticPressable>
    </ToastFrame>
  );
}

export default UndoToast;
