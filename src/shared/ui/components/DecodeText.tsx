import { useCallback, useState, type ComponentProps } from "react";
import { useFocusEffect } from "expo-router";
import { useReducedMotion } from "react-native-reanimated";

import { AppText } from "./AppText";

const GLYPHS = "abcdefghijklmnopqrstuvwxyz0123456789";
const STEPS = 14;

function scramble(text: string, step: number) {
  const settled = Math.floor((step / STEPS) * text.length);
  return text.slice(0, settled) + text.slice(settled).replace(/[A-Za-z0-9]/g, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]);
}

/** Text that resolves left to right when it changes or its screen opens. Screen readers only ever get the final words. */
export function DecodeText({ text, ...rest }: { text: string } & Omit<ComponentProps<typeof AppText>, "children">) {
  const reduceMotion = useReducedMotion();
  // Null shows the real text, so nothing is ever stuck scrambled.
  const [shown, setShown] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (reduceMotion) return;
      let step = 0;
      setShown(scramble(text, 0));
      const timer = setInterval(() => {
        step += 1;
        if (step < STEPS) return setShown(scramble(text, step));
        clearInterval(timer);
        setShown(null);
      }, 32);
      return () => {
        clearInterval(timer);
        setShown(null);
      };
    }, [reduceMotion, text])
  );

  return (
    <AppText {...rest} accessibilityLabel={text}>
      {shown ?? text}
    </AppText>
  );
}

export default DecodeText;
