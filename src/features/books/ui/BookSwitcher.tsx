import { useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from "react-native-reanimated";

import { AppText } from "@/shared/ui/components/AppText";
import { DecodeText } from "@/shared/ui/components/DecodeText";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { Icon, type IconName } from "@/shared/ui/components/Icon";
import { MoneyAmount } from "@/shared/ui/components/MoneyAmount";
import { useScreenPaddingX } from "@/shared/ui/components/Screen";
import { Skeleton } from "@/shared/ui/components/Skeleton";
import { useUndoToastStore } from "@/shared/ui/state/useUndoToastStore";
import { withAlpha } from "@/shared/ui/theme/color";
import { tokens } from "@/shared/ui/theme/tokens";
import { formatCurrency } from "@/shared/utils/formatCurrency";
import { selectBook } from "../coordinator";
import { useBookOperations } from "../operations";
import { useBooksStore, type Book } from "../store";
import { BookTile } from "./BookTile";
import { useBookUIStore } from "./store";

const CARD = 36;
const PEEK = 7;
/** Cards in the closed stack, and card edges visible in the pile. */
const STACK = 3;
/** Other books in the pile; the last card leads to the full list. */
const MAX_OTHERS = 3;

const ROW = 64;
const ROW_STEP = ROW + tokens.space[2];
const ROW_PEEK = 10;
/** Long enough to see the pile before it opens. */
const HOLD_MS = 180;
const GATHER_MS = 180;
const CLOSE_MS = 260;

type PileCard = { key: string; label: string; title: string; book?: Book; icon?: IconName; current?: boolean; onPress?: () => void };

const initial = (name: string) => (Array.from(name.trim())[0] ?? "?").toUpperCase();

/** The current cash book as a small stack of cards. A tap drops the books down as a pile, which then spreads open. */
export function BookSwitcher() {
  const { books, selectedBookId, ready, error, isManaging: managingBooks, loadBooks } = useBooksStore();
  const book = books.find((b) => b.id === selectedBookId);
  const activeOperations = useBookOperations((s) => s.active);
  const isManaging = managingBooks || activeOperations > 0;
  const reduceMotion = useReducedMotion();
  const paddingX = useScreenPaddingX();
  const anchor = useRef<View>(null);
  const closing = useRef(false);
  const [top, setTop] = useState<number | null>(null);
  const shown = useSharedValue(0);
  const spread = useSharedValue(0);
  const open = top !== null;

  const show = () =>
    anchor.current?.measure((_x, _y, _w, h, _pageX, pageY) => {
      closing.current = false;
      setTop(pageY + h + tokens.space[2]);
      shown.value = reduceMotion ? 1 : withTiming(1, { duration: tokens.motion.fast });
      spread.value = reduceMotion ? 1 : withDelay(HOLD_MS, withSpring(1, tokens.spring.gentle));
    });
  /** `then` waits for the pile to be gone: switching remounts Home, and two native windows must not swap mid-close. */
  const close = (then?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    if (!reduceMotion) {
      spread.value = withTiming(0, { duration: GATHER_MS });
      shown.value = withDelay(GATHER_MS / 2, withTiming(0, { duration: tokens.motion.fast }));
    }
    setTimeout(
      () => {
        shown.value = 0;
        spread.value = 0;
        setTop(null);
        then?.();
      },
      reduceMotion ? 0 : CLOSE_MS
    );
  };

  const scrim = useAnimatedStyle(() => ({ opacity: shown.value }));

  if (!ready && !error)
    return (
      <View accessibilityLabel="Loading cash books">
        <Skeleton width={160} height={44} />
      </View>
    );
  if (!ready || !book)
    return (
      <HapticPressable
        accessibilityRole="button"
        accessibilityLabel="Retry loading cash books"
        onPress={() => {
          void loadBooks().catch(() => {});
        }}
        style={{ minHeight: 44, justifyContent: "center" }}
      >
        <AppText tone="muted">{error ? "Cash books unavailable · Retry" : "No cash book · Retry"}</AppText>
      </HapticPressable>
    );

  const others = books.filter((b) => b.id !== book.id).slice(0, MAX_OTHERS);
  const cards: PileCard[] = [
    { key: book.id, label: `${book.name}, current cash book`, title: book.name, book, current: true },
    ...others.map((b) => ({
      key: b.id,
      label: `Switch to ${b.name}`,
      title: b.name,
      book: b,
      onPress: () => {
        void selectBook(b.id).catch((failure) => useUndoToastStore.getState().showError(failure, "Couldn’t switch cash book."));
      },
    })),
    ...(others.length
      ? []
      : [{ key: "new", label: "New cash book", title: "New cash book", icon: "add" as const, onPress: () => useBookUIStore.getState().open("create") }]),
    { key: "all", label: "All cash books", title: "All cash books", icon: "ellipsis-horizontal", onPress: () => useBookUIStore.getState().open("switcher") },
  ];

  return (
    <View ref={anchor} collapsable={false} style={{ height: 44 }}>
      <HapticPressable
        accessibilityRole="button"
        accessibilityLabel={`Switch cash book, current book ${book.name}`}
        accessibilityState={{ disabled: isManaging, expanded: open }}
        disabled={isManaging}
        onPress={show}
        style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
      >
        <View style={{ width: CARD + PEEK * (STACK - 1), height: CARD }}>
          {Array.from({ length: STACK }, (_, i) => (
            <View
              key={i}
              style={{
                position: "absolute",
                left: i * PEEK,
                zIndex: STACK - i,
                width: CARD,
                height: CARD,
                borderRadius: tokens.radii.sm + 1,
                borderWidth: 1,
                borderColor: tokens.colors.foil,
                backgroundColor: tokens.colors.app,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {i === 0 ? (
                <AppText variant="sm" weight="medium" maxFontSizeMultiplier={1.2} style={{ color: tokens.colors.foil }}>
                  {initial(book.name)}
                </AppText>
              ) : null}
            </View>
          ))}
        </View>
        <View style={{ flexShrink: 1, marginLeft: tokens.space[3] }}>
          <DecodeText text={book.name} variant="base" weight="bold" numberOfLines={1} />
        </View>
      </HapticPressable>

      <Modal visible={open} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => close()}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(tokens.colors.black, 0.55) }, scrim]}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close cash books" onPress={() => close()} />
        </Animated.View>
        <View pointerEvents="box-none" style={{ position: "absolute", top: top ?? 0, left: paddingX, right: paddingX, maxWidth: tokens.layout.container.form, height: cards.length * ROW_STEP }}>
          {cards.map((card, i) => (
            <PileRow key={card.key} card={card} index={i} total={cards.length} shown={shown} spread={spread} onPress={() => close(card.onPress)} />
          ))}
        </View>
      </Modal>
    </View>
  );
}

