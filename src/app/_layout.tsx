import { markLaunch } from "@/shared/launchTiming";
import { vars } from "nativewind";
import { useSettingsStore } from "@/features/settings/store";
import { useResolvedAppearance } from "@/shared/ui/theme/appearance";
import { installBookCoordinator, setBookNavigation } from '@/features/books/coordinator';
import { BookSheets } from '@/features/books/ui/BookSheets';
import "react-native-gesture-handler";
import "../../global.css";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Stack, usePathname, router } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { Appearance, Text, TextInput, View } from "react-native";
import { useFonts } from "expo-font";
import {
  Sora_300Light,
  Sora_400Regular,
  Sora_500Medium,
  Sora_600SemiBold,
  Sora_700Bold,
  Sora_800ExtraBold,
} from "@expo-google-fonts/sora";
import {
  SchibstedGrotesk_400Regular,
  SchibstedGrotesk_500Medium,
  SchibstedGrotesk_600SemiBold,
  SchibstedGrotesk_700Bold,
  SchibstedGrotesk_800ExtraBold,
} from "@expo-google-fonts/schibsted-grotesk";

import { fonts, tokens } from "@/shared/ui/theme/tokens";
import { UndoToast } from "@/shared/ui/components/UndoToast";
import { InkOverlay } from "@/shared/ui/components/InkOverlay";
import { ThemeReveal } from "@/shared/ui/components/ThemeReveal";
import { ExportToast } from "@/shared/ui/components/ExportToast";
import { UpdateToast } from "@/shared/ui/components/UpdateToast";
import { useUpdateToastStore } from "@/shared/ui/state/useUpdateToastStore";
import { useAppUpdates } from "@/features/app-updates/useAppUpdates";
import { useAuthStore } from "@/features/auth/store";
import { useBooksStore } from "@/features/books/store";
import { useHomeSnapshotStore } from "@/features/home-snapshot/store";
import { queryClient } from "@/shared/api/queryClient";
import { purgeLegacyTransactionCache } from "@/features/transactions/legacy";

SplashScreen.preventAutoHideAsync().catch(() => {});

function applyDefaultFont() {
  const TextAny = Text as any;
  const TextInputAny = TextInput as any;

  TextAny.defaultProps = TextAny.defaultProps || {};
  TextInputAny.defaultProps = TextInputAny.defaultProps || {};

  // Words default to Schibsted Grotesk. Currency amounts opt into Sora
  // explicitly, via AppText variant="amount*" / "display*" or `numerals.*`.
  TextAny.defaultProps.style = [{ fontFamily: fonts.regular }, TextAny.defaultProps.style].filter(Boolean);
  TextInputAny.defaultProps.style = [{ fontFamily: fonts.regular }, TextInputAny.defaultProps.style].filter(Boolean);
}

export function DataBootstrap() {
  const pathname = usePathname();
  useLayoutEffect(() => installBookCoordinator(), []);
  useLayoutEffect(() => { setBookNavigation(pathname, () => router.replace('/(tabs)/home')); }, [pathname]);
  const userId = useAuthStore((s) => s.user?.id);
  const userCurrency = useAuthStore((s) => s.user?.defaultCurrencyCode);
  const sessionStatus = useAuthStore((s) => s.sessionStatus);
  const onboardingCompleted = useAuthStore((s) => s.onboardingCompleted);
  const loadBooks = useBooksStore((s) => s.loadBooks);
  const ensureBook = useBooksStore((s) => s.ensureBook);

  useEffect(() => {
    if (sessionStatus !== "authenticated" || !userId) return;
    if (onboardingCompleted) {
      ensureBook({
        name: "Personal",
        currencyCode: userCurrency ?? "USD",
        openingBalanceMinor: 0,
      }).catch(() => {});
      return;
    }
    loadBooks().catch(() => {});
  }, [ensureBook, loadBooks, onboardingCompleted, sessionStatus, userId, userCurrency]);

  return null;
}

