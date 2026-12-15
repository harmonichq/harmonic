# Build the Overview's restructure (#694, piece 2)

## Why

Connor asked (#694) for an Overview a wearer reads without scrolling on a
laptop, and locked layout A as drawn on 2026-12-12: "go for it"
(`docs/design/recommendations-redesign.md`, §2.5 2026-12-10 #694; ADR 694 in
`openspec/changes/archive/2026-12-15-overview-restructure-lock/design.md`). The lock drew it as a
mock in the component library and left the shipped screen alone. This change
is the lock's build piece: the `revise` work order on the shipped Overview,
checked against that entry and nothing else. It makes no decision of its own,
so it records no ADR; ADR 694 governs.

## What changes

- **The Overview moves to layout A at every band.** On desktop from a 1120 px
  viewport, two columns to the fold: the window switch and its date line, the
  metrics and the Low events card on the left; the glucose profile, level with
  the switch, and the basal estimate on the right; beneath both, Meal size
  across, then the Insulin summary and the Bolus review as halves. From 768 to
  1119 px the switch and the metrics beside the profile, then the Low events
  card, the basal estimate and Meal size each across the body, then the
  halves. On the phone the summary, Low events, the basal estimate, Meal size,
  the Insulin summary and the Bolus review. Every card sits 24 px under what
  precedes it at its own content's height; the metrics column keeps its
  `clamp(280px, 100% − 48px − 300px, 360px)` and its 48 px gap.
- **Nothing else changes.** Every card, word, number, control and state draws
  as today. Loading keeps its three full-width blocks, and Stale and
  Unavailable keep today's header.
- **The mock goes.** Its grid moves into `OverviewScreen.css`, and
  `OverviewRestructure.stories.tsx` and `OverviewRestructure.css` are deleted,
  as the lock's build piece says and as the #692 build deleted its placement
  mocks. The mock's stories and plays run on `Screens/Overview` under the
  names the lock entry cites (`A1280`, `A1024`, `APhone`, `A1280Stale` and the
  rest), so the lock's must-survive list still names stories that exist. They
  replace the plays the amended must-survive items retire: Estimates Desktop
  and Phone, the insulin row's shapes in the Tablet, Edge and Laptop stories,
  and Scrolled.
- **The lock document's placement lines follow:** §1.3's Overview Default cell
  and its Loading cell's order, and §4.2's Desktop and Phone lines for
  GlucoseProfile, BasalCard, MealSizeCard, InsulinSummaryCard,
  BolusReviewCard and LowEventsCard. §1.1's Overview row names no place, so it
  stands.
- **The surfaces spec:** the low events card's and the insulin cards'
  placement requirements say the new places, and the mock's requirement is
  removed.

## Not in this change

- The Insulin summary's and the Bolus review's own form, which #694 also finds
  weak at a glance. It stays open on #694 as a later piece, pending Connor's
  answer, and this change does not close #694.
- Any change to the engine, the API, the fixtures, the app's reads, or the
  live contract test's screen models: no screen-model fact moves.

## Risk contract

- **Must prevent:**
  - a card, word, number, control or state the Overview did not draw before
    this change, or one it drew that it no longer draws;
  - a must-survive item of the #694 entry lost, or a play that passes while a
    part it asserts is cut, wrapped, out of order or not measured with the
    app's font loaded;
  - the Overview's document scrolling, or a part placed other than the lock
    entry places it at any band;
  - a printed number without its served source (precheck rule (e)), a word
    outside the allowlist (rule (b)), or a sentence (rule (a));
  - real health data on a render or commit, a credential in one, a store under
    `tconnect-data/` opened, a live pull, or any serve but the permitted
    offline QA serve.
- **Must recover:** nothing automatic. A wrong place is a revision of this
  branch; a lock that turns out wrong is an amendment, in Connor's words.
- **Accepted failure:** with a classic, always-on scrollbar the layout changes
  shape about 15 px later than a 1120 px viewport (ADR 692, ADR 694).
- **Unsupported:** the Overview's Stale state fitting 1280 × 720 (the header's
  Unavailable and Retry push the basal estimate's legend past it); the
  time-in-ranges bar's band labels from 768 to 784 px and the glucose
  profile's legend from 768 to 863 px, which the Overview already wrapped at
  the same widths.
- **Evidence owed:** the `Screens/Overview` plays at every band and state
  through the Storybook prechecks; renders of the served Overview through the
  permitted offline QA serve at 1440 × 900, 1280 × 720, 1120 × 720,
  1024 × 768, 768 × 1024 and 390 × 844, and Stale at 1280 × 720, compared
  with the lock's renders; the live contract test and the browser smoke on
  the showcase; OpenSpec validation and the decision-record guard; the full
  pull-request gate once on the commit that will be pushed.
