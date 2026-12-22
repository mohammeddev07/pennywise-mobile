import { getResolvedAppearance } from "./appearance";
import type { TextStyle } from "react-native";

/**
 * Type families.
 *
 * Two faces, split by content type - this is the rule the whole system hangs
 * on: **if the content is a currency amount it is Sora; if it is a word it is
 * Schibsted Grotesk.** Never mix within one text node, except the small "$"
 * prefix (Sora, tertiary color, roughly half the number size).
 *
 * Weight is always encoded in the family name. On Android a named font family
 * makes `fontWeight` a no-op, so weight *must* travel through the family -
 * this is a correctness rule, not a preference.
 */
export const fonts = {
  light: "SchibstedGrotesk_400Regular",
  regular: "SchibstedGrotesk_400Regular",
  medium: "SchibstedGrotesk_500Medium",
  semibold: "SchibstedGrotesk_600SemiBold",
  bold: "SchibstedGrotesk_700Bold",
  extrabold: "SchibstedGrotesk_800ExtraBold",
} as const;

/** Sora. Numerals only - amounts, balances, keypad digits, chart values. */
export const numerals = {
  light: "Sora_300Light", // large figures
  regular: "Sora_400Regular",
  medium: "Sora_500Medium",
  semibold: "Sora_600SemiBold",
  bold: "Sora_700Bold",
  extrabold: "Sora_800ExtraBold",
} as const;

// Declared separately so `as const` below does not widen it to a readonly
// tuple, which would not satisfy TextStyle["fontVariant"].
const TABULAR: "tabular-nums"[] = ["tabular-nums"];

const NO_GLOW = {
  shadowColor: "transparent",
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
} as const;

/**
 * Graphite and platinum. Green appears only on money coming in and a finished save.
 *
 * Every color in the app comes from here. Keys are stable - screens were
 * written against `colors.surface`, `colors.stroke`, `semantic.income` and so
 * on, so retheming happens in this file (plus its mirror in
 * tailwind.config.js) rather than screen by screen.
 *
 * Alpha is expressed as 8-digit hex because several call sites build tints by
 * concatenating (`${color}22`); keeping every base color a plain 6-digit hex
 * keeps that pattern valid.
 */
