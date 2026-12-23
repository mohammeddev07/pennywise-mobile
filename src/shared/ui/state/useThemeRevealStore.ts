import { create } from "zustand";

/** `x` and `y` are from the root view (`measure`'s page values): `measureInWindow` leaves out Android's status bar. */
export type ThemeChange = { x: number; y: number; apply: () => void };

type State = {
  change: ThemeChange | null;
  /** Switches the theme with `apply`, spreading the new look out from a point over the old one. */
  reveal: (change: ThemeChange) => void;
  clear: () => void;
};

export const useThemeRevealStore = create<State>((set, get) => ({
  change: null,
  reveal: (change) => {
    if (get().change) change.apply();
    else set({ change });
  },
  clear: () => set({ change: null }),
}));
