import { View } from "react-native";

import { tokens } from "@/shared/ui/theme/tokens";
import { useUpdateToastStore } from "@/shared/ui/state/useUpdateToastStore";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { ToastFrame } from "@/shared/ui/components/ToastFrame";
import { AppText } from "@/shared/ui/components/AppText";
import { Icon } from "@/shared/ui/components/Icon";
import { useAppUpdates } from "@/features/app-updates/useAppUpdates";

export function UpdateToast() {
  const visible = useUpdateToastStore((s) => s.visible);
  const hide = useUpdateToastStore((s) => s.hide);
  const { status, error, applyUpdate } = useAppUpdates();

  return (
    <ToastFrame kind="update" visible={visible}>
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
          <Icon name="tips-and-updates" size={18} color={tokens.colors.success} />
        </View>

        <View style={{ flex: 1, marginLeft: 12 }}>
          <AppText variant="sm" weight="semibold">
            Update ready
          </AppText>
          <AppText variant="sm" tone="muted">
            {error ?? "Restart to apply it."}
          </AppText>
        </View>

        <HapticPressable
          onPress={applyUpdate}
          disabled={status === "restarting"}
          haptic="selection"
          style={{
            marginLeft: tokens.space[2],
            paddingHorizontal: tokens.space[3],
            paddingVertical: tokens.space[2],
            borderRadius: tokens.radii.pill,
            backgroundColor: tokens.colors.neutralSoft,
          }}
          accessibilityRole="button"
          accessibilityLabel="Restart to apply update"
        >
          <AppText variant="sm" weight="semibold">
            {status === "restarting" ? "Restarting..." : error ? "Retry" : "Restart"}
          </AppText>
        </HapticPressable>

        <HapticPressable
          onPress={hide}
          haptic="none"
          style={{
            marginLeft: tokens.space[1],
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

export default UpdateToast;
