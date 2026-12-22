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
import { Button } from "@/shared/ui/components/Button";
import { Card } from "@/shared/ui/components/Card";
import { EmptyState } from "@/shared/ui/components/EmptyState";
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
import { Icon } from "@/shared/ui/components/Icon";
import { Avatar } from "@/shared/ui/components/Avatar";
import { AppearanceSetting } from "@/features/settings/ui/AppearanceSetting";
import { DisplayNameSetting } from "@/features/settings/ui/DisplayNameSetting";
import { ConnectGoogleRow } from "@/features/auth/ui/ConnectGoogleRow";
import { googleSignInAvailable } from "@/features/auth/google";
import { SUPPORT_EMAIL } from "@/features/support/constants";

/** A titled group of settings rows, separated by hairlines. */
function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const items = React.Children.toArray(children);

  return (
    <View style={{ marginTop: tokens.space[6] }}>
      <AppText variant="base" weight="semibold" accessibilityRole="header" style={{ marginBottom: tokens.space[3] }}>
        {title}
      </AppText>
      <Card variant="surface" padding={0} style={{ overflow: "hidden", borderRadius: tokens.radii.lg }}>
        {items.map((child, index) => (
          <View key={index}>
            {child}
            {index !== items.length - 1 ? (
              <View style={{ height: 1, marginLeft: 60, backgroundColor: tokens.colors.divider }} />
            ) : null}
          </View>
        ))}
      </Card>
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
  const displayName = useSettingsStore((s) => s.displayName);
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
                <AppText variant="xl" weight="semibold" numberOfLines={1}>
                  {displayName || "Your account"}
                </AppText>
                <AppText variant="sm" tone="muted" numberOfLines={2} selectable style={{ marginTop: tokens.space[1] }}>
                  {email}
                </AppText>
              </View>
            </View>

            <SettingsGroup title="Account & preferences">
              <DisplayNameSetting />
              <AppearanceSetting />
              {googleSignInAvailable ? <ConnectGoogleRow /> : null}
            </SettingsGroup>

            <View onLayout={(event) => setBooksSectionY(event.nativeEvent.layout.y)}>
              <BookManagement onDrag={setDraggingBook} />
            </View>

            <SettingsGroup title="Your data">
              <SettingsRow
                icon="grid-outline"
                label="Categories & budgets"
                value="Organize this book"
                onPress={() => router.push("/(tabs)/categories")}
              />
              <SettingsRow
                icon="time-outline"
                label="Repeating payments"
                value={repeats.length === 0 ? "None found yet" : `${repeats.length} tracked`}
                onPress={() => router.push("/(tabs)/analytics")}
              />
              <SettingsRow
                icon="download-outline"
                label="Import transactions"
                value="From an .xlsx file"
                onPress={() => router.push("/modals/import-transactions")}
              />
              <SettingsRow
                icon="cloud-upload-outline"
                label="Export transactions"
                value={isExporting ? "Exporting..." : `Save ${selectedBook?.name ?? "this book"} as .xlsx`}
                onPress={isExporting ? undefined : onExport}
              />
            </SettingsGroup>
          </>
        )}

        {/* Help remains reachable while account data is loading. */}
        <SettingsGroup title="Help & app">
          <SettingsRow icon="mail-outline" label="Contact support" value={SUPPORT_EMAIL.replace("@", "@\u200b")} valueLines={2} onPress={() => router.push("/modals/contact-support")} />
          <SettingsRow
            icon="tips-and-updates"
            label="Check for updates"
            value={
              updateStatus === "checking"
                ? "Checking..."
                : updateStatus === "downloading"
                  ? "Downloading..."
                  : updateStatus === "available"
                    ? (updateError ? "Restart failed - tap to retry" : "Update ready - tap to restart")
                    : updateStatus === "restarting"
                      ? "Restarting..."
                      : updateStatus === "unavailable"
                        ? "Updates unavailable in this build"
                        : updateStatus === "up-to-date"
                          ? "You're up to date"
                          : updateStatus === "error"
                            ? "Couldn't check right now"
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
            style={{ marginTop: tokens.space[2], paddingHorizontal: tokens.space[2] }}
          >
            {updateError ?? "In-app updates aren't available in this build. Install the latest release to update the app."}
          </AppText>
        ) : null}

        {/* Sign out sits apart from ordinary settings, and reads destructive. */}
        <View style={{ marginTop: tokens.space[5], alignItems: "center" }}>
          <Button
            label={isSigningOut ? "Signing out…" : "Sign out"}
            variant="ghost"
            onPress={onLogout}
            loading={isSigningOut}
            size="md"
            style={{ width: "auto", paddingHorizontal: tokens.space[5] }}
            leftIcon={<Icon name="log-out-outline" size={tokens.icon.row} color={tokens.colors.danger} />}
          />
        </View>
      </ScrollView>
    </View>
  );
}

export default withBookScope(ProfileScreen, false);
