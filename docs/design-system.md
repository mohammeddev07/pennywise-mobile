# PennyWise Design System

The single contract for how PennyWise looks and behaves. It replaces the older
`UI_CONTRACT.md`. If a screen disagrees with this document, the screen is wrong.

Source of truth in code: **`src/shared/ui/theme/tokens.ts`**. Nothing below is
decorative prose - every value here exists as a token, and screens must read the
token rather than repeat the literal.

---

## 1. The three rules that keep this from drifting

The app previously drifted because three styling idioms coexisted and each
screen picked one. These rules end that.

1. **Never re-declare tokens locally.** A screen must not define
   `const COLORS = {...}`, `const SPACING = {...}` or `const RADIUS = {...}`.
   Import `tokens` and read `tokens.colors.x` / `tokens.space[4]` directly.
2. **Never hardcode a font family string.** `fontFamily: "Sora_700Bold"` is
   banned. Use `<AppText weight="semibold">`, or `fonts.semibold` / `numerals.bold`
   for a raw `Text`/`TextInput`. On Android a named family makes `fontWeight` a
   no-op, so weight _must_ travel through the family - this is a correctness
   rule, not a preference.
3. **Never read a money color directly.** Income/expense color comes from
   `amountColor()` in `src/shared/ui/theme/money.ts`. Never
   `tokens.semantic.expense` at a call site.
4. **Never import an icon library.** The app has exactly one icon set, behind
   `src/shared/ui/components/Icon.tsx`. Importing `lucide-react-native` (or
   anything else) directly at a call site is banned - add the name to `Icon`'s
   map instead.
5. **Never render an amount in the UI face.** Money goes through `MoneyAmount`
   or `HeroAmount`; a currency figure typed straight into an `<AppText>` will
   come out in Schibsted Grotesk and break the type rule below.

Styling idiom: **NativeWind classes for static styling** (they map to
`tailwind.config.js`, which mirrors the tokens), **`tokens.*` in a `style` prop
for computed or dynamic values**. Both are correct; a local token re-map is not.

---

## 2. Color

Graphite and platinum, with green only for money in. Dark and light share every rule;
exact values live in `darkTokens` and `lightColors` in `tokens.ts`.

| Token                          | Dark                  | Light                 | Use                                   |
| ------------------------------ | --------------------- | --------------------- | ------------------------------------- |
| `app`                          | `#17181B`             | `#F2F3F4`             | Screen background                     |
| `surface` / `card`             | `#202225`             | `#FFFFFF`             | Cards, inputs, keypad keys            |
| `surfaceAlt`                   | `#292C30`             | `#E8EAED`             | Secondary buttons, toasts, menus      |
| `text` / `muted` / `subtle`    | `#F1F1F0` / `#ADB1B7` / `#969BA3` | `#1A1C1F` / `#474B52` / `#5F646C` | Text ladder, all 4.5:1 or better |
| `foil`                         | `#CBD3DC`             | `#4A5665`             | Platinum: the seal, the book stack    |
| `accent`                       | `#CBD3DC`             | `#2B3038`             | Links, selection, progress            |
| `income` / `success`           | `#8FCFAE`             | `#1F6B49`             | Money in, a finished save             |
| `brand`                        | `#E3E6EA`             | `#25282D`             | Primary button fill, under `onBrand`  |
| `progress`                     | `#2C5FD0`             | `#2C5FD0`             | A primary button while it is working  |
| `danger`                       | `#EB958B`             | `#A43A30`             | Over budget, negative balance, errors |

**Green is not decoration.** It marks income and a finished save, never an action
or a selection. Category icons are bare outlines in the text color; hue never identifies one.

Ripple: `colors.ripple` on dark surfaces, `colors.rippleOnAccent` on platinum ones.
Never hardcode a ripple color.

**Alpha and SVG.** Plain RN styles accept 8-digit hex. Reanimated's
`interpolateColor` and `react-native-svg` do not reliably - those must use
`withAlpha()` from `theme/color.ts`, which returns `rgba()`.

### Money color - the one rule with teeth

| Meaning                         | Color           | Helper                   |
| ------------------------------- | --------------- | ------------------------ |
| Income amount                   | `income` green  | `amountColor("INCOME")`  |
| Expense amount                  | `text`, with `−` | `amountColor("EXPENSE")` |
| Balance / net, positive or zero | `text`          | `balanceColor(minor)`    |
| Balance / net, negative         | `#FF6B67` red   | `balanceColor(minor)`    |
| Untouched amount being typed    | `subtle`        | `AmountInput` handles it |

