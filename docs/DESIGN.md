# Inventory Control Dashboard — Design

**Direction:** "Stripe-dense calm" — a quiet, data-dense enterprise look. Neutral surfaces, one blue accent, semantic colours only where they carry meaning. No brand file or Figma reference exists in the repo, so this direction is our own.
**Audience:** stores managers and material planners of Plant 1 (HZL_DEMO_01) and Plant 2 (HZL_DEMO_02), reading at a desk at the start of the day. Desktop first (1280–1440 wide); phone (390) is a readable fallback, not the target.
**Reading rule:** quantities first, rupees second. In every card, table row and tooltip the quantity (with its unit of measure) comes first and is visually stronger; the INR value follows in muted text.

Source of truth for values: `src/styles/tokens.css`. Components and chart options read these variables only. A literal colour, px size or ms value in a component is a defect.

## 1. Principles
1. **One primary thing per view.** Each screen has one hero answer (e.g. "Items to reorder"); everything else supports it.
2. **Never colour alone.** Urgency and stock class always carry an icon and a word beside the colour.
3. **Honest labelling is part of the design.** Backtest, forecast, band, horizon, as-of date, units and the source disclaimer have fixed places (see §9) and are never optional.
4. **Calm by default.** Colour is spent on status and on the one accent; everything else is neutral.
5. **Dense but aligned.** 36px rows, tabular numerals, right-aligned numbers, left-aligned text.

## 2. Typography
One family: `--font-sans` (system-ui stack, Inter when installed). `font-variant-numeric: tabular-nums` is set on `body`, so every figure aligns in columns. `--font-mono` is for material codes only.

| Token | Size | Use | Weight | Colour |
|---|---|---|---|---|
| `--text-xs` | 12px | captions, units, axis labels, as-of date, table header (uppercase, `--tracking-caps`) | 500 | `--text-muted` |
| `--text-sm` | 14px | body, table cells, controls | 400 / 500 | `--text` |
| `--text-md` | 16px | card titles, emphasised body | 600 | `--text` |
| `--text-lg` | 20px | section headings | 600 | `--text` |
| `--text-xl` | 24px | page title; KPI value | 600 | `--text` |
| `--text-2xl` | 32px | the single hero figure on a screen | 600 | `--text` |

Weights: `--weight-regular` 400, `--weight-medium` 500, `--weight-semibold` 600. Line height `--leading-tight` (1.2) for headings and KPI values, `--leading-body` (1.5) for text. Prose never exceeds ~70 characters per line. Hierarchy differs by size, weight and colour together (title → text, caption → muted), never size alone.

## 3. Spacing and layout
4px base scale: `--space-1` 4, `-2` 8, `-3` 12, `-4` 16, `-6` 24, `-8` 32, `-12` 48. Gaps come from the scale only.
- Content: centred, `--content-max` 1280px, `--page-pad` 24px (16px on phone).
- Grid: 12 columns, `--grid-gap` 16px. KPI row: 4 across (desktop), 2 (tablet), 1 (phone). Chart + table pairs: 8 + 4 or 12.
- Header (`--header-h` 56px) holds the title, theme toggle, and the as-of date. Below it a **sticky filter bar** (`--filterbar-h` 56px) holds plant switch, material-type filter and material picker so they are reachable on every screen.
- Control heights: `--control-sm` 32, `--control-md` 36 (default), `--control-lg` 40 (primary action, touch). Table row `--row-h` 36 (dense), `--row-h-comfy` 44.

## 4. Colour
### 4.1 Neutral surfaces
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #f6f7f9 | #0b1020 | page |
| `--surface` | #ffffff | #131a2e | cards, panels, tables |
| `--surface-2` | #f0f2f5 | #1a2238 | table header, hover, skeleton base |
| `--surface-3` | #e6e9ee | #232d47 | pressed, skeleton shimmer |
| `--text` | #1b2430 | #e6eaf2 | primary text |
| `--text-muted` | #566173 | #9aa5b8 | secondary text, captions |
| `--text-faint` | #6b7686 | #7f8aa0 | placeholder, disabled (never for content) |
| `--border` | 14% alpha | 14% alpha | 1px hairlines |
| `--border-strong` | 28% alpha | 30% alpha | inputs, focus-adjacent edges |
| `--grid-line` | 8% alpha | 8% alpha | chart gridlines |

No pure black or pure white text-on-background pairs. Dark mode is designed, not inverted: depth comes from lighter surfaces, shadows are removed (`--shadow-*` become hairline rings), and hues are lifted and desaturated.

### 4.2 Accent (one)
`--accent` #2457d6 light / #6c93ff dark; `--accent-hover`, `--accent-soft` (10–16% tint for selected states), `--accent-contrast` for text on accent. Used for: the primary action, focus ring, selected tab/chip/plant, links, and the forecast line. Nothing else.

