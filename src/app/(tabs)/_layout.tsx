import { Easing } from "react-native";
import { Tabs } from "expo-router";
import BottomNavigation from "@/shared/ui/components/BottomNavigation";
import { useResolvedAppearance } from "@/shared/ui/theme/appearance";
import { tokens } from "@/shared/ui/theme/tokens";

export default function TabsLayout() {
  useResolvedAppearance();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: "shift",
        transitionSpec: { animation: "timing", config: { duration: 220, easing: Easing.out(Easing.cubic) } },
        // The two screens cross-fade; without this the gap between them flashes white.
        sceneStyle: { backgroundColor: tokens.colors.app },
      }}
      tabBar={(props) => <BottomNavigation {...props} />}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="transactions" />
      <Tabs.Screen name="analytics" />
      <Tabs.Screen name="categories" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