**Color is never the only signal.** Every semantic amount renders through
`MoneyAmount`, which prints a `+` or `−` alongside the color. Direction is
readable without perceiving hue.

Spending is neutral and red is kept for something wrong: over budget, a negative
balance, an error. Change it only in `money.ts`.

---

## 3. Typography

**Two faces, split by content type. This is the rule the system hangs on:**

> If the content is a currency amount it is **Sora**.
> If it is a word it is **Schibsted Grotesk**.

Never mix the two inside one text node. The single exception is the hero
amount's `$` prefix, which `HeroAmount` renders as its own node - still Sora,
at roughly half the digit size, in the tertiary color.

Both families load in `src/app/_layout.tsx`. Weight is always carried by the
family name (`fonts.*` for words, `numerals.*` for numbers).

### Words - Schibsted Grotesk

| Variant | Size / line | Weight              | Use                                |
| ------- | ----------- | ------------------- | ---------------------------------- |
| `xs`    | 11 / 15     | semibold, +2 track  | **Caps overlines only** - field labels, section titles |
| `caption` | 12 / 17   | medium, +0.1 track  | Sentence-case helper text, tooltips, axis labels, table cells |
| `sm`    | 13 / 19     | regular             | Secondary text, chips, helper text |
| `base`  | 15 / 21     | regular             | Body; `weight="semibold"` for rows |
| `lg`    | 17 / 23     | bold                | Card and section titles            |
| `xl`    | 20 / 27     | bold                | Section headings                   |
| `2xl`   | 26 / 32     | bold                | Screen titles                      |
| `3xl`   | 30 / 38     | bold                | Largest page title                 |

`xs` is written in caps at the call site (`SectionHeader` does this for you) -
it is the overline, not small body text. Its +2 tracking makes sentence case
read as spaced-out and clips narrow labels, so any sentence-case note uses
`caption`. There is no smaller variant: tiny low-contrast grey text is banned.

### Numbers - Sora

Reached through `MoneyAmount size=…` rather than a text variant, because every
money figure must also pick up its sign and semantic color:

| `size`    | Size / line | Use                                        |
| --------- | ----------- | ------------------------------------------ |
| `sm`      | 13 / 19     | Day subtotals, chart tooltips              |
| `base`    | 15 / 21     | List rows, breakdown amounts               |
| `lg`      | 17 / 23     | Compact stats (Home income/spent)          |
| `xl`      | 20 / 27     | Insights stat tiles                        |
| `2xl`     | 26 / 32     | Amount recap on add step 2                 |
| `amount`  | 44 / 50     | Net figures, the success receipt           |
| `display` | 62 / 64     | Hero balance (`HeroAmount`)                |

The keypad hero is display-L (72) and steps down past six digits -
`amountFontSize()` in `tokens.ts` owns that rule.

Every money size sets `fontVariant: ["tabular-nums"]` so digits do not reflow
while a value counts up or the keypad edits it, and carries negative tracking so
large numbers stay optical rather than airy.

Weight override: `<AppText variant="base" weight="semibold">`. Available
weights: `light` `regular` `medium` `semibold` `bold` `extrabold`.

---

## 4. Spacing

Allowed values only, from `tokens.radii`: `sm` 8, `key` and `md` 12, `lg` 14,
`xl` 20, `pill` 9999. Chips, buttons and inputs use `md`, cards `lg`, sheets `xl`.

Visually equivalent components must share a radius. If two things look like the
same kind of object, they are the same radius.

## 6. Depth - layers, never shadows or glow

Depth comes from the surface ladder and hairlines. `tokens.elevation.*` and
`tokens.glow.*` paint nothing and are kept so existing call sites stay valid.
The bottom navigation is the one place that blurs what scrolls beneath it.

Not every section needs a card.

## 7. Touch targets

Minimum 44×44. Every control lands on one of three height tiers
(`tokens.layout`):

| Tier      | Height | Controls                                                    |
| --------- | ------ | ----------------------------------------------------------- |
| `control` | 56     | `FormField`, `DateTimeField`, `SelectRow`, `SegmentedControl`, `Button size="lg"` |
| `controlSm` | 48   | `Button size="md"`, `IconButton`, header actions            |
| `chip`    | 44     | `FilterChip` (= `minTap`; chips sit in clipped scroll rows, so `hitSlop` cannot help) |

