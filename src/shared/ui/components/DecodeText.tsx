import { useEffect, useState, type ComponentProps } from "react";
import { useReducedMotion } from "react-native-reanimated";

import { AppText } from "./AppText";

const GLYPHS = "abcdefghijklmnopqrstuvwxyz0123456789";
const STEPS = 14;

/** Text that resolves left to right when it changes. Screen readers only ever get the final words. */
export function DecodeText({ text, ...rest }: { text: string } & Omit<ComponentProps<typeof AppText>, "children">) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (reduceMotion) {
      setShown(text);
      return;
    }
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      const settled = Math.ceil((step / STEPS) * text.length);
      setShown(
        text.slice(0, settled) +
          text.slice(settled).replace(/[A-Za-z0-9]/g, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)])
      );
      if (step >= STEPS) clearInterval(timer);
    }, 32);
    return () => clearInterval(timer);
  }, [reduceMotion, text]);

  return (
    <AppText {...rest} accessibilityLabel={text}>
      {shown}
    </AppText>
  );
}

export default DecodeText;
