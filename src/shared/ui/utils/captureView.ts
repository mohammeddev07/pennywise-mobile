import type { RefObject } from "react";
import { Platform, TurboModuleRegistry, type View } from "react-native";

// An installed build older than this module can still receive an update; importing the module there would throw.
const load = () =>
  Platform.OS !== "web" && TurboModuleRegistry.get("RNViewShot")
    ? (require("react-native-view-shot") as typeof import("react-native-view-shot"))
    : null;

/** A picture of a view as it is on screen now, or null where pictures aren't available. */
export async function captureView(view: RefObject<View | null>): Promise<string | null> {
  try {
    return (await load()?.captureRef(view, { format: "jpg", quality: 0.95 })) ?? null;
  } catch {
    return null;
  }
}

export function releaseView(uri: string) {
  load()?.releaseCapture(uri);
}
