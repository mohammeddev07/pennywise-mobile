import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type State = {
  /** `${bookId}|${payment key}` of expected payments the user said to skip. */
  ignored: Record<string, true>;
  ignore: (bookId: string, key: string) => void;
};

export const useReviewStore = create<State>()(
  persist(
    (set) => ({
      ignored: {},
      ignore: (bookId, key) => set((s) => ({ ignored: { ...s.ignored, [`${bookId}|${key}`]: true } })),
    }),
    { name: "pennywise_review_v1", version: 1, storage: createJSONStorage(() => AsyncStorage) }
  )
);