export const darkTokens = {
  colors: {
    // Elevation ladder. Nothing in the app should invent a background between
    // these four steps. Depth is layer + hairline + (for the accent only)
    // glow - never a black drop shadow.
    app: "#17181B",
    surface: "#202225",
    card: "#202225",
    surfaceAlt: "#292C30",
    surfacePressed: "#34383D",

    // Ink used *on top of* the brand fill (primary buttons, the add button).
    ink: "#17181B",
    onAccent: "#17181B",

    // Hairlines. Borders are slightly stronger than dividers so a card edge
    // still reads while an in-card separator stays quiet.
    stroke: "#FFFFFF1C",
    divider: "#FFFFFF14",
    // Top-edge highlight that gives each surface layer its lift. Applied as a
    // 1px inner top border, never as a shadow.
    edgeHighlight: "#FFFFFF14",

    // Text ladder: primary / secondary / tertiary. All clear 4.5:1 on every surface.
    text: "#F1F1F0",
    muted: "#ADB1B7",
    subtle: "#969BA3",

    // Brand. Reserved for primary actions, active nav, selection and success -
    // not for decoration.
    accent: "#CBD3DC",
    accentPressed: "#AEB7C1",
    // Fill of a primary button: platinum on graphite, graphite on light.
    brand: "#E3E6EA",
    brandPressed: "#C6CBD1",
    onBrand: "#17181B",

    // Money semantics.
    income: "#8FCFAE",
    danger: "#EB958B",
    dangerPressed: "#D67C72",
    warning: "#DDB36A",
    success: "#8FCFAE",

    // Platinum detail: engraving, tally marks, active navigation.
    foil: "#CBD3DC",
    // Work in progress, only while a save is running.
    progress: "#2C5FD0",

    black: "#000000",
    white: "#FFFFFF",

    // Soft tints. On a dark ground these are alpha washes rather than pastel
    // fills, so they sit on any surface without banding.
    greenSoft: "#CBD3DC1F",
    incomeSoft: "#8FCFAE1F",
    redSoft: "#EB958B1F",
    amberSoft: "#DDB36A1F",
    blueSoft: "#5B87F01F",
    purpleSoft: "#8B5CF61F",
    neutralSoft: "#FFFFFF0D",

    // Android ripple. Light on dark surfaces, dark on platinum ones.
    ripple: "#FFFFFF14",
    rippleOnAccent: "#17181B26",
  },

  semantic: {
    bg: "#17181B",
    surface: "#202225",
    surfaceAlt: "#292C30",
    surfacePressed: "#34383D",
    text: "#F1F1F0",
    textMuted: "#ADB1B7",
    textSubtle: "#969BA3",
    border: "#FFFFFF1C",
    divider: "#FFFFFF14",
    primary: "#CBD3DC",
    primaryPressed: "#AEB7C1",
    primarySoft: "#CBD3DC1F",
    danger: "#EB958B",
    dangerSoft: "#EB958B1F",
    warning: "#DDB36A",
    warningSoft: "#DDB36A1F",
    success: "#8FCFAE",
    info: "#5B87F0",
    infoSoft: "#5B87F01F",
    purple: "#8B5CF6",
    purpleSoft: "#8B5CF61F",
    neutralSoft: "#FFFFFF0D",
    ink: "#17181B",

    // Money semantics. Applied everywhere a signed amount is displayed via
    // `amountColor()` in @/shared/ui/theme/money - never read these directly
    // from a screen, so the whole app can be re-tuned from one place.
    income: "#8FCFAE",
    // Spending is the normal case, so it reads as text; red means over budget or destructive.
    expense: "#F1F1F0",
  },

  /**
   * Category identity colors. A category icon never floats bare: it sits in a
   * 30-44px circle filled with its color at ~13% alpha, with the icon stroked
   * in the full color. These are identity, not brand - they are the only place
   * outside the money semantics where a non-brand hue is allowed.
   */
  category: {
    food: "#FFB35C",
    groceries: "#9BD881",
    personalCare: "#7FD4E8",
    rent: "#B49CFF",
    transport: "#7EA6FF",
    fun: "#FF9ECF",
    health: "#6FE5C9",
    other: "#A8B0BC",
  },

  // 8-point spacing. Nothing outside this scale.
  space: {
    0: 0,
    1: 4, // micro
    2: 8, // compact
    3: 12, // related items
    4: 16, // standard
    5: 20,
    6: 24, // screen gutter / section spacing
    7: 32, // major separation
    8: 40,
  },

  /**
   * Allowed radii only. Equivalent components must share a value.
   */
  radii: {
    sm: 8, // small chips, tiny tiles
    key: 12, // keypad keys
    md: 12, // inputs, fields, buttons with a fixed width
    lg: 14, // cards
    xl: 20, // sheets
    pill: 9999, // pills, filter chips
  },

  /**
   * Type scale.
   *
   * `display*` and `amount*` are Sora and carry tabular figures so a counting
   * or edited value never reflows. Everything else is Schibsted Grotesk.
   * Weight is baked into `fontFamily` because Android ignores `fontWeight`
   * once a named family is set; `AppText`'s `weight` prop swaps the family.
   */
  typography: {
    // Small label. Sentence case.
    xs: { fontSize: 12, lineHeight: 16, fontFamily: fonts.medium, letterSpacing: 0.1 },
    // Caption: helper text, tooltips, axis labels, table cells.
    caption: { fontSize: 12, lineHeight: 17, fontFamily: fonts.medium, letterSpacing: 0.1 },
    // Body / meta
    sm: { fontSize: 13, lineHeight: 19, fontFamily: fonts.regular },
    // Row title / button label
    base: { fontSize: 15, lineHeight: 21, fontFamily: fonts.regular },
    // Section title
    lg: { fontSize: 17, lineHeight: 23, fontFamily: fonts.semibold, letterSpacing: -0.2 },
    xl: { fontSize: 20, lineHeight: 27, fontFamily: fonts.semibold, letterSpacing: -0.3 },
    // Screen title
    "2xl": { fontSize: 26, lineHeight: 32, fontFamily: fonts.medium, letterSpacing: -0.6 },
    "3xl": { fontSize: 30, lineHeight: 38, fontFamily: fonts.medium, letterSpacing: -0.8 },

    // ---- Money. Sora, tabular. ----
    // Amount S: list rows, compact stats.
    amountSm: {
      fontSize: 15,
      lineHeight: 20,
      fontFamily: numerals.medium,
      fontVariant: TABULAR,
    },
    // Display M: net figures, the success receipt.
    amount: {
      fontSize: 44,
      lineHeight: 50,
      fontFamily: numerals.light,
      letterSpacing: -1.2,
      fontVariant: TABULAR,
    },
    // Display XL: the balance on Home.
    display: {
      fontSize: 62,
      lineHeight: 64,
      fontFamily: numerals.light,
      letterSpacing: -1,
      fontVariant: TABULAR,
    },
    // Display L: the value being typed in the add flow. Autoshrinks past 6
    // digits - see `amountFontSize()` below.
    displayLg: {
      fontSize: 72,
      lineHeight: 74,
      fontFamily: numerals.light,
      letterSpacing: -2,
      fontVariant: TABULAR,
    },
  },

  layout: {
    screenPaddingX: 24,
    screenPaddingXCompact: 20,
    screenPadTop: 8,
    screenPadBottom: 16,
    sectionGap: 28,
    cardPadding: 20,
    cardGap: 12,
    listRowHeight: 72,
    minTap: 44,
    iconTap: 48,
    // Height tiers. Every interactive control lands on exactly one of these.
    controlHeight: 56, // inputs, select rows, segmented control, large buttons
    controlHeightSm: 48, // compact buttons, icon buttons, header actions
    // Filter chips and pill tags. Equal to `minTap`: chips sit in clipped
    // horizontal scroll rows, where hitSlop cannot extend past the row, so the
    // visible chip has to be the 44px target itself.
    chipHeight: 44,
    keyHeight: 60, // keypad key
    maxContentWidth: 520,
    /**
     * Outer width caps (gutters included) per screen class - see `Container`.
     * `form` is the 520 column: anything you type into stays one readable
     * column on tablet and web. `content` suits list/settings pages, `wide`
     * is for analytical screens (Activity, Insights) that gain from room.
     * On a phone every cap exceeds the screen, so nothing changes there.
     */
    container: { form: 520, content: 720, wide: 1040 },
    /** Window-width breakpoints (dp / CSS px). `compact` is a phone. */
    breakpoints: { medium: 600, expanded: 1024 },
    screenPaddingXMedium: 32,
    tabBarHeight: 60,
    fabSize: 44,
  },

  /** Icon sizing. One family (Lucide), stroke 1.6, round caps and joins. */
  icon: {
    strokeWidth: 1.6,
    nav: 22, // tab bar and screen headers
    row: 19, // list keys, settings rows
    chip: 16, // chips and inline
    inline: 16,
  },

  motion: {
    // Timings, in ms. Nothing exceeds 400 except the success moment.
    pressIn: 90,
    fast: 150,
    base: 200,
    slow: 250,
    crossfade: 180,
    modeSwitch: 280,
    countDelta: 600,
    ring: 700,
    countMount: 900,
    success: 650,
    listStagger: 24,
  },

  /**
   * Reanimated spring presets. Cause precedes effect: the pressed control
   * moves first, the screen answers.
   */
  spring: {
    snappy: { stiffness: 380, damping: 40 },
    gentle: { stiffness: 260, damping: 28 },
    bouncy: { stiffness: 260, damping: 32 },
    key: { stiffness: 420, damping: 42 }, // keypad key release
    digit: { stiffness: 340, damping: 38 }, // a digit landing
    thumb: { stiffness: 300, damping: 36 }, // segmented control thumb
    chipIcon: { stiffness: 400, damping: 40 }, // category chip icon pop
    list: { stiffness: 280, damping: 34 }, // row insert / stagger
  },

  /**
   * Haptics policy. Haptics confirm *writes*, never *reads*.
   *
   * One exception: bottom bar tabs tick (`selection`).
   * Explicitly silent: scrolling, opening/closing screens,
   * filter and time chips, chevron rows, text-field focus, and the
   * "Add another" / "Done" buttons on success (the save already fired).
   */
  haptics: {
    key: "impactLight", // keypad key and backspace
    modeToggle: "impactMedium", // Expense <-> Income
    categorySelect: "selection", // a commit, not navigation
    saveSuccess: "notificationSuccess",
    destructiveConfirm: "notificationWarning",
    invalidAction: "notificationError", // Next at $0
    refreshTrigger: "impactLight", // once, at the threshold
  },

  /**
   * Depth.
   *
   * There are **no black drop shadows**. Elevation is the four-layer surface
   * stack plus a 1px top-edge highlight. Glow is reserved for the accent -
   * the add button, primary buttons, the success check and the live chart
   * point - and never decorates an ordinary card or row.
   */
  elevation: {
    card: { ios: {}, android: { elevation: 0 } },
    sheet: { ios: {}, android: { elevation: 0 } },
    toast: { ios: {}, android: { elevation: 0 } },
    tabBar: { ios: {}, android: { elevation: 0 } },
  },

  /** The design has no glow; the keys stay so a surface can opt out in one place. */
  glow: { accent: NO_GLOW, accentSoft: NO_GLOW, success: NO_GLOW, danger: NO_GLOW, none: NO_GLOW },

  /** Top-edge wash consumed by `Screen`: one quiet lift, the same for every mode. */
  ambient: {
    accent: ["#FFFFFF08", "#FFFFFF00"],
    income: ["#8FCFAE14", "#8FCFAE00"],
    expense: ["#FFFFFF08", "#FFFFFF00"],
    neutral: ["#FFFFFF08", "#FFFFFF00"],
    none: ["#00000000", "#00000000"],
  },
} as const;

