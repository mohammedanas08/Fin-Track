---
name: FinTrack
description: A calm, offline money-green finance tracker for one owner's phone.
colors:
  mint-ground: "#F2F7F4"
  surface: "#FFFFFF"
  surface-soft: "#F6FAF8"
  line: "#E1EAE4"
  line-strong: "#7C9387"
  ink: "#10201A"
  ink-2: "#4A5E53"
  ink-3: "#586D60"
  brand: "#127A53"
  brand-deep: "#0B5039"
  brand-bright: "#1A8A5F"
  brand-soft: "#E3F3EA"
  hero-mist: "#CDEBDC"
  coin-mint: "#9EE6C2"
  income: "#12925E"
  expense: "#D9443A"
  warn: "#B86E00"
  dark-ground: "#0A1410"
  dark-surface: "#132019"
  dark-brand: "#3FA57A"
  dark-brand-ink: "#9EDDBF"
  dark-income: "#46C08A"
  dark-expense: "#F0766C"
typography:
  display:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.025em"
    fontFeature: "\"tnum\" 1"
  headline:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.025em"
    fontFeature: "\"tnum\" 1"
  title:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    letterSpacing: "-0.025em"
  section:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.375
  body-sub:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.375
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
  nav-label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 600
rounded:
  xs: "8px"
  sm: "10px"
  md: "12px"
  tile: "14px"
  control: "16px"
  quick: "18px"
  card: "20px"
  hero: "22px"
  bar: "26px"
  mark: "28%"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  section: "28px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-soft:
    backgroundColor: "{colors.brand-soft}"
    textColor: "{colors.brand-deep}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "48px"
  button-small:
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  icon-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "44px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
    padding: "16px"
  hero-card:
    backgroundColor: "{colors.brand-deep}"
    textColor: "{colors.surface}"
    rounded: "{rounded.hero}"
    padding: "20px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "48px"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
    height: "40px"
  chip-active:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.surface}"
  segment-active:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    height: "40px"
  icon-tile:
    rounded: "{rounded.tile}"
    size: "44px"
  quick-action:
    backgroundColor: "{colors.brand-soft}"
    textColor: "{colors.brand-deep}"
    rounded: "{rounded.quick}"
    size: "56px"
  badge:
    backgroundColor: "{colors.brand-soft}"
    textColor: "{colors.brand-deep}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  bottom-bar:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.bar}"
    height: "68px"
  fab-add:
    backgroundColor: "{colors.brand-deep}"
    textColor: "{colors.surface}"
    rounded: "{rounded.pill}"
    size: "56px"
  sheet:
    backgroundColor: "{colors.surface}"
    rounded: "26px 26px 0 0"
    padding: "12px 20px 32px"
---

# Design System: FinTrack

## Overview

**Creative North Star: "The Held Balance"**

FinTrack is a calm green money app in which the balance is an object you hold: one deep-green gradient card carries the money, and everything around it is white, rounded and quiet on a faintly mint ground. The screen is a single phone-width column of soft white cards, each lifted by a low green-tinted shadow, with colored rounded-square tiles giving each category a face. Green is the brand, the progress color and the income color; red appears only where money leaves.

Density is comfortable rather than packed: 48px controls, 44px tiles, 20px card radii, generous gaps between sections. Type is one family, Manrope, shipped inside the app, with tabular numerals everywhere so rupee amounts align. Motion is short and soft: sheets rise from the bottom, presses shrink a touch, and the startup screen draws the mark onto the same deep-green field Android shows at launch.

The world replaced an earlier grey-and-blue admin look of form grids and underlined link rows; that look is the confirmed rejection.

**Key Characteristics:**
- Mint-tinted ground, white rounded cards, soft green-tinted shadows.
- One deep-green gradient hero card per screen carries the headline money.
- Colored rounded-square icon tiles, one hue per category, reused in charts.
- Pill segmented controls and chips; the active state is solid green with white text.
- Manrope only, tabular numerals for every amount, sentence case throughout.
- A floating white bottom bar with a raised green + at its center.

## Colors

