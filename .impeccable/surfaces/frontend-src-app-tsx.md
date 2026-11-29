---
version: 1
slug: "frontend-src-app-tsx"
primary_target: "frontend/src/App.tsx"
related_targets: ["frontend/src/pages"]
---

# Surface: FinTrack app shell and all screens

Mode: Operate. One owner on their Android phone; most frequent job is adding an entry in seconds, then calm review of where money went.

Pinned reference: .impeccable/reference/pinterest-green-finance.jpg (user-supplied Pinterest board, "redesign around it"). Also requested: new launcher icon and logo, animated startup screen.

## Direction contract

THESIS: A calm green money app where the balance is a held object: one deep-green card carries the money, everything else is white, rounded, and quiet. Refuses the grey admin-dashboard grid of forms and underlined link rows the app had before.

OWN-WORLD: Mint-tinted ground (#F2F7F4), white cards with radius 20 and soft green-tinted shadows, one deep-green gradient balance card (#0B5A3F to #138A5E) with a faint card emblem, pill segmented tabs (active = solid green), colored rounded-square icon tiles per category, green bar and donut charts, red only for expense amounts. Manrope throughout, tabular numerals for money.

STORY: Open → see the balance and this month's in/out → tap the green + → amount first, defaults filled (now, default account) → save → see it in Recent. Review via budget donut, spending bars, category list.

FIRST VIEWPORT: Greeting header with date; deep-green balance card (available now, income/expense this month); quick action row (Expense, Income, Accounts, Budgets); "Recent entries" list with icon tiles; floating bottom bar with centered green + button.

ADAPTATIONS: Quick actions carry Accounts instead of More because More is already a bottom-bar tab and Accounts had no one-tap route. The budget donut uses each budget's category hue (the same colour as its icon tile) rather than shades of green, so a segment can be matched to its row; green stays the brand and progress colour. The bottom bar departs from the board's five plain tabs to put the + at its centre, because adding an entry is the primary job (PRODUCT.md). The launch is a plain #0B5039 field with no system icon; the web startup screen draws the mark onto it.

FORM: Pinned whole by the user's reference image. seed: none (pinned) "i have found a image i like redesign around it".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
