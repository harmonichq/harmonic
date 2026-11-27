## 1. Structure and look
- [x] 1.1 Information architecture, glossary and draft lock approved
- [x] 1.2 Three directions on the design canvas; one chosen

## 2. Component inventory
- [x] 2.1 Inventory of 15–20 components with states, served fields and desktop equivalents, approved

## 3. Library
- [x] 3.1 React, TypeScript, Storybook and per-story screenshot capture set up
- [x] 3.2 Components implemented and approved in batches

## 4. Compose
- [x] 4.1 Each screen composed from the library as Storybook screen stories and locked (ADR 481 amendment)

## 5. Build
- [ ] 5.1 Screens assembled from the library against real data (separate ticket)

## 6. Swap (#495)
- [x] 6.1 The app replaces the desk as the only shell; the desk is preserved as v0.1.0
- [x] 6.2 Specifications describe the five tabs, not the desk (ADR 495)
- [ ] 6.3 The operator opens the app on real data before merge
- [x] 6.4 Contract tests and one browser smoke replace the behaviour ledgers (#475, ADR 475)
- [ ] 6.5 The PR's CI finishes within #475's budget, measured on its run
- [x] 6.6 The findings answer serves only what the app reads, and the desk mirror's fixture inputs go (#531, ADR 531)
- [x] 6.7 The desk's last evidence routes, scoped window, row copies and demo set go (#547, ADR 547)
- [x] 6.8 A standalone habit is its own Queue card, pinned into a Focus under its own key (#528, ADR 528)
- [x] 6.9 The Overview's Meal size card reads one 90-day window of the engine's own meals (#501, ADR 501)
- [x] 6.10 One low line, 70 mg/dL everywhere: a habit's price, row and case file count one population (#553, ADR 553)
- [x] 6.11 The Meal size card spans the Overview's second row at the estimates' height, in their colours (#559, ADR 559)
- [x] 6.12 The Meal size card follows the window, and its Range stands in front of its dots (#565, ADR 565)
- [x] 6.13 The Meal size card draws each size from its percentiles, and no meal on its own (#570, ADR 570)
- [x] 6.14 On a phone, a maturing carb ratio Trial's meal trace legend keeps Meals, Before and After on one row at 390 and 320 px, pinned by a story play (#611)
- [x] 6.15 The Overview's Meal size card is titled "Climb by meal size" in the app, its stories, the lock doc's §1.5, §2.5 and §4.2, and the glossary (#611)
- [ ] 6.16 The meal-size read serves each size's At 3 h 25th and 75th percentiles and stops serving the Climb's 10th and 90th and the minutes to peak, pinned by the API test (#602, ADR 602)
- [ ] 6.17 The Climb by meal size card draws each size as two lines, Climb and At 3 h, each a median dot on a capped 25–75% whisker, with every state of the lock's §2.5 2026-10-20 amendment as a story and a play (#602, ADR 602)
- [ ] 6.18 Peak at leaves the lock doc's §1.5, the glossary and CONTEXT.md, and the live contract test asserts the showcase's Meal size as literals in its new shape (#602)
- [ ] 6.19 The pull request carries the card's before and after renders at 390x844 and 1440x900 (#602)