### 4.3 Semantic
`--success`, `--warning`, `--danger`, `--info`, each with a `-bg` tint for badges. Used only for meaning, never decoration.

### 4.4 Urgency — reorder list
| Level | Token | Icon (lucide) | Meaning |
|---|---|---|---|
| Critical | `--urgency-critical` / `-bg` (danger red) | `octagon-alert` | Below reorder level and will run out before a new delivery can arrive, or already stocked out |
| Warning | `--urgency-warning` / `-bg` (amber) | `triangle-alert` | Below reorder level, or will cross it within the lead time |
| OK | `--urgency-ok` / `-bg` (green) | `circle-check` | Above reorder level, covered through lead time |

### 4.5 Stock-movement class — hues deliberately different from urgency
| Class | Token | Hue | Icon (lucide) |
|---|---|---|---|
| Slow-moving | `--stock-slow` / `-bg` | burnt orange | `turtle` |
| Non-moving | `--stock-nonmoving` / `-bg` | violet | `pause-circle` |
| Obsolete | `--stock-obsolete` / `-bg` | slate | `archive` |

Urgency (red/amber/green) and movement class (orange/violet/slate) never share a scale, so a screen with both cannot be misread as one ranking.

### 4.8 Contrast (computed, WCAG relative luminance)
Light: text/surface 15.7, muted/surface 6.3, muted/bg 5.8, muted/surface-2 5.6, accent/surface 6.2, white/accent 6.2; badges fg/bg: success 5.9, warning 5.7, danger 5.7, info 4.8, slow 5.5, non-moving 5.7, obsolete 6.4.
Dark (on `--surface`): text 14.3, muted 7.0, accent 6.0, accent-contrast/accent 6.5; badges on their tint: success 6.1, warning 6.0, danger 4.8, info 5.8, slow 6.2, non-moving 5.5, obsolete 6.3.
All body-text pairs are ≥ 4.5:1. `--text-faint` (4.6 / 5.0) is for placeholder and disabled only.

### 4.6 Chart palette
- **Plants:** `--plant-1` (blue) and `--plant-2` (teal) wherever the two plants are compared; the same colour is never reused for a material type on that chart.
- **Categorical (material types, storage locations, materials):** `--chart-1` … `--chart-8`, eight hues spaced for light and dark, with separate lifted values in dark. ZSPR and ZSPN take `--chart-1` and `--chart-3`, in that fixed order on every chart. More than 8 groups: top 7 plus "Other".
- **Actual vs plan:** `--chart-actual` (text colour, solid) vs `--chart-plan` (light blue, dashed).
- **Never rely on hue alone:** lines in the same chart also differ in dash style, bars carry value labels or a tooltip, and a legend is always visible.
- Gridlines `--grid-line`, axis text `--text-muted` at `--text-xs`.

### 4.7 Forecast, backtest and shutdown
| Token | Meaning |
|---|---|
| `--forecast-line` | solid forecast median line (accent) |
| `--forecast-band`, `--forecast-band-edge` | lower–upper range band, tinted fill with a faint edge |
| `--backtest-line`, `--backtest-band` | violet dashed line and band, **always** captioned "Backtest — past data, not a forecast" |
| `--shutdown-fill`, `--shutdown-line` | amber shaded span over the shutdown dates, dashed edges, flag label at the top |
| `--today-line` | vertical "As of <date>" divider between history and forecast |

Forecast and backtest differ in hue (blue vs violet) **and** line style (solid vs dashed) **and** caption.

## 5. Radii, elevation, motion
- **Radii (two):** `--radius-sm` 6px (controls, badges, table, tooltips), `--radius-md` 10px (cards, panels, popovers); `--radius-pill` for chips and plant-switch segments.
- **Elevation (three):** `--shadow-1` cards (resting), `--shadow-2` popovers, dropdowns and chart tooltips, `--shadow-3` dialogs and drawers. Cards also carry a 1px `--border`. In dark mode shadows are replaced by hairline rings and the surface itself is lighter.
- **Motion:** one duration `--duration` 180ms and one easing `--easing` (ease-out family), exposed as `--motion`. Used for hover, focus, open/close, theme change. Charts animate for `--chart-animation-ms` on first draw only, never on filter change. Nothing moves without a trigger. Under `prefers-reduced-motion` the duration and chart animation fall to 0.

## 6. Interaction states (all controls)
| State | Treatment |
|---|---|
| Rest | `--surface`, 1px `--border-strong`, `--radius-sm` |
| Hover | background `--surface-2` |
| Focus-visible | `outline: var(--focus-ring); outline-offset: var(--focus-offset)` — 2px accent ring, never removed |
| Active / pressed | background `--surface-3` |
| Selected | `--accent-soft` fill, `--accent` text and 1px accent border |
| Disabled | `--text-faint` text, 50% opacity, `not-allowed`, no hover |
| Primary button | `--accent` fill, `--accent-contrast` text, hover `--accent-hover`, `--control-lg` height; one per view |
| Touch | targets ≥ 40px on phone widths |