Rows are at least 56 tall, 60 when they carry a label plus a value.

A disabled button keeps a visible surface and mutes only its label
(`subtle`, never faded twice) - it must never fade into the background.
`HapticPressable` fades a disabled bare control to 0.4; a control that paints its
own disabled surface passes `disabledOpacity={1}`.

Focus: `FormField` shows a solid accent border (1px in every state, so nothing
shifts). On web every `HapticPressable` draws a 2px accent inset ring for keyboard
(`:focus-visible`) focus only.

## 7b. Motion

`InkOverlay` (the add button), `ThemeReveal` (a theme change grows over a picture of the old one), `DecodeText` (page titles resolve on focus), `SearchExpand`, `OriginMenu` and `ToastFrame` are the shared effects; reuse them.
Tabs cross-fade with a short shift (`(tabs)/_layout.tsx`); the bar is laid out below the screens: words under a hairline that carries a platinum marker. The marker moves on touch, on the UI thread, before the screen changes.

**Lists are lines, not boxes.** Settings, categories, Review and Trends sit straight on the page with a hairline under each row. `Card` is for a single swipeable or tappable object, such as a Home budget.

`tokens.motion` carries the durations, `tokens.spring` the spring presets
(`snappy` 380/22 · `gentle` 260/28 · `bouncy` 260/12, plus per-control tunings).

Animation communicates an interaction; it does not decorate. **Cause precedes
effect** - the pressed control moves first, the screen answers. Nothing exceeds
400ms except the success moment (~650ms, choreographed in beats). No looping,
pulsing, or bouncing.

Counting figures use `useCountUp`, which animates **only on a data change** -
600ms when a save moves the number. The first value to land is shown as-is (counting
up from 0 flashed a false "$0.00"), returning to a tab never re-counts, and under
**reduced motion** nothing counts, bars do not stagger in, press feedback drops its
scale and sheets fade instead of sliding (`useReducedMotion`).

## 7c. Haptics

**Haptics confirm writes, never reads.** `HapticPressable` defaults to `none`,
so a control that commits something must opt in. The full policy lives in
`tokens.haptics`:

| Fires                                | Feedback              |
| ------------------------------------ | --------------------- |
| Keypad key / backspace               | `impactLight`         |
| Expense ↔ Income toggle              | `impactMedium`        |
| Category chip select                 | `selection`           |
| Bottom bar tab                       | `selection`           |
| Save success                         | `notificationSuccess` |
| Destructive confirm                  | `notificationWarning` |
| Invalid action (Continue at $0)      | `notificationError`   |

**Explicitly silent:** scrolling, opening and closing screens,
filter and time chips, chevron rows, back and close buttons, chart taps, text
field focus, and the success screen's own buttons (the save already fired).

## 7d. Icons

One family: **Lucide**, stroke 1.6, round caps and joins, behind
`shared/ui/components/Icon.tsx`. Sizes come from `tokens.icon`: 22 in the tab
bar and headers, 19 in list rows, 16 in chips and inline.

`Icon` speaks the Ionicons name vocabulary the app already stores - a category
row persists `icon: "fast-food-outline"` and the API returns it that way - so
the map translates rather than forcing a data migration. Unknown names fall
back to the tag glyph.

A category icon sits in a hairline circle (`CategoryIcon`).

## 7e. Emoji

None, anywhere in the interface.

---

## 8. Components

Use these. Do not write a screen-local copy of anything in this list - that is
exactly how the app drifted.