type Palette = { [K in keyof typeof darkTokens.colors]: string };
export const lightColors: Palette = {
  ...darkTokens.colors,
  app: '#F2F3F4', surface: '#FFFFFF', card: '#FFFFFF', surfaceAlt: '#E8EAED', surfacePressed: '#DBDFE3',
  text: '#1A1C1F', muted: '#474B52', subtle: '#5F646C',
  stroke: '#1A1C1F24', divider: '#1A1C1F18', edgeHighlight: '#1A1C1F24',
  accent: '#2B3038', accentPressed: '#14171B', onAccent: '#FFFFFF',
  brand: '#25282D', brandPressed: '#3A3E45', onBrand: '#FFFFFF',
  income: '#1F6B49', danger: '#A43A30', dangerPressed: '#872C23', success: '#1F6B49', warning: '#7A5410',
  foil: '#4A5665',
  greenSoft: '#2B303814', incomeSoft: '#1F6B4914', redSoft: '#A43A3014', amberSoft: '#7A541014',
  neutralSoft: '#1A1C1F0D', ripple: '#1A1C1F14', rippleOnAccent: '#FFFFFF26',
};
const lightSemantic = {
  ...darkTokens.semantic, bg: lightColors.app, surface: lightColors.surface, surfaceAlt: lightColors.surfaceAlt,
  surfacePressed: lightColors.surfacePressed, text: lightColors.text, textMuted: lightColors.muted,
  textSubtle: lightColors.subtle, border: lightColors.stroke, divider: lightColors.divider,
  primary: lightColors.accent, primaryPressed: lightColors.accentPressed, primarySoft: lightColors.greenSoft,
  danger: lightColors.danger, dangerSoft: lightColors.redSoft, warning: lightColors.warning,
  warningSoft: lightColors.amberSoft, success: lightColors.success, neutralSoft: lightColors.neutralSoft,
  income: lightColors.income, expense: lightColors.text,
};
/** Runtime getters also keep non-React formatting helpers on the current palette.
 * Screens subscribe with useResolvedAppearance; no navigation tree is remounted.
 */
export const tokens = {
  ...darkTokens,
  get colors(): Palette { return getResolvedAppearance() === 'light' ? lightColors : darkTokens.colors; },
  get semantic() { return getResolvedAppearance() === 'light' ? lightSemantic : darkTokens.semantic; },
};

/**
 * Keypad amount autoshrink. The display-L size holds up to 6 glyphs; past
 * that the value steps down rather than clipping or wrapping.
 */
export function amountFontSize(text: string) {
  const digits = text.replace(/[^0-9]/g, "").length;
  if (digits <= 6) return tokens.typography.displayLg.fontSize;
  if (digits <= 8) return 56;
  return 48;
}

export type TextVariant = keyof typeof tokens.typography;
export type TextTone = "default" | "muted" | "subtle" | "danger" | "success" | "warning";
export type AmbientTone = keyof typeof tokens.ambient;

/** Convenience for the `$` prefix rule: Sora, tertiary, ~50% of the number. */
export function currencyPrefixStyle(amountSize: number): TextStyle {
  return {
    fontFamily: numerals.light,
    fontSize: Math.round(amountSize * 0.5),
    color: tokens.colors.subtle,
    lineHeight: Math.round(amountSize * 0.62),
  };
}