No browser-default buttons, inputs, selects, checkboxes or links: they are styled from the tokens above on top of a reset.

## 7. Component inventory
Icons: **lucide** only, 16px beside body text, 20px in headings/KPIs, stroke 1.75.

| # | Component | Purpose | Anatomy / rules | States |
|---|---|---|---|---|
| 1 | **Plant switch** | Choose Plant 1, Plant 2, or *Compare* | Segmented control, three pills: "Plant 1 · HZL_DEMO_01", "Plant 2 · HZL_DEMO_02", "Compare". `role=radiogroup`, arrow keys move, selected = `--accent-soft`. Each plant pill shows a 8px dot in `--plant-1`/`--plant-2`. Value kept in the URL (`?plant=`). Default: the user's own plant (last chosen) | rest, hover, focus, selected, disabled |
| 2 | **Material-type filter** | Slice by SAP material type | Multi-select chips: ZSPR, ZSPN, plus "All". At least one stays selected. Chip dot uses the type's fixed chart colour. URL `?type=` | rest, hover, focus, selected, disabled |
| 3 | **Material picker** | Pick a single material anywhere | Combobox with type-ahead over code and description; shows code in `--font-mono` + description + unit of measure; results narrowed by the active plant and type; clear (×) returns to "All materials". Listbox keyboard (↑ ↓ Enter Esc). Selected material appears as a removable chip in the filter bar. URL `?material=` | closed, open, loading, no match ("No material matches "…" in ZSPR at Plant 1" + *Clear filters*), disabled |
| 4 | **KPI card** | One figure with context | Label (`--text-xs`, muted) → **quantity value** (`--text-xl`, semibold, with unit) → ₹ value (`--text-sm`, muted, Indian format) → delta/trend line (arrow icon + text, coloured by *good/bad*, not by up/down) → optional 12-point sparkline. Ratios and days are shown as the source's all-up value, never added. Hero card may use `--text-2xl`. Whole card is a link when it drills down | loading skeleton, loaded, empty ("Not in the data"), error |
| 5 | **Data table** | Long lists (reorder list, slow-moving, accuracy by material) | TanStack Table. Sticky header (`--surface-2`, uppercase `--text-xs`), 36px rows, 1px dividers, numbers right-aligned tabular with unit in header, text left-aligned, material code in mono. Sortable columns (aria-sort + chevron), quantity column before ₹ column, row hover `--surface-2`, expandable "why is this on the list" row, pagination or virtualised past 100 rows, CSV export as the secondary action | loading skeleton rows, empty ("Nothing below reorder level for this selection"), error, row focus |
| 6 | **Line chart** | Consumption over time, KPI trends, actual vs forecast | ECharts. Date x-axis; y-axis titled with unit; gridlines `--grid-line`; crosshair tooltip with quantity first, then ₹; legend top-left; `dataZoom` slider for ranges; max 5 series, then group. Series lines 2px | loading skeleton at final height, empty, error + retry |
| 7 | **Bar chart** | Splits, monthly planned vs actual, accuracy comparisons | Vertical for time, horizontal for ranked categories. Stacked = additive quantities in **one** unit only; different units → small multiples, never stacked. Value labels on ≤ 12 bars; zero baseline always; plan vs actual = grouped bars, actual solid, plan `--chart-plan` | as line chart |
| 8 | **Forecast range band** | Show uncertainty of the forecast | Median line (`--forecast-line`, solid) over a filled lower–upper band (`--forecast-band`), only right of the as-of divider. Caption always visible: "Forecast, <start> – <end> (<n> days). Band = <interval, e.g. 80%> range." plus any caveat in the source documentation. Tooltip: median, low, high for the day. Bounds are never summed — 3/6/12-month totals come from the data file. A backtest uses the violet variant with the "Backtest" caption | with/without band, loading, empty |
| 9 | **Shutdown marker** | Planned shutdown / maintenance on the date axis | Amber `markArea` over the shutdown dates (`--shutdown-fill`) with dashed edges (`--shutdown-line`) and a flag label ("Shutdown · <plant> · <from> – <to>") at the top; tooltip lists dates and type. Visible on consumption, forecast and backtest charts; included in the legend ("Planned shutdown") and togglable. In Compare mode the markers of each plant are tinted by plant and labelled | shown, hidden, overlapping (labels stack, no overlap) |
| 10 | **Urgency badge** | Reorder urgency | Pill, `--radius-pill`, 24px high, `-bg` tint, fg colour, icon + word: "Critical", "Warning", "OK". Optional second line (`--text-xs`) with the reason ("Runs out in 6 days · lead time 14 d"). Sortable by severity (critical > warning > ok) | static |

