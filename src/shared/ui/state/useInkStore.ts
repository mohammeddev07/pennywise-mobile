import { create } from "zustand";

/** `x` and `y` are from the root view (`measure`'s page values): `measureInWindow` leaves out Android's status bar. */
export type Ink = { id: number; x: number; y: number; color: string; onCover: () => void; slow?: boolean };

type State = {
  ink: Ink | null;
  /** Floods the screen with `color` from a point, then runs `onCover` while it hides the change. `slow` lets it be watched. */
  spill: (ink: Omit<Ink, "id">) => void;
  clear: () => void;
};

let nextId = 1;

export const useInkStore = create<State>((set) => ({
  ink: null,
  spill: (ink) => set({ ink: { ...ink, id: nextId++ } }),
  clear: () => set({ ink: null }),
}));