function PileRow({
  card,
  index,
  total,
  shown,
  spread,
  onPress,
}: {
  card: PileCard;
  index: number;
  total: number;
  shown: SharedValue<number>;
  spread: SharedValue<number>;
  onPress: () => void;
}) {
  const style = useAnimatedStyle(() => {
    const depth = Math.min(index, STACK - 1);
    const piled = 1 - spread.value;
    return {
      opacity: shown.value,
      transform: [{ translateY: (shown.value - 1) * 16 + depth * ROW_PEEK * piled + index * ROW_STEP * spread.value }, { scale: 1 - depth * 0.05 * piled }],
    };
  });

  return (
    <Animated.View style={[{ position: "absolute", top: 0, left: 0, right: 0, zIndex: total - index }, style]}>
      <HapticPressable
        accessibilityRole="button"
        accessibilityLabel={card.label}
        accessibilityState={{ selected: card.current === true }}
        haptic="selection"
        pressOpacity={1}
        onPress={onPress}
        style={{
          height: ROW,
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.space[3],
          paddingHorizontal: tokens.space[3],
          borderRadius: tokens.radii.lg,
          borderWidth: 1,
          borderColor: tokens.colors.stroke,
          backgroundColor: tokens.colors.surfaceAlt,
        }}
      >
        {card.book ? (
          <BookTile icon={card.book.icon} color={card.book.color} />
        ) : (
          <View style={{ width: 40, alignItems: "center" }}>
            <Icon name={card.icon ?? "add"} size={tokens.icon.row} color={tokens.colors.muted} />
          </View>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText weight="semibold" numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {card.title}
          </AppText>
          {card.book?.balanceMinor === undefined ? null : (
            <MoneyAmount size="sm" tone="neutral" color={tokens.colors.muted} value={formatCurrency(card.book.balanceMinor, card.book.currencyCode)} />
          )}
        </View>
        {card.current ? <Icon name="checkmark" size={tokens.icon.row} color={tokens.colors.accent} /> : null}
      </HapticPressable>
    </Animated.View>
  );
}