### Supporting components
- **Stock-class badge** — same shape as urgency badge, tokens from §4.5, label "Slow-moving", "Non-moving", "Obsolete", with "not moved for N days" as secondary text.
- **Theme toggle** — icon button (`sun` / `moon` / `monitor`), cycles system → light → dark, sets `data-theme` on `<html>`, stored locally.
- **As-of stamp and disclaimer** — see §9.
- **Tabs / screen navigation** — top-level screens (Health, Reorder, Consumption, Forecast, Accuracy, Spend). Underlined tab, selected in `--accent`; keyboard arrow navigation.
- **Tooltip** — `--surface`, `--shadow-2`, `--radius-sm`, `--text-sm`, quantity first.
- **Toast** — confirmation (e.g. "CSV exported"), 4s, bottom-right.
- **Skeleton** — `--surface-2` → `--surface-3` shimmer in the final layout dimensions (honours reduced motion: static).
- **Empty state / error state** — icon, one specific sentence, one next action.

## 8. Number, date and unit formats
- **Quantity:** Indian digit grouping (1,23,456), unit of measure always attached ("1,240 EA"); never add quantities in different units — show per unit or per group.
- **INR:** ₹ with lakh/crore at card level ("₹ 4.82 Cr", "₹ 12.4 L"), the full value (₹ 4,82,13,540) in the tooltip. Table cells show the full grouped value.
- **Percent / ratio / days:** show the source's all-up value, one decimal at most; never summed or averaged by us.
- **Dates:** `8 Dec 2026` in text, ISO in tooltips and URLs. Month axes `Dec 26`.
- **Null:** "–" with a tooltip "Not in the data". Zero is "0", never "–".

## 9. Mandatory labelling (every screen)
| Element | Place | Rule |
|---|---|---|
| As-of date | header, right of title, `--text-xs` muted | "Data as of <date from manifest>" |
| Source disclaimer | footer of every screen | verbatim text from the data source |
| Units | axis titles, table headers, KPI values | always present |
| Backtest | chart title prefix, legend, caption | "Backtest" wording, violet variant, never "forecast" |
| Forecast | caption under chart | band, horizon, dates covered, caveats |
| Shutdowns | on the chart on their dates | §7.9 |
| Active scope | filter bar + page subtitle | e.g. "Plant 1 · ZSPR, ZSPN · All materials" |

## 10. States
- **Loading:** skeleton in the final layout (cards, chart frames, table rows). Large files (forecast, daily consumption) load only on the screen that needs them, so each screen has its own skeleton.
- **Empty:** says what belongs here and offers an action ("No stock-outs this month for Plant 2 ZSPN. *Clear material filter*").
- **Error:** inline in the failed panel, names the file that failed, offers *Retry*; other panels stay usable.
- **Partial data:** a panel the data cannot support shows "Not available in the current data" and the reason — no placeholder numbers.
- **Success:** toast or checkmark for exports and copy-link.

## 11. Screens and responsive behaviour
Layout shell: header → sticky filter bar → screen tabs → content grid → footer (disclaimer).
- **≥ 1280:** target. 12-col grid, KPI row of 4, chart beside table.
- **768–1279:** KPI 2 across, charts full width, tables scroll inside their own container.
- **< 768 (390 checked):** filter bar collapses to a single "Filters" button opening a drawer (`--shadow-3`); plant switch stays visible; KPI 1 across; tables become horizontally scrollable *inside* a bordered container (the page never scrolls sideways); controls ≥ 40px tall.

## 12. Accessibility
- Visible 2px accent focus ring everywhere; logical tab order: header → filters → tabs → content.
- Text contrast ≥ 4.5:1 (§4.8); non-text (chart lines, icons, badges borders) ≥ 3:1 against surface.
- Status always icon + word + colour. Charts provide a "View as table" toggle for the plotted data.
- Combobox, radiogroup, tabs and sortable table headers use their ARIA patterns; charts have `aria-label` summarising the scope and period.
- `prefers-reduced-motion` and `prefers-color-scheme` honoured; the toggle overrides colour scheme only.

## 13. Implementation notes
- **Stack:** Vite + React + TypeScript; tokens in `src/styles/tokens.css`; Tailwind (when introduced) maps its theme to these variables, it does not redefine them. ECharts options read tokens with `getComputedStyle(document.documentElement)` and re-read on theme change. Lucide for icons.
- **Theming:** `<html data-theme="light|dark">` forces a theme; with no attribute the system preference applies.
- **Do not** add a token for one-off use; extend the scale here first, then use it.
