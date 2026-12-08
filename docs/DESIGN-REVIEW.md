# Design review and QA — S-3 (dashboard-insights, including dashboard-core)

Reviewed: `feature/s-3-dashboard-insights` (same tree as `main` at `d2a1bc4`), production build served with `VITE_BASE=/ npm run build && vite preview`, driven in headless Chromium at 1440 and 390 px, light and dark.

**Method note.** The screenshots saved in `shots/` could not be read back by the reviewing seat. Every score below therefore rests on measurement in the real browser (computed styles, resolved colours, bounding boxes, keyboard focus, console), re-runnable with `scripts/design-audit.cjs`, `scripts/contrast-check.cjs` and `scripts/click-through.cjs`. Items that need a human eye are marked **not verified visually**.

## Checklist scored against `docs/DESIGN.md`

| # | Item | Verdict | Evidence | Fix |
|---|---|---|---|---|
| 1 | First impression, one product | **Not verified visually** | One font family, one accent, tokens only, no console errors in 8 views | A human should look at `shots/` before sign-off |
| 2 | Hierarchy | Pass | Sizes used 12/14/16/20/24 (+32 hero on Reorder), one hero card per screen, headings/body/captions differ in size, weight and colour | none |
| 3 | Alignment and spacing | Pass | `main` is 1280 px centred at 1440; no element wider than the viewport outside table scroll regions; gaps from the space scale | none |
| 4 | Typography | Pass | One family (`ui-sans-serif` stack), scale 12–24 plus 32 hero, tabular numerals | none |
| 5 | Colour and contrast | **Fail, fixed** | 4.20:1 for the selected "Plant 1" and "All" pills in dark (accent text on accent-soft). After fix: 0 of 255 and 0 of 365 text nodes below 4.5:1 (3:1 large) in light and dark, both screens | `app.css`: selected `.seg__item` and `.chip` text uses `--text`, the accent stays on border and fill |
| 6 | Components | Pass | Controls 32–36 px on desktop, shared radii, hover/focus/active/disabled present, no browser defaults seen | none |
| 7 | States | Pass | Loading skeleton, empty ("Nothing to reorder for this selection", "No stock lines for this selection", "No slow-moving materials"), inline error with Retry, CSV success toast: all covered by tests | none |
| 8 | Responsive | Pass | No horizontal page overflow at 390 or 1440 in any of 8 views; filters collapse behind a Filters button on phone | none |
| 9 | Dark mode | Pass after fix | Designed dark tokens, same hierarchy; contrast re-checked after item 5 | none |
| 10 | Accessibility | Pass with note | Focus ring 2 px accent, offset 2 px, on every one of 13 stops tabbed; skip link; radiogroup/tab/combobox roles. 0 controls under 40 px at 390 px. 28–41 controls are 32–36 px at 1440 (desktop, within the design's 32/36/40 set) | none |
| 11 | Copy | Pass | Labels say what controls do; empty states and errors name the cause; no placeholder text. The "Material group is not used anywhere" footer is a deliberate disclaimer | none |
| 12 | Motion | Pass | `prefers-reduced-motion` rule present; no motion without a trigger | none |

## Controls clicked in a real browser (28 clicks, 0 page errors)

Plant 1 / Plant 2 / Compare, type All / ZSPR / ZSPN, material picker (pick and clear chip), five KPI metric cards that switch the monthly chart, theme toggle (system → light → dark → system), tab Reorder and back, urgency cards Critical / High / Medium / Low and Clear urgency filter, sort by Order qty and Cost, row expander, pager Next / Previous, Export CSV (toast), chart hover.

Observations (not defects against DESIGN.md, worth a look):
- The theme toggle's first click from "System" changes nothing visible when the OS is already light, because the cycle starts with an explicit "light".
- Urgency cards are cumulative multi-select (Critical then Medium shows both). The "Select to filter the list" hint does not say so.
- The first click on a sortable numeric column sorts descending.

## Blocking finding

`dashboard-insights` is meant to deliver questions 3 to 6 (consumption and shutdowns, forecast, accuracy, spend against plan). The branch holds only the Inventory health and Reorder screens. `src/screens/` has `health` and `reorder` only, and `selection.ts` knows only `health | reorder`. The data for the missing screens is published in `public/data/` (consumption_*, forecast_*, accuracy_*, spend_plan_vs_actual, shutdowns, seasonality) and is unused.

## Automated tests added (`src/qa/`, 31 tests; full suite 61 of 61 pass)

- `fidelity.test.tsx`: renders the app against the real `public/data` files and checks stock value, quantity per unit, material count, reorder counts per urgency, total cost, and a single material's row, for Plant 1, Plant 2, each type, Compare and a single material.
- `scope.test.tsx`: no `material_type` outside ZSPR/ZSPN (the published `ALL` aggregate row is allowed), only the two plants, no material-group key in any data file, no material-group text or other type code on screen, the type filter offers only All/ZSPR/ZSPN.
- `controls.test.tsx`: plant switch (click and arrow keys), type filter, material picker (select, clear, no match), tabs, theme toggle, KPI cards, urgency filter, sort, row expander, CSV export.
