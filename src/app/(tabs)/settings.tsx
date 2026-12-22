import { captureBookScope } from '@/features/books/coordinator';
import { BookManagement } from '@/features/books/ui/BookManagement';
import { withBookScope } from "@/features/books/ui/BookScope";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { alertCompat } from "@/shared/ui/utils/confirm";
import { tokens } from "@/shared/ui/theme/tokens";
import { AppText } from "@/shared/ui/components/AppText";
import { EmptyState } from "@/shared/ui/components/EmptyState";
import { OriginMenu } from "@/shared/ui/components/OriginMenu";
import { SectionHeader } from "@/shared/ui/components/SectionHeader";
import { ScreenHeader } from "@/shared/ui/components/ScreenHeader";
import { SettingsRow } from "@/shared/ui/components/SettingsRow";
import { Skeleton } from "@/shared/ui/components/Skeleton";
import { useScreenPaddingX, useTabBarClearance } from "@/shared/ui/components/Screen";
import { useBooksStore } from "@/features/books/store";
import { useSettingsStore } from "@/features/settings/store";
import { useAuthStore } from "@/features/auth/store";
import { useRepeatPayments } from "@/features/review/useDuePayments";
import { useAppUpdates } from "@/features/app-updates/useAppUpdates";
import { useUndoToastStore } from "@/shared/ui/state/useUndoToastStore";
import { useExportToastStore } from "@/shared/ui/state/useExportToastStore";
import { exportTransactionsToDevice, ExportCancelledError, MockModeUnsupportedError } from "@/shared/utils/exportFile";
import { Avatar } from "@/shared/ui/components/Avatar";
import { AppearanceSetting } from "@/features/settings/ui/AppearanceSetting";
import { ProfileName } from "@/features/settings/ui/ProfileName";
import { ConnectGoogleRow } from "@/features/auth/ui/ConnectGoogleRow";
import { googleSignInAvailable } from "@/features/auth/google";

/** Settings rows on the page, under an optional heading. */
function SettingsGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: title ? tokens.space[7] : tokens.space[2] }}>
      {title ? <SectionHeader title={title} /> : null}
      {children}
    </View>
  );
}

function ProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const scrollRef = useRef<ScrollView>(null);
  const [booksSectionY, setBooksSectionY] = useState<number | null>(null);
  useEffect(() => {
    if (params.section === 'books' && booksSectionY !== null) {
      scrollRef.current?.scrollTo({ y: booksSectionY, animated: true });
      router.setParams({ section: undefined });
    }
  }, [params.section, booksSectionY, router]);
  const [draggingBook, setDraggingBook] = useState(false);
  const insets = useSafeAreaInsets();
  const paddingX = useScreenPaddingX();
  const tabClearance = useTabBarClearance();

  const books = useBooksStore((s) => s.books);
  const selectedBookId = useBooksStore((s) => s.selectedBookId);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const avatarSeed = useSettingsStore((s) => s.avatarSeed);
  const shuffleAvatar = useSettingsStore((s) => s.shuffleAvatar);
  const showError = useUndoToastStore((s) => s.showError);
  const showExportSuccess = useExportToastStore((s) => s.showSuccess);
  const { status: updateStatus, error: updateError, checkAndDownload, applyUpdate } = useAppUpdates();

  const booksPersist = (useBooksStore as any).persist;
  const settingsPersist = (useSettingsStore as any).persist;

  const [booksHydrated, setBooksHydrated] = useState<boolean>(() => booksPersist?.hasHydrated?.() ?? true);
  const [settingsHydrated, setSettingsHydrated] = useState<boolean>(() => settingsPersist?.hasHydrated?.() ?? true);
  const [hydrationError, setHydrationError] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const unsubs: Array<() => void> = [];

    if (booksPersist?.onFinishHydration) {
      const unsub = booksPersist.onFinishHydration(() => setBooksHydrated(true));
      unsubs.push(unsub);
      if (booksPersist?.hasHydrated && !booksPersist.hasHydrated()) booksPersist?.rehydrate?.();
    }

    if (settingsPersist?.onFinishHydration) {
      const unsub = settingsPersist.onFinishHydration(() => setSettingsHydrated(true));
      unsubs.push(unsub);
      if (settingsPersist?.hasHydrated && !settingsPersist.hasHydrated()) settingsPersist?.rehydrate?.();
    }

    const timeoutId = setTimeout(() => {
      const booksReady = booksPersist?.hasHydrated ? booksPersist.hasHydrated() : true;
      const settingsReady = settingsPersist?.hasHydrated ? settingsPersist.hasHydrated() : true;
      if (!booksReady || !settingsReady) {
        setHydrationError(true);
      }
    }, 3000);

    return () => {
      clearTimeout(timeoutId);
      for (const unsub of unsubs) unsub?.();
    };
  }, [booksPersist, settingsPersist]);

  const retryHydration = () => {
    setHydrationError(false);
    setBooksHydrated(booksPersist?.hasHydrated?.() ?? true);
    setSettingsHydrated(settingsPersist?.hasHydrated?.() ?? true);
    booksPersist?.rehydrate?.();
    settingsPersist?.rehydrate?.();
  };

  const hydrated = booksHydrated && settingsHydrated;

  const booksReady = useBooksStore(s => s.ready);
  const selectedBook = useMemo(() => !booksReady ? null : books.find((b) => b.id === selectedBookId) ?? null, [books, selectedBookId, booksReady]);

  const onExport = async () => {
    if (isExporting || !selectedBook) return;
    const isCurrent = captureBookScope();
    setIsExporting(true);
    try {
      const { fileName } = await exportTransactionsToDevice(selectedBook.id);
      if (isCurrent()) showExportSuccess(`Saved ${fileName}`);
    } catch (error) {
      if (!isCurrent()) return;
      if (error instanceof ExportCancelledError) {
        // no-op
      } else if (error instanceof MockModeUnsupportedError) {
        showError(error, error.message);
      } else {
        showError(error, "Couldn't export transactions.");
      }
    } finally {
      setIsExporting(false);
    }
  };

  const onLogout = () => {
    alertCompat("Log out?", "You’ll need to sign in again to access your books.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out",
        style: "destructive",
        onPress: async () => {
          setIsSigningOut(true);
          try {
            await logout();
            router.replace("/(auth)/login");
          } catch (error) {
            showError(error, "Couldn’t clear all local account data. Please try again.");
          } finally {
            setIsSigningOut(false);
          }
        },
      },
    ]);
  };

  const repeats = useRepeatPayments();
  const email = user?.email ?? "Email unavailable";

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: tokens.colors.app,
        paddingTop: insets.top + tokens.layout.screenPadTop,
      }}
    >
      <ScrollView
        ref={scrollRef}
        scrollEnabled={!draggingBook}
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: paddingX,
          paddingBottom: tabClearance,
          width: "100%",
          maxWidth: tokens.layout.container.content,
          alignSelf: "center",
        }}
      >
        <ScreenHeader title="Profile" />

        {hydrationError ? (
          <View style={{ marginTop: tokens.space[8] }}>
            <EmptyState
              title="Couldn’t load profile"
              message="Retry to refresh books and settings."
              actionLabel="Retry"
              tone="danger"
              onAction={retryHydration}
            />
          </View>
        ) : !hydrated ? (
          <View style={{ marginTop: tokens.space[6], gap: tokens.space[4] }}>
            <Skeleton height={88} borderRadius={20} />
            <Skeleton height={180} borderRadius={20} />
            <Skeleton height={60} borderRadius={20} />
          </View>
        ) : books.length === 0 ? (
          <View style={{ marginTop: tokens.space[8] }}>
            <EmptyState
              title="Cash book unavailable"
              message="Return home and retry while the app restores your account."
              actionLabel="Return home"
              tone="danger"
              onAction={() => router.replace("/(tabs)/home")}
            />
          </View>
        ) : (
          <>
            {/* Account */}
            <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: tokens.space[5], gap: tokens.space[4] }}>
              <Avatar seed={avatarSeed} size={64} onShuffle={shuffleAvatar} />

              <View style={{ flex: 1 }}>
                <ProfileName />
                <AppText variant="sm" tone="muted" numberOfLines={2} selectable>
                  {email}
                </AppText>
              </View>
            </View>

            <SettingsGroup>
              <AppearanceSetting />
              <SettingsRow icon="bar-chart-outline" label="Categories and budgets" onPress={() => router.push("/(tabs)/categories")} />
              <SettingsRow
                icon="time-outline"
                label="Repeating payments"
                value={repeats.length ? String(repeats.length) : undefined}
                onPress={() => router.push("/(tabs)/analytics")}
              />
              <OriginMenu
                trigger={(open) => (
                  <SettingsRow icon="swap-vertical" label="Import and export" value={isExporting ? "Exporting..." : undefined} onPress={isExporting ? undefined : open} />
                )}
                items={[
                  { label: "Import from Excel", icon: "download-outline", onPress: () => router.push("/modals/import-transactions") },
                  { label: `Export ${selectedBook?.name ?? "this book"} to Excel`, icon: "cloud-upload-outline", onPress: () => void onExport() },
                ]}
              />
              {googleSignInAvailable ? <ConnectGoogleRow /> : null}
            </SettingsGroup>

            <View onLayout={(event) => setBooksSectionY(event.nativeEvent.layout.y)}>
              <BookManagement onDrag={setDraggingBook} />
            </View>
          </>
        )}

        {/* Help remains reachable while account data is loading. */}
        <SettingsGroup title="Help">
          <SettingsRow icon="mail-outline" label="Contact support" onPress={() => router.push("/modals/contact-support")} />
          <SettingsRow
            icon="tips-and-updates"
            label="Check for updates"
            value={
              updateStatus === "checking"
                ? "Checking..."
                : updateStatus === "downloading"
                  ? "Downloading..."
                  : updateStatus === "available"
                    ? (updateError ? "Retry restart" : "Restart to update")
                    : updateStatus === "restarting"
                      ? "Restarting..."
                      : updateStatus === "unavailable"
                        ? "Unavailable"
                        : updateStatus === "up-to-date"
                          ? "Up to date"
                          : updateStatus === "error"
                            ? "Couldn't check"
                            : undefined
            }
            onPress={
              updateStatus === "checking" || updateStatus === "downloading" || updateStatus === "restarting"
                ? undefined
                : updateStatus === "available"
                  ? applyUpdate
                  : checkAndDownload
            }
          />
        </SettingsGroup>
        {updateError || updateStatus === "unavailable" ? (
          // SettingsRow's value is a single truncated line - a multiword diagnostic
          // (channel/runtime-version/network detail) needs to wrap in full to be useful.
          <AppText
            variant="sm"
            tone={updateError ? "danger" : "muted"}
            style={{ marginVertical: tokens.space[2] }}
          >
            {updateError ?? "In-app updates aren't available in this build. Install the latest release to update the app."}
          </AppText>
        ) : null}

        <SettingsRow
          icon="log-out-outline"
          label={isSigningOut ? "Signing out..." : "Sign out"}
          tone="danger"
          right={<View />}
          onPress={isSigningOut ? undefined : onLogout}
        />
      </ScrollView>
    </View>
  );
}

export default withBookScope(ProfileScreen, false);
