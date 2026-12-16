## 0. Before the build

- [x] 0.1 Per ui-craft `revise`, the before renders of the served Overview from the lock's tree, through the permitted offline QA serve (`scripts/smoke_app.py --then`, `--no-fetch`, an empty token, the synthetic showcase), at 1440 × 900, 1280 × 720, 1120 × 720, 1024 × 768, 768 × 1024 and 390 × 844, and Stale at 1280 × 720

## 1. The screen

- [x] 1.1 `OverviewScreen.tsx`: layout A, the left column (the switch, its date line, the metrics), the Low events card and the right column (the profile, the basal estimate) in one grid, then Meal size and the halves; the phone's stack in the locked order; the header comment says the new layout
- [x] 1.2 `OverviewScreen.css`: the mock's grid moved in, the metrics column's clamp and its 48 px gap kept, the 968 px container switch; the retired rows' rules (`__columns`, `__estimates`, `__insulin`) removed
- [x] 1.3 Every card, word, number, control and state unchanged; Loading's three blocks and the Stale and Unavailable header unchanged

## 2. The stories

- [x] 2.1 `OverviewScreen.stories.tsx`: the mock's plays carried over under the lock's story names: the first screen at 1440, 1280 and 1120 (both columns end inside it, not in Stale); the order at 1440, 1280, 1120, 1024, 768 and the phone; the 24 px gaps; own content heights; the halves; Meal size in proportion on the phone; nothing wrapping and the profile's legend one line from 864 px, only today's two wraps below it; the switch moving every card; No data, a window not yet read, Loading and Stale
- [x] 2.2 The plays the amended must-survive items retire replaced: Estimates Desktop and Phone, the insulin row's shapes in Tablet768, Tablet820, Tablet1024, Tablet1180, Edge1120, Edge1119 and Laptop1280, and Scrolled; Tablet820, Tablet1180 and Edge1119 keep their frames with the new band plays; the date-line, header and tab-bar checks kept
- [x] 2.3 A window not yet read drawn on the shipped screen by serving the fixtures without that window's answers, as the live adapter holds none until its reads land, then the fixtures again
- [x] 2.4 `OverviewRestructure.stories.tsx` and `OverviewRestructure.css` deleted

## 3. The lock document and the spec

- [x] 3.1 `docs/design/recommendations-redesign.md`: §1.3's Overview Default cell and its Loading cell's order; §4.2's Desktop and Phone lines for GlucoseProfile, BasalCard, MealSizeCard, InsulinSummaryCard, BolusReviewCard and LowEventsCard; §1.1's Overview row names no place and stands
- [x] 3.2 The surfaces spec delta: the low events card's and the insulin cards' requirements removed and added again under new names with the new placement, their other scenarios unchanged; the mock's requirement removed
- [x] 3.3 Archive order: `overview-restructure-lock` is archived before this change. Archived second, the lock would add the deleted mock's requirement back to the main spec, which this change's REMOVED entry cannot then take out

## 4. Evidence and gate

- [x] 4.1 The after renders at the same sizes and Stale, compared with the lock's renders, every visible difference listed
- [x] 4.2 `npx tsc -p frontend/ui`, `npm run build-storybook`, `UI_STORY=screens-overview node scripts/ui-stories.mjs check`, the fast frontend tests, and the live contract test and browser smoke on the showcase
- [x] 4.3 The full pull-request gate (AGENTS.md) once, on the commit that will be pushed
- [x] 4.4 #694 left open: the Insulin summary's and the Bolus review's form is a later piece, pending Connor's answer
