import React from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { queryClient } from "@/shared/api/queryClient";
import ProfileScreen from "@/app/(tabs)/settings";
import { useAuthStore } from "@/features/auth/store";
import { normalizeBook, useBooksStore } from "@/features/books/store";
import { useSettingsStore } from "../store";

const mockRouter = { push: jest.fn(), replace: jest.fn(), setParams: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  useFocusEffect: jest.fn(),
}));
jest.mock("@/features/auth/google", () => ({ googleSignInAvailable: false }));

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ user: { id: "profile-user", email: "person@example.com", defaultCurrencyCode: "USD", createdAt: "" } });
  useBooksStore.setState({
    ready: true,
    selectedBookId: "profile-book",
    books: [normalizeBook({ id: "profile-book", name: "Personal", currencyCode: "USD", timezone: "America/Chicago", balanceMinor: 12345 })],
    isManaging: false,
  });
  useSettingsStore.setState({ displayName: "Alex", appearance: "dark" });
});

it("groups account controls, book management, data tools and help while preserving navigation", async () => {
  render(<QueryClientProvider client={queryClient}><ProfileScreen /></QueryClientProvider>);
  await screen.findByRole("header", { name: "Cash books" });
  expect(screen.getByText("Alex")).toBeTruthy();
  expect(screen.getByText("person@example.com")).toBeTruthy();
  for (const title of ["Cash books", "Help"]) {
    expect(screen.getByRole("header", { name: title })).toBeTruthy();
  }
  expect(screen.queryByText("SYNCED")).toBeNull();
  expect(screen.queryByText("Opening balance")).toBeNull();
  expect(screen.queryByText(/support@/)).toBeNull();

  fireEvent.press(screen.getByText("Categories and budgets"));
  expect(mockRouter.push).toHaveBeenLastCalledWith("/(tabs)/categories");
  fireEvent.press(screen.getByText("Import and export"));
  expect(screen.getByText("Export Personal to Excel")).toBeTruthy();
  fireEvent.press(screen.getByText("Import from Excel"));
  expect(mockRouter.push).toHaveBeenLastCalledWith("/modals/import-transactions");
  fireEvent.press(screen.getByText("Contact support"));
  expect(mockRouter.push).toHaveBeenLastCalledWith("/modals/contact-support");
});

it("edits the name in place", async () => {
  render(<QueryClientProvider client={queryClient}><ProfileScreen /></QueryClientProvider>);
  fireEvent.press(await screen.findByLabelText("Alex, edit name"));
  fireEvent.changeText(screen.getByLabelText("Your name"), "Sam Lee");
  fireEvent(screen.getByLabelText("Your name"), "blur");
  expect(screen.getByText("Sam Lee")).toBeTruthy();
  expect(useSettingsStore.getState().displayName).toBe("Sam Lee");
});

it("keeps contact support and update checks reachable when no books are loaded", async () => {
  useBooksStore.setState({ books: [], ready: false });
  render(<QueryClientProvider client={queryClient}><ProfileScreen /></QueryClientProvider>);
  await screen.findByRole("header", { name: "Help" });
  fireEvent.press(screen.getByText("Contact support"));
  expect(mockRouter.push).toHaveBeenCalledWith("/modals/contact-support");
  expect(screen.getByText("Check for updates")).toBeTruthy();
});
