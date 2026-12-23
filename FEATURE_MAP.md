# PROJECT FEATURE MAP

## Navigation & Architecture Map
Use this index to instantly identify component locations, UI selectors, and verification routes.

### Example Feature: User Onboarding
- **Directory**: `src/features/onboarding/`
- **Entry Point**: `src/features/onboarding/OnboardingFlow.tsx`
- **DOM Selectors / Test Identifiers**:
  - Main Container: `[data-testid="onboarding-container"]`
  - Submit Button: `[data-testid="onboarding-submit"]`
- **Verification Command**: `npm test -- src/features/onboarding`

### Home snapshot / fast launch
- **Directories**: `src/features/home-snapshot/`, `src/features/auth/token.ts` (local JWT expiry check, `isTokenExpired`, used by `restoreSession`)
- **Entry Points**: `src/app/(tabs)/home.tsx` (`useHomeSnapshot` / `useSaveHomeSnapshot`); the `src/app/_layout.tsx` bootstrap (rehydrates the snapshot and token, then `restoreSession`)
- **Test IDs**: none
- **Storage key**: `pennywise_home_snapshot_v1` (cleared on logout, dropped per book in `purgeBookData`)
- **Verification Command**: `npx jest src/features/home-snapshot src/features/auth src/shared/api`

### HTTP startup and overload behavior
- **Transport**: `src/shared/api/client.ts`, shared by authenticated features.
- **Behavior**: launch/resume requests use one startup timeout; failures never automatically replay an HTTP operation.
- **Test IDs**: none; adapter call counts measure attempts.
- **Verification Command**: `npx jest src/shared/api/__tests__/coldStart.test.ts`

### App updates
- **Directory**: `src/features/app-updates/`
- **Entry Points**: `src/features/app-updates/useAppUpdates.ts`; startup in `src/app/_layout.tsx`, manual checks in `src/app/(tabs)/settings.tsx`, restart banner in `src/shared/ui/components/UpdateToast.tsx`.
- **Behavior**: shared check/download/restart state prevents competing requests; downloaded updates stay ready across screens; unavailable builds and failed downloads/restarts report their actual state.
- **UI selectors**: Settings text `Check for updates`; banner accessibility labels `Restart to apply update` and `Dismiss`.
- **Verification Command**: `npm test -- --runInBand src/features/app-updates`

### Shared bottom sheets and filter motion
- **Components**: `src/shared/ui/components/BottomSheetModal.tsx`, `FilterChip.tsx`, `SegmentedControl.tsx`.
- **Behavior**: sheets fade into their final position, reset drag state on visibility changes, and return from partial swipes without bounce. Filter chips keep their icons stationary; segmented controls default to calm motion.
- **UI selectors**: `sheet-drag-handle` view, `sheet-swipe` gesture, `Close` accessibility label.
- **Verification Command**: `npm test -- --runInBand src/shared/ui src/features/books src/features/transactions`

### Add transaction (two steps)
- **Directory**: `src/features/transactions/` (`addDraftStore.ts`, `history.ts`, `ui/PaymentMethodPicker.tsx`)
- **Entry Points**: `src/app/modals/add-transaction/index.tsx` (amount; `?keep=1` edits a filled draft), `details.tsx` (title, category, date and time, payment, note), `category.tsx` (searchable browser), `success.tsx`.
- **Behavior**: title and category are required. Details shows the four most used categories, `All N` and `New category`. Payment shows methods used before (cash if none); `Add` or a long press reveals the rest. The note stays behind `Add a note`. `Done` returns to the existing tabs.
- **UI selectors**: category chips expose their names as button accessibility labels; `Date and time`; `Edit amount`.
- **Verification Command**: `npx jest src/features/transactions/__tests__/addTransactionFlow.test.tsx src/features/transactions/__tests__/history.test.ts`

### Home
- **Directory**: `src/features/home/ui/` (`Seal.tsx`, `WeekTally.tsx`, `BudgetCarousel.tsx`)
- **Entry Point**: `src/app/(tabs)/home.tsx`
- **Behavior**: the only place to switch cash books (`src/features/books/ui/BookSwitcher.tsx`): a tap drops the books down as a pile that spreads open: the current book, up to three others (or `New cash book` when there is only one), then the full list.
- **UI selectors**: `Switch cash book, current book …`, `Switch to <book>`, `New cash book`, `All cash books`, `Close cash books`, `Total balance …`, `Spent today …`, `Switch to light mode` / `Switch to dark mode` (`src/features/settings/ui/ThemeToggle.tsx`; the change is drawn by `src/shared/ui/components/ThemeReveal.tsx`).
- **Verification Command**: `npx jest homeScreen src/features/books`

### Activity filters
- **Entry Point**: `src/app/(tabs)/transactions.tsx`; every filter opens from `src/features/transactions/ui/ActivityFilterSheet.tsx`.
- **Behavior**: filters sit in the options menu, with their count; the list header shows the range and active filters. Rows swipe left for Duplicate and Delete.
- **UI selectors**: `Activity options` (menu: `Filters`, `Sort`, `Export these results`), `Search transactions`, `Delete <title>`.
- **Verification Command**: `npx jest src/features/transactions/__tests__/ActivityScreen.test.tsx`

### Review (weekly review and repeating payments)
- **Directory**: `src/features/review/` (`reviewModel.ts` compares with usual, `repeats.ts` finds repeating payments, `ui/ReviewPanel.tsx`)
- **Entry Point**: `src/app/(tabs)/analytics.tsx`; `Trends` switches to the month/year explorer.
- **Behavior**: computed on the device from existing endpoints, no AI. Usual is the middle earlier period, and needs history covering it. A payment is asked about from its expected day for two weeks; `Log it` prefills the add flow, `Ignore` skips that date only.
- **Test IDs**: `review-panel`, `found-payments`. **Storage key**: `pennywise_review_v1`.
- **Verification Command**: `npx jest src/features/review src/features/transactions/__tests__/insightsScreen.test.tsx`

### Profile organization and support contact
- **Entry Point**: `src/app/(tabs)/settings.tsx`; account controls in `src/features/settings/ui/`; cash books in `src/features/books/ui/BookManagement.tsx`.
- **Sections**: name (tap to edit, `<name>, edit name`), Appearance, Categories and budgets, Repeating payments, `Import and export` (opens a menu), Cash books, Help (support, updates, sign out). Help and update checks remain available when account data cannot load.
- **UI selectors**: `Book details` toggles fixed book metadata; `Add new book` opens creation; `Contact support` opens the in-app message form at `src/app/modals/contact-support.tsx`.
- **Support address**: `src/features/support/constants.ts` defines the address displayed in the support form. Submission still uses `POST /v1/support/contact`; delivery routing is controlled by the backend, outside this mobile project.
- **Verification Command**: `npm test -- --runInBand src/features/settings src/features/books src/app/modals/__tests__/contact-support.test.tsx`