export default function RootLayout() {
  const screen = useRef<View>(null);
  const appearance = useResolvedAppearance();
  const appearancePreference = useSettingsStore((s) => s.appearance);
  // Native chrome (alerts, keyboards, pickers) follows the in-app choice too.
  useEffect(() => {
    Appearance.setColorScheme?.(appearancePreference === "system" ? "unspecified" : appearancePreference);
  }, [appearancePreference]);
  const sessionStatus = useAuthStore((s) => s.sessionStatus);
  const onboardingCompleted = useAuthStore((s) => s.onboardingCompleted);
  const hydrateAccessToken = useAuthStore((s) => s.hydrateAccessToken);
  const authPersist = useAuthStore.persist;
  const [authStorageHydrated, setAuthStorageHydrated] = useState(() => authPersist.hasHydrated());
  const sessionBootstrapStarted = useRef(false);
  const updateCheckStarted = useRef(false);
  const { status: updateStatus, checkAndDownload } = useAppUpdates();

  const [fontsLoaded, fontError] = useFonts({
    // UI face - every word in the app.
    SchibstedGrotesk_400Regular,
    SchibstedGrotesk_500Medium,
    SchibstedGrotesk_600SemiBold,
    SchibstedGrotesk_700Bold,
    SchibstedGrotesk_800ExtraBold,
    // Display face - currency amounts only.
    Sora_300Light,
    Sora_400Regular,
    Sora_500Medium,
    Sora_600SemiBold,
    Sora_700Bold,
    Sora_800ExtraBold,
  });

  useEffect(() => {
    if (sessionStatus === "unauthenticated") void queryClient.cancelQueries().then(() => queryClient.clear());
  }, [sessionStatus]);

  // The first-100 transactions array persisted by older builds is gone; drop its storage key.
  useEffect(() => {
    void purgeLegacyTransactionCache();
  }, []);

  useEffect(() => {
    const unsubscribe = authPersist.onFinishHydration(() => setAuthStorageHydrated(true));
    if (authPersist.hasHydrated()) setAuthStorageHydrated(true);
    else {
      void Promise.resolve(authPersist.rehydrate()).finally(() => setAuthStorageHydrated(true));
    }
    return unsubscribe;
  }, [authPersist]);

  useEffect(() => {
    if (!authStorageHydrated || sessionBootstrapStarted.current) return;
    sessionBootstrapStarted.current = true;

    void (async () => {
      try {
        await Promise.all([hydrateAccessToken(), useHomeSnapshotStore.persist.rehydrate()]);
        markLaunch("token read");
        useAuthStore.getState().restoreSession();
      } catch {
        await useAuthStore.getState().logout();
      }
    })();
  }, [authStorageHydrated, hydrateAccessToken]);

  useEffect(() => {
    if ((!fontsLoaded && !fontError) || sessionStatus === "resolving") return;
    applyDefaultFont();
    SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError, sessionStatus]);

  // Silent check on cold start - a banner only surfaces if an update is
  // actually there; nothing shown otherwise, and no-op in Expo Go/dev builds.
  useEffect(() => {
    if ((!fontsLoaded && !fontError) || sessionStatus === "resolving" || updateCheckStarted.current) return;
    updateCheckStarted.current = true;
    void checkAndDownload();
  }, [fontsLoaded, fontError, sessionStatus, checkAndDownload]);

  useEffect(() => {
    if (updateStatus === "available") useUpdateToastStore.getState().show();
  }, [updateStatus]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <DataBootstrap />
          <StatusBar style={appearance === "dark" ? "light" : "dark"} />
          <View style={[{ flex: 1, backgroundColor: tokens.colors.app }, vars(Object.fromEntries(Object.entries({ ...tokens.colors,
            accentSoft: tokens.colors.greenSoft, dangerSoft: tokens.colors.redSoft, warningSoft: tokens.colors.amberSoft,
          }).map(([key, value]) => [`--color-${key}`, value])))]}>
            <View ref={screen} collapsable={false} style={{ flex: 1, backgroundColor: tokens.colors.app }}>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: tokens.colors.app },
                }}
              >
                <Stack.Protected guard={sessionStatus === "unauthenticated"}>
                  <Stack.Screen name="(auth)" />
                </Stack.Protected>
                <Stack.Protected guard={sessionStatus === "authenticated" && !onboardingCompleted}>
                  <Stack.Screen name="(onboarding)" />
                </Stack.Protected>
                <Stack.Protected guard={sessionStatus === "authenticated" && onboardingCompleted}>
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen
                    name="modals"
                    options={({ route }) => ({
                      presentation: "modal",
                      // The add button's ink is this one's transition.
                      animation: (route.params as { screen?: string } | undefined)?.screen === "add-transaction/index" ? "none" : "default",
                    })}
                  />
                </Stack.Protected>
              </Stack>

              <BookSheets />
              <UpdateToast />
              <ExportToast />
              <UndoToast />
            </View>
            <InkOverlay />
            <ThemeReveal screen={screen} />
          </View>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