A money-green brand on green-tinted neutrals, with one red reserved for outgoing money and a category palette of ten clear hues.

### Primary
- **Ledger Green** (brand): solid buttons, active pills and chips, progress bars, links, focus rings, caret and form accents. In dark mode it brightens to Sprout Green (dark-brand) for contrast, while solid buttons use Bright Green (brand-bright).
- **Deep Vault Green** (brand-deep): the dark end of every gradient (hero card, + button, logo tile, latest chart bar), the Android launch field and status bar, and text on soft-green fills.
- **Bright Green** (brand-bright): the light end of the gradients and the dark-mode primary button.
- **Soft Mint** (brand-soft): quick-action wells, soft buttons, badges, status notes, progress-bar tracks, text selection, active sidebar item.

### Secondary
- **Hero Mist** (hero-mist): secondary text on the hero card only (labels, "this month", sub-amounts).
- **Coin Mint** (coin-mint): the coin at the end of the logo's rising line. Reserved for the mark.

### Tertiary (semantic money colors)
- **Income Green** (income): income amounts, "saved" figures, a falling-spend trend.
- **Expense Red** (expense): expense amounts, over-budget bars, borrowed totals, danger buttons, error status, a rising-spend trend.
- **Amber Warn** (warn): budgets past 90%, warning badges.

