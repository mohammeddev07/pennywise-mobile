import { act, fireEvent, render } from "@testing-library/react-native";
import { createRef } from "react";
import { Image, type View } from "react-native";

import { ThemeReveal } from "../components/ThemeReveal";
import { useThemeRevealStore } from "../state/useThemeRevealStore";
import { captureView, releaseView } from "../utils/captureView";

jest.mock("../utils/captureView", () => ({ captureView: jest.fn(), releaseView: jest.fn() }));
// The library's own mock makes a new shared value on every render; the real one keeps it.
jest.mock("react-native-reanimated", () => ({
  ...require("react-native-reanimated/mock"),
  useReducedMotion: () => false,
  useSharedValue: (initial: number) => require("react").useRef({ value: initial }).current,
}));
const capture = captureView as jest.Mock;

const screenRef = createRef<View>();
const tick = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  useThemeRevealStore.setState({ change: null });
});
afterEach(() => jest.useRealTimers());

it("keeps the old look up, and only then switches and spreads the new one over it", async () => {
  capture.mockResolvedValueOnce("before.jpg").mockResolvedValueOnce("after.jpg");
  const apply = jest.fn();
  const view = render(<ThemeReveal screen={screenRef} />);
  act(() => useThemeRevealStore.getState().reveal({ x: 10, y: 10, apply }));
  await tick(0);

  const images = () => view.UNSAFE_queryAllByType(Image);
  expect(images().map((i) => i.props.source.uri)).toEqual(["before.jpg"]);
  expect(apply).not.toHaveBeenCalled();

  fireEvent(images()[0], "load");
  await tick(0);
  expect(apply).toHaveBeenCalledTimes(1);

  await tick(150);
  const [old, ...ink] = images();
  expect(old.props.source.uri).toBe("before.jpg");
  expect(new Set(ink.map((i) => i.props.source.uri))).toEqual(new Set(["after.jpg"]));
  ink.forEach((i) => fireEvent(i, "load"));
  await tick(1000);
  expect(images()).toHaveLength(0);
  expect((releaseView as jest.Mock).mock.calls.map(([uri]) => uri)).toEqual(["before.jpg", "after.jpg"]);
});

it("still switches when no picture can be taken", async () => {
  capture.mockResolvedValue(null);
  const apply = jest.fn();
  render(<ThemeReveal screen={screenRef} />);
  act(() => useThemeRevealStore.getState().reveal({ x: 10, y: 10, apply }));
  await tick(0);
  expect(apply).toHaveBeenCalledTimes(1);
  expect(useThemeRevealStore.getState().change).toBeNull();
});

it("switches at once when asked again mid-change", () => {
  const second = jest.fn();
  useThemeRevealStore.setState({ change: { x: 0, y: 0, apply: jest.fn() } });
  useThemeRevealStore.getState().reveal({ x: 0, y: 0, apply: second });
  expect(second).toHaveBeenCalledTimes(1);
});