| Component                                          | Purpose                                                           |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| `Screen`                                           | Safe-area screen shell with padding and tab clearance             |
| `ScreenHeader`                                     | Tab-screen title / subtitle / action                              |
| `FlowHeader`                                       | Multi-step modal header with back, title, and progress track      |
| `Sheet`                                            | Modal shell with header, body, footer slots                       |
| `Card`                                             | Rounded surface container, `card` / `surface` / `soft` variants   |
| `Button`                                           | `primary` `secondary` `outline` `ghost` `danger`, sizes `md` `lg` |
| `AppText`                                          | The only text primitive - `variant`, `tone`, `weight`             |
| `FormField`                                        | **The** text field - label, hint, error, disabled, multiline, count, pill |
| `IconButton`                                       | **The** circular icon action (back, close, add, more). Never hand-roll one |
| `LinkButton`                                       | Text-only inline action ("Retry", "View all"); 44px target       |
| `Container` / `Screen width=`                      | Column cap: `form` 520 · `content` 720 · `wide` 1040             |
| `TypeToggle`                                       | Expense/Income switch, colored by `amountColor`                   |
| `SegmentedControl`                                 | Equal-width segments with a sliding, color-crossfading indicator  |
| `FilterChip`                                       | **The** chip - filters, categories, ranges. No screen-local chips |
| `TransactionRow`                                   | The transaction list row                                          |
| `MoneyAmount`                                      | **Every** money figure: sign, semantic color, tabular figures     |
| `StatBlock`                                        | Borderless label + figure, for stats sitting side by side         |
| `SettingsRow`                                      | Settings row: icon, name, value, chevron or lock, hairline below  |
| `BottomNavigation`                                 | The one tab bar. Screens never render their own                   |
| `TrendAreaChart` / `TrendChart`                    | Home's weekly line; Insights' period bars                         |
| `BreakdownRow`                                     | A category's share as a horizontal comparison bar                 |
| `SuccessCheck`                                     | The success mark - one settling animation, never a loop           |
| `CategoryIcon`                                     | Tinted circular icon tile                                         |
| `SelectRow`                                        | Settings and detail rows                                          |
| `NumericKeypad`                                    | Full-width keypad, filled keys, no outlines                       |
| `OdometerAmount`                                   | Animated money display                                            |
| `HapticPressable`                                  | The only pressable - never bare `Pressable`                       |
| `EmptyState` `Skeleton` `UndoToast`                | States and feedback                                               |

Icons are **Lucide only** (through `Icon`, which speaks Ionicons *names*), at one
size per context: `tokens.icon.nav` 22, `row` 19, `chip`/`inline` 16. Do not mix
icon families or import an icon package at a call site.

Every data-backed surface must render **Loading, Error, Empty and Success**.
Loading is `Skeleton`, never a bare spinner in a list.

---

## 9. Navigation rules

These exist because typing in a field used to navigate the user off the screen.

1. **Text input never navigates.** A title, name, note or search field is an
   in-page `TextInput`. It is never a pressable row that pushes a route.
2. **Only a genuine step change navigates.** In the add flow that means exactly
   three things: step 1 → step 2, the full category browser, and the native
   date/time picker.
3. **A flow states where you are.** Multi-step flows use `FlowHeader` with
   `step` and `totalSteps`.
4. **Back is non-destructive.** Returning to an earlier step preserves what was
   entered on the later one.

### Tab bar

`BottomNavigation` shows five slots: **Home · Activity · Add · Review ·
Profile**. `add` is not a route - it opens `/modals/add-transaction`.

`(tabs)/categories` is a registered route that the bar deliberately does not
show: six items left no room for the center action. It is reached from
**Profile → Categories and budgets**, and carries its own back control. If a tab
is ever added or removed, edit `VISIBLE_TABS` in `BottomNavigation.tsx` and give
any hidden route a way in - never leave a screen unreachable.

### Add-transaction flow

```
step 1  /modals/add-transaction          amount only, hero + keypad + type toggle
step 2  /modals/add-transaction/details  title, category, when, payment, note  → saves
        /modals/add-transaction/success  confirmation
```

Pushed from step 2 when asked for, never automatically:
`/modals/add-transaction/category` (full browser) and `/modals/category-editor`.

---

## 10. Currency

**Currency belongs to the book, not the account, and is immutable.**

- Chosen once in `(onboarding)/currency.tsx`, stored as `book.currencyCode`.
- Every screen reads it through `useBookCurrency(bookId?)`. Never read
  `book.currencyCode ?? primaryCurrency` inline.
- `useSettingsStore.primaryCurrency` is a pre-book fallback only, and is not
  user-editable. Settings shows it as a locked, read-only row.

The reason it is immutable: `amountMinor` is stored with no exchange rate, so
switching currency would silently reinterpret every past transaction.

---

## 11. App icon

Icons are generated, not hand-exported. `npm run icons` runs
`scripts/generate-icons.js`, which rasterizes every asset from one vector
description so all sizes stay in sync.

| Asset                          | Size  | Notes                                                      |
| ------------------------------ | ----- | ---------------------------------------------------------- |
| `icon.png`                     | 1024² | Full bleed, opaque, square - the OS applies its own mask   |
| `adaptive-icon.png`            | 1024² | Android foreground, mark inside the 66% safe zone          |
| `adaptive-icon-monochrome.png` | 1024² | Android 13+ themed icon silhouette                         |
| `splash-icon.png`              | 1024² | Carries its own rounded tile (splash ground is `#0B0D0F`) |
| `favicon.png`                  | 48²   | Web                                                        |

