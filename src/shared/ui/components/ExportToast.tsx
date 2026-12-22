import { View } from "react-native";
import { Icon } from "@/shared/ui/components/Icon";

import { tokens } from "@/shared/ui/theme/tokens";
import { useExportToastStore } from "@/shared/ui/state/useExportToastStore";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { ToastFrame } from "@/shared/ui/components/ToastFrame";
import { AppText } from "@/shared/ui/components/AppText";

export function ExportToast() {
  const visible = useExportToastStore((s) => s.visible);
  const message = useExportToastStore((s) => s.message);
  const hide = useExportToastStore((s) => s.hide);

  return (
    <ToastFrame kind="export" visible={visible}>
        <View
          style={{
            height: 34,
            width: 34,
            borderRadius: 17,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: tokens.colors.incomeSoft,
            borderWidth: 1,
            borderColor: tokens.colors.stroke,
          }}
        >
          <Icon name="checkmark-circle-outline" size={18} color={tokens.colors.success} />
        </View>

        <View style={{ flex: 1, marginLeft: 12 }}>
          <AppText variant="sm" weight="semibold">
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

export default ExportToast;