### Neutral
- **Mint Ground** (mint-ground): the app background behind every screen; also the ring around the + button so it reads as cut out of the bar.
- **Paper White** (surface): cards, inputs, chips, bottom bar, sheets, icon buttons.
- **Soft Paper** (surface-soft): hover fill in the sidebar.
- **Hairline** (line): row dividers, ghost button borders, sheet grip.
- **Field Stroke** (line-strong): input and chip borders (1.5px on inputs, 1px on chips).
- **Ink** (ink), **Ink 2** (ink-2), **Ink 3** (ink-3): primary text; field labels and secondary text; muted metadata, row subtitles, inactive nav.
- Dark mode redefines every role under `.dark` (ground #0A1410, surface #132019, line #23362C, ink #EAF3EE); the hero gradient stays the same deep green in both themes.

### Category tile hues
Ten hues assigned per category by stored color or a name hash: #E8590C, #5B5BD6, #D99A00, #D6336C, #7C4DDB, #0F9D8A, #2F7DE1, #127A53, #C2410C, #0E7490. A tile's fill is its hue mixed 14% into the surface; the icon stays the full hue.

### Named Rules
**The Red Means Out Rule.** Expense Red marks money leaving or a limit broken (expense amounts, over-budget, borrowed, errors, delete). It is never decoration or a category accent on a money figure.

**The One Held Card Rule.** Each screen has at most one deep-green gradient surface for its headline money (balance, budget total, lent). Everything else is white.

**The Tile Hue Is The Category Rule.** A category keeps the same hue on its tile, its donut segment and anywhere else it is charted, so color links a row to its chart.

## Typography

**Display Font:** Manrope (with system-ui, sans-serif), bundled as local woff2, weights 200 to 800.

**Character:** One rounded geometric grotesk for everything; hierarchy comes from weight (600 to 800) and size, not from a second family. Tabular numerals are on globally so amounts stack cleanly.

### Hierarchy
- **Display** (800, 2.5rem, tight tracking): the amount being typed on the entry form.
- **Headline** (800, 1.875 to 2rem, tight tracking): the hero-card balance and the analytics period total.
- **Title** (700, 1.375rem, tight tracking): one screen title per screen; sheet titles at 1.125rem.
- **Section** (700, 1rem): section headings above cards, paired with a right-aligned green text link.
- **Body** (600, 0.9375rem, snug): row titles and list content; amounts at 700 in the same size.
- **Body sub** (500, 0.8125rem, snug): row subtitles, dates, field labels (field labels at 600 in Ink 2).
- **Label** (600, 0.75rem): quick-action names, small card captions, badges; bottom-bar labels at 11px.

### Named Rules
**The Tabular Money Rule.** Every rupee amount renders with tabular numerals at weight 700 or heavier, formatted en-IN with the ₹ sign, signed + for income and a true minus (−) for expense.

**The Sentence Case Rule.** All labels, tabs and headings are sentence case at normal tracking. No uppercase tracked labels.

## Layout

A single centered column, max width 36rem (max-w-xl), 20px side padding, 16px top and 128px bottom padding so content clears the floating bar. Screen header: title left, an icon button right, 20px below. Sections are separated by 28px with a 12px gap to their card. Lists sit inside one card as rows (12px vertical padding, 12px gap, hairline between rows) rather than as separate cards. Quick actions are a four-column grid of 56px wells with labels. Paired stats use a two-column grid with a 12px gap.

At the lg breakpoint (1024px) the bottom bar is replaced by a 256px white sidebar (logo, a full-width primary Add entry button, nav items as 12px-radius rows, a privacy note at the foot). Safe-area insets pad the top and bottom inside the Android app. Spacing steps are 4, 8, 12, 16, 20 and 28px.

## Elevation & Depth

Depth is soft and green-tinted: white surfaces float on the mint ground with a low ambient shadow, and green elements cast a tighter, deeper green shadow beneath them. There are no borders around cards; the shadow and the ground contrast define them. Dark mode swaps to a single black ambient shadow.

### Shadow Vocabulary
- **Card ambient** (`box-shadow: 0 4px 18px -6px rgba(11,80,57,.14), 0 1px 2px rgba(11,80,57,.06)`): cards, segmented control, icon buttons.
- **Hero lift** (`box-shadow: 0 14px 30px -14px rgba(11,80,57,.7)`): the deep-green hero card.
- **Primary glow** (`box-shadow: 0 10px 22px -12px rgba(18,122,83,.9)`): solid green buttons.
- **Bar float** (`box-shadow: 0 10px 30px -12px rgba(11,80,57,.35), 0 1px 2px rgba(11,80,57,.08)`): the floating bottom bar.
- **Add lift** (`box-shadow: 0 12px 24px -8px rgba(11,80,57,.6)`): the raised + button.
- **Scrim** (`rgba(6,20,14,.45)`): behind bottom sheets.

### Named Rules
**The Green Shadow Rule.** Shadows in light mode are tinted with Deep Vault Green, never neutral grey, and always soft and offset downward with negative spread.

## Shapes

Everything is rounded and nothing is sharp. Radii scale with size: 8px for menu items and chart amount tags, 10px for chart bars and focus rings, 12px for small buttons and sidebar rows, 14px for 44px icon tiles, 16px for buttons and inputs, 18px for 56px quick-action wells, 20px for cards, 22px for the hero card, 26px for the bottom bar and sheet tops, and full pills for segmented controls, chips, badges, progress bars and the + button. The logo is a rounded square (28% radius) with a rising line ending in a coin. The hero card carries a faint outlined bank-card emblem bleeding off its top-right corner at about 22% white.

## Components

### Buttons
Confident, filled, thumb-sized.
- **Shape:** gently rounded (16px), minimum height 48px, weight 600, icon gap 8px.
- **Primary:** Ledger Green fill, white text, primary glow shadow; dark mode uses Bright Green.
- **Soft:** Soft Mint fill with Deep Vault Green text, for secondary actions.
- **Ghost:** transparent with a hairline border and Ink 2 text.
- **Danger:** transparent, Expense Red text, red border at 35% mix.
- **Small:** 36px high, 12px radius, 0.875rem text.
- **Press / Disabled:** scale to 0.98 on press; disabled at 45% opacity with no press scale. Focus shows a 2px Ledger Green outline offset 2px.

### Chips and segmented control
- **Segmented control:** a white pill track with 4px inset holding equal pill buttons, 40px high; inactive Ink 3, active solid Ledger Green with white text (aria-pressed).
- **Chips:** white pills with a 1px Field Stroke border, 40px high, Ink 2 text; active is solid green, white text, no border.
- **Badges:** small Soft Mint pills; warn and bad variants tint Amber or Red at 14 to 16%.

### Cards / Containers
- **Corner Style:** 20px.
- **Background:** Paper White on Mint Ground.
- **Shadow Strategy:** card ambient (see Elevation).
- **Border:** none.
- **Internal Padding:** 16px (20px for feature cards); list cards use 4px vertical padding and let rows supply spacing.

### Hero card (signature)
The held balance. A 135deg gradient from #0B5039 through #127A53 at 55% to #1A8A5F, 22px radius, hero lift shadow, white text, Hero Mist labels, the faint card emblem top-right, and an optional split footer divided by 18% white hairlines (income | spent).

### Icon tiles (signature)
Rounded squares (14px radius, 44px; 52px in empty states) filled with the category hue at 14% over the surface, holding a 20px line icon at stroke 2.2 in the full hue. They lead every list row. Quick-action wells are the larger 56px, 18px-radius version in Soft Mint and Deep Vault Green.

### Inputs / Fields
- **Style:** white fill, 1.5px Field Stroke border, 16px radius, 48px minimum height, 16px horizontal padding, 1rem text; label above at 0.8125rem/600 in Ink 2 with 6px gap. Selects use a custom chevron.
- **Focus:** border shifts to Ledger Green; caret and accent color are Ledger Green.
- **Placeholder:** Ink 3.

### Lists and progress
- **Rows:** tile, then title over subtitle (truncating), then right-aligned amount over date; hairline between rows.
- **Progress bar:** 8px pill, Soft Mint track, green fill; amber past 90%, red when over.
- **Charts:** rounded bars (10px, max 34px wide) in green mixed 32% into the surface, with the latest bar in the deep gradient topped by a small deep-green amount tag. The budget donut is a conic gradient of category hues.

### Navigation
- **Bottom bar (phones):** a floating white bar, 68px high, 26px radius, inset 16px from the sides and 12px from the bottom, bar float shadow. Four icon-over-label tabs (22px icons, 11px/600 labels; Ledger Green active, Ink 3 inactive) around a centered 56px + button in the deep gradient, raised 28px with a 4px Mint Ground ring. Hidden on the entry form.
- **Sidebar (lg and up):** described under Layout; active row is Soft Mint with Deep Vault Green text.

### Sheets
Bottom sheets rise 40px into place over a dark green scrim (260ms, cubic-bezier(.16,1,.3,1)), white with 26px top corners, a 40 by 6px hairline grip, max 88vh, safe-area bottom padding. Escape and scrim tap close them.

### Startup screen
Opens on the exact #0B5039 Android launch field: the translucent tile settles in, the rising line draws, the coin pops in, "FinTrack" (800, 28px) and a Hero Mist tagline rise beneath, a soft radial glow comes up, then the field lifts away upward with rounded bottom corners. Total about 2.1s; about 0.4s under reduced motion.

## Do's and Don'ts

### Do:
- **Do** put screen content in white 20px-radius cards on the Mint Ground with the green-tinted card ambient shadow.
- **Do** keep at most one deep-green gradient hero card per screen, for its headline money.
- **Do** lead list rows with a category icon tile and keep that category's hue in its charts.
- **Do** render every amount in tabular Manrope at 700+, en-IN rupee formatting, + for income and − for expense.
- **Do** use solid Ledger Green with white text for every active pill, chip and tab.
- **Do** keep controls at least 40px high (48px for buttons and inputs) for one-handed use.
- **Do** use the CSS custom properties (--brand, --ink, --surface and the rest) so dark mode follows automatically.

### Don't:
- **Don't** return to the grey admin-dashboard look: bordered form grids, slate and blue accents, underlined link rows.
- **Don't** use Expense Red for anything other than outgoing money, broken limits, errors and destructive actions.
- **Don't** use neutral grey shadows or hard offset shadows; shadows are soft and green-tinted.
- **Don't** add a second typeface or load fonts from the network; Manrope ships inside the app.
- **Don't** use uppercase tracked labels or eyebrow text above headings.
- **Don't** introduce sharp corners; the smallest radius in the system is 8px, kept for menu items and chart amount tags.