Expo generates the per-density Android buckets and the full iOS icon set from
these sources at build time. To change the mark, edit the shape functions in
`scripts/generate-icons.js` and re-run - never edit a PNG by hand.

---

## 12. Review checklist

- [ ] No local `COLORS` / `SPACING` / `RADIUS` map
- [ ] No `"Sora_*"` / `"SchibstedGrotesk_*"` string outside `tokens.ts` and `_layout.tsx`
- [ ] Every currency figure rendered by `MoneyAmount` / `HeroAmount` - so it is
      Sora, tabular and signed. No amount typed into a bare `AppText`
- [ ] Money color via `amountColor` / `balanceColor`
- [ ] No direct `lucide-react-native` import outside `Icon.tsx`
- [ ] Icon sizes from `tokens.icon`; one stroke weight
- [ ] No black drop shadow anywhere; glow only on the add button, a live
      primary CTA, the success check and the highlighted chart bar
- [ ] Haptic fires only on a write; reads are silent
- [ ] Emoji only in the four sanctioned places
- [ ] Gutter from `useScreenPaddingX()`, tab clearance from `useTabBarClearance()`
- [ ] No screen-local chip, field, row, stat or tab bar - use the shared one
- [ ] Radius on the allowed scale, and equal for visually equivalent components
- [ ] Ripple from `colors.ripple` / `colors.rippleOnAccent`
- [ ] `withAlpha()` for any color fed to SVG or `interpolateColor`
- [ ] Loading / empty / error / success all present on data-backed surfaces
- [ ] Touch targets ≥ 44, disabled buttons still visible
- [ ] Currency via `useBookCurrency`
- [ ] Spacing and radius from the allowed sets
- [ ] Repeated patterns use a shared component
- [ ] Loading / Error / Empty / Success all present
- [ ] Text fields do not navigate
- [ ] `npx tsc --noEmit` passes


---

## 11. Layout classes and containers

`useLayoutClass()` (in `Screen`): **compact** < 600 (phones), **medium** 600–1023
(tablet portrait), **expanded** ≥ 1024 (tablet landscape, desktop web).

Width caps are outer widths, gutters included, applied with `Container` or
`Screen width=`. On a phone every cap exceeds the screen, so phones are untouched.

| Cap       | px   | Used by                                                                 |
| --------- | ---- | ----------------------------------------------------------------------- |
| `form`    | 520  | auth, onboarding, add flow, every route-level `Sheet`, `BottomSheetModal`, the tab dock |
| `content` | 720  | Home, Profile, Categories (`Screen` default)                            |
| `wide`    | 1040 | Activity, Insights                                                      |

Per-screen decisions and the reasoning live in `docs/ui-polish-spec.md`.

## 12. Activity table, states, overlays (P2.2)

- **Activity** is a sortable table from 600dp up (`ActivityTable.tsx`): header click -> `nextSort` on the *same*
  applied `SortState` the phone sort sheet edits. Under 680px of content the table scrolls sideways; nothing else does.
- **Data states** are explicit: loading = skeleton; updating = dimmed figures + "UPDATING"; empty book vs no matches
  vs empty date range are three different messages; a failed refresh with rows on screen keeps the rows under a
  "Showing saved results" banner (message from `getApiErrorMessage`, so offline reads "Can't connect"); a failed first
  load is an `EmptyState tone="danger"` with Retry. Figures are never replaced by a zero while loading.
- **Overlays**: Escape closes the topmost layer only (sheet first, then route); `BottomSheetModal` swipes down to
  dismiss; a failed save keeps the draft, shows the error in the always-visible footer and scrolls conflicts/field
  errors into view (`useScrollToError`).

## 13. Verification rules that came out of P2.3

- **Never call `Alert.alert` directly** - it is a silent no-op on web. Use `alertCompat` / `confirmDestructive` (`shared/ui/utils/confirm.ts`).
- **A money figure that is coloured must also carry its sign**, including the amount being typed (`AmountInput`).
- **Every interactive element is >= 44px**; a smaller visual (chart day label, bar) gets a full-size target, not `hitSlop` inside a clipping parent.
- Release builds must pass `npm run release:check` (no mock mode, https API URL with `/api`).
