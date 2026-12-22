import { View } from "react-native";
import { bookStyle } from "../constants";
import { Icon } from "@/shared/ui/components/Icon";
import { tokens } from "@/shared/ui/theme/tokens";
export function BookTile({
  icon,
  color,
  size = 40,
}: {
  icon?: string;
  color?: string;
  size?: number;
}) {
  const style = bookStyle(icon, color);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: tokens.colors.stroke,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={style.icon} color={style.color} size={size * 0.5} />
    </View>
  );
}
