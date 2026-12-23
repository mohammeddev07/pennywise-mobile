import React from "react";
import { act, render, screen, fireEvent } from "@testing-library/react-native";
import { BookSwitcher } from "../ui/BookSwitcher";
import { useBooksStore, normalizeBook } from "../store";
import { useBookUIStore } from "../ui/store";
import { View } from "react-native";

const settle = () => act(() => void jest.advanceTimersByTime(400));
beforeAll(() => {
  jest.useFakeTimers();
  jest.spyOn(View.prototype as never, "measure" as never).mockImplementation(((done: (...at: number[]) => void) => done(0, 0, 200, 44, 24, 60)) as never);
});
afterAll(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
beforeEach(() => {
  useBooksStore.setState({
    books: [],
    selectedBookId: "",
    ready: false,
    error: null,
    isManaging: false,
  });
  useBookUIStore.getState().close();
});
it("withholds an unvalidated persisted name", () => {
  useBooksStore.setState({
    books: [normalizeBook({ id: "old", name: "Stale" })],
    selectedBookId: "old",
  });
  render(<BookSwitcher />);
  expect(screen.queryByText("Stale")).toBeNull();
});
it("offers a new book and the full list when there is only one", () => {
  useBooksStore.setState({
    books: [normalizeBook({ id: "a", name: "Personal" })],
    selectedBookId: "a",
    ready: true,
  });
  render(<BookSwitcher />);
  fireEvent.press(
    screen.getByLabelText("Switch cash book, current book Personal"),
  );
  expect(screen.getByLabelText("All cash books")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("New cash book"));
  settle();
  expect(useBookUIStore.getState().sheet).toBe("create");
  expect(screen.queryByLabelText("New cash book")).toBeNull();
});
it("does not substitute the first book for an invalid selection", () => {
  useBooksStore.setState({
    books: [normalizeBook({ id: "a", name: "Other book" })],
    selectedBookId: "gone",
    ready: true,
  });
  render(<BookSwitcher />);
  expect(screen.queryByText("Other book")).toBeNull();
  expect(screen.getByLabelText("Retry loading cash books")).toBeTruthy();
});
it("spreads the books open before the full list", () => {
  useBooksStore.setState({
    books: [normalizeBook({ id: "a", name: "Personal" }), normalizeBook({ id: "b", name: "Travel" })],
    selectedBookId: "a",
    ready: true,
  });
  render(<BookSwitcher />);
  fireEvent.press(screen.getByLabelText("Switch cash book, current book Personal"));
  expect(useBookUIStore.getState().sheet).toBeNull();
  expect(screen.getByLabelText("Switch to Travel")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("All cash books"));
  // The pile gathers first, so two native windows never swap mid-close.
  expect(useBookUIStore.getState().sheet).toBeNull();
  settle();
  expect(useBookUIStore.getState().sheet).toBe("switcher");
});
