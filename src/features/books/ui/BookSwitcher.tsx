import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from "react-native-reanimated";

import { AppText } from "@/shared/ui/components/AppText";
import { DecodeText } from "@/shared/ui/components/DecodeText";
import { HapticPressable } from "@/shared/ui/components/HapticPressable";
import { Icon } from "@/shared/ui/components/Icon";
import { Skeleton } from "@/shared/ui/components/Skeleton";
import { useUndoToastStore } from "@/shared/ui/state/useUndoToastStore";
import { tokens } from "@/shared/ui/theme/tokens";
import { selectBook } from "../coordinator";
import { useBookOperations } from "../operations";
import { useBooksStore } from "../store";
import { useBookUIStore } from "./store";

const CARD = 36;
const PEEK = 7;
const SPREAD = CARD + 8;
/** Cards always visible in the closed stack. */
const STACK = 3;
/** Other books dealt out when it opens; the last card leads to the full list. */
const MAX_OTHERS = 3;

const initial = (name: string) => (Array.from(name.trim())[0] ?? "?").toUpperCase();

/** The current cash book as a small stack of cards. A tap deals the other books out; a tap on one switches to it. */
export function BookSwitcher() {
  const { books, selectedBookId, ready, error, isManaging: managingBooks, loadBooks } = useBooksStore();
  const book = books.find((b) => b.id === selectedBookId);
  const activeOperations = useBookOperations((s) => s.active);
  const isManaging = managingBooks || activeOperations > 0;
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const fan = useSharedValue(0);

  useEffect(() => {
    fan.value = reduceMotion ? Number(open) : withSpring(Number(open), tokens.spring.gentle);
  }, [fan, open, reduceMotion]);
  const nameStyle = useAnimatedStyle(() => ({ opacity: 1 - fan.value, transform: [{ translateX: fan.value * 24 }] }));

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
  const cards = [
    { key: book.id, letter: initial(book.name), label: "Close cash books", onPress: () => setOpen(false) },
    ...others.map((b) => ({
      key: b.id,
      letter: initial(b.name),
      label: `Switch to ${b.name}`,
      onPress: () => {
        setOpen(false);
        void selectBook(b.id).catch((failure) => useUndoToastStore.getState().showError(failure, "Couldn’t switch cash book."));
      },
    })),
    {
      key: "all",
      letter: null,
      label: "All cash books",
      onPress: () => {
        setOpen(false);
        useBookUIStore.getState().open("switcher");
      },
    },
  ];
  // A single book still sits on a stack; there is just nothing to deal out.
  while (cards.length < STACK) cards.push({ ...cards[cards.length - 1], key: `blank${cards.length}` });

  return (
    <View style={{ height: 44, flexDirection: "row", alignItems: "center" }}>
      <View style={{ width: CARD + PEEK * (STACK - 1), height: CARD }} importantForAccessibility={open ? "auto" : "no-hide-descendants"} accessibilityElementsHidden={!open}>
        {cards.map((card, i) => (
          <BookCard key={card.key} index={i} total={cards.length} letter={card.letter} label={card.label} onPress={card.onPress} fan={fan} interactive={open} />
        ))}
      </View>
      <Animated.View pointerEvents="none" style={[{ flexShrink: 1, marginLeft: tokens.space[3] }, nameStyle]}>
        <DecodeText text={book.name} variant="base" weight="bold" numberOfLines={1} />
      </Animated.View>
      {open ? null : (
        <HapticPressable
          accessibilityRole="button"
          accessibilityLabel={`Switch cash book, current book ${book.name}`}
          accessibilityState={{ disabled: isManaging, expanded: false }}
          disabled={isManaging}
          onPress={() => (others.length ? setOpen(true) : useBookUIStore.getState().open("switcher"))}
          style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        />
      )}
    </View>
  );
}

function BookCard({
  index,
  total,
  letter,
  label,
  onPress,
  fan,
  interactive,
}: {
  index: number;
  total: number;
  letter: string | null;
  label: string;
  onPress: () => void;
  fan: SharedValue<number>;
  interactive: boolean;
}) {
  const style = useAnimatedStyle(() => {
    const closed = Math.min(index, STACK - 1) * PEEK;
    return { transform: [{ translateX: closed + fan.value * (index * SPREAD - closed) }] };
  });
  // Letters behind the front card would show through while it moves.
  const letterStyle = useAnimatedStyle(() => ({ opacity: index === 0 ? 1 : fan.value }));

  return (
    <Animated.View pointerEvents={interactive ? "auto" : "none"} style={[{ position: "absolute", left: 0, top: 0, zIndex: total - index }, style]}>
      <HapticPressable
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
        pressOpacity={1}
        pressScale={0.92}
        onPress={onPress}
        style={{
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
        <Animated.View style={letterStyle}>
          {letter === null ? (
            <Icon name="ellipsis-horizontal" size={tokens.icon.chip} color={tokens.colors.foil} />
          ) : (
            <AppText variant="sm" weight="medium" maxFontSizeMultiplier={1.2} style={{ color: tokens.colors.foil }}>
              {letter}
            </AppText>
          )}
        </Animated.View>
      </HapticPressable>
    </Animated.View>
  );
}
