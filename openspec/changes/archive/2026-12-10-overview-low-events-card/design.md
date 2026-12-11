# Design — the low events card on the Overview (#692, piece 4)

The precedent is `openspec/changes/archive/2026-10-26-overview-insulin-cards/`
(#634, commit 0b5f5e60): the build that put two locked library cards on the
locked Overview. This change follows its shape step for step: the client read,
the live adapter, the screen and its CSS, the stories, the lock document's
§1.1, §1.3, §1.5 and §4.2, the generator's labels, the roster's description,
the contract test's literals, and before and after renders (ui-craft
`revise`). Line numbers are this branch's base, `692-3-low-events-card-lock`
at a3efa3b6.

## The four boundaries, inventoried

One fact, the window's low events, crosses analyzer → server projection →
fixtures and screen models → shipped surface (AGENTS.md, "One fact crosses four
boundaries").

| Boundary | Where | State before this change | This change |
|---|---|---|---|
| Analyzer | `ciq_autotune/low_events.py:93` `build_low_event_windows` | Serves every field (piece 1) | None |
| Projection | `ciq_autotune/api.py:1005-1017` `/api/explore/low-events`, `fixed(("low-events",), "low-events-v1", …)` | Served, one fixed result for the three windows | None |
| Cache | `api.py:100` `_LIGHTEST`, `api.py:183` `_RECORDED_DATA_RESULTS`, `api.py:2022` the roster's `"low-events"` entry | Warmed and kept across follow-up writes | Description only: the roster docstring `api.py:1987-1997` and its comment `api.py:2016-2018` name the read |
| Fixtures | `scripts/gen_ui_fixtures.py:955-967` `_low_events`/`_low_event` (`_LOW_EVENT_FIELDS`, line 960), `:970` `_require_low_events`; `frontend/ui/__fixtures__/ui-fixtures.json` `overview.<store>.low_events` for seven stores | Generated | `OVERVIEW_LABELS` (`:270-274`) drops the words §1.5 now holds; the regenerated JSON gains §1.5's four glossary rows |
| Seam | `frontend/ui/answers.ts:14` `Answers = typeof ui-fixtures.json` | Already types `overview.wearer.low_events` | None |
| Screen model | `frontend/ui/overview-model.ts:380-433` `lowEvents(store, window)`; `frontend/ui/direction.ts` `lows: 'down'` | Built (piece 3) | None |
| Component | `frontend/ui/components/LowEventsCard/` | Built; `PlacementMock*` stories (`LowEventsCard.stories.tsx:173-266`) mock the placement on today's Overview | The three `PlacementMock*` stories and their `Placed` helper are deleted; their checks move to `Screens/Overview` |
| Client | `frontend/data.js:224-230` (`fetchMealSize`, `fetchInsulin`), export list `:293` | No low events read | `fetchLowEvents(days)` beside `fetchInsulin`, exported |
| Live adapter | `frontend/ui/app/live.js:115-119` `insulinFigures`, `:156` `empty()`, `:281-288` `insulin`/`overviewWindow`, `:471` the Overview's keys, `:483` `drawnKeys`, `:889-891` `readWindow`'s doc | No low events | A trim `lowEventFigures` mirroring `_LOW_EVENT_FIELDS`, `low_events: {}` in `empty()`, `lowEvents(window)` under `once('low-events <w>')` through `served()`, inside `overviewWindow`, in the keys and `drawnKeys` |
| Day writes | `live.js:789-794` `readAnswersBack` (every Prompt answer: Yes, No, Not sure, False low), `:836-838` `grams`, `:842-849` `logCarbs`; `write` (`:565-572`) forgets its keys in `finally`; `readAll` (`:497-500`) reads only forgotten keys again | Each forgets only `prompts` and `day <iso>` keys, so the Overview's and Day's navigator's landed answers stay as they were | A Prompt answer also forgets `ANSWER_CHANGES` and reads back the navigator and months, and both carb writes forget `CARB_CHANGES` (below) |
| Screen | `frontend/ui/screens/Overview/OverviewScreen.tsx:180-186` the insulin row, `.css:36-40, 65-68` | Two cards | The card first in the row; the row's widths (ADR below) |
| App | `frontend/ui/app/App.tsx:186-190` draws `OverviewScreen` with `store="wearer"` | Unchanged | None: the screen reads the selector |
| Glossary page | `frontend/ui/app/main.tsx:11` imports `glossary` from the fixture JSON | §1.5 as it stands | Gains Low, Carbs eaten, No carbs and Pre-empted low through the regeneration |
| Memory | `frontend/ui/app/memory.js:5-7` keys remembered answers by build | — | None: a new build never reads a pre-card answer, so no remembered Overview lacks `low_events` |

## The existing assertions the change moves

Each changes in this change, in the same commit as the screen it pins.

- `Screens/Overview` (`OverviewScreen.stories.tsx`):
  - `oneHeight` (EstimatesDesktop, 156-178): the insulin row's children
    `['ui-scard ui-insulin-summary', 'ui-scard ui-bolus-review']` become three,
    the Low events card first; "two cards one height, the row as tall as the
    taller's content" becomes the three's, at 1440.
  - `inProportion` (EstimatesPhone, 182-193): the order after the basal estimate
    becomes Meal size, Low events, Insulin summary, Bolus review.
  - `noData` (102-107): `['No data' ×4]` becomes five, the card's among them
    (`wearer-unsynced` serves a null window).
  - `choose30` (198-222): also `overview.wearer.low_events.30.` present and
    `.14.` absent after the click.
  - `stale` (117-120): also the card drawing its last answer
    (`overview.wearer.low_events.14.`).
  - `tablet` (80-90, Tablet768/820/1180): keep their profile checks and gain the
    row's shape — spanning at 768 and 820, three across at 1180.
  - `scrolled` (127-139) holds unchanged: the Bolus review stays the last card.
  - The header comment (9-27) names the card.
- `LowEventsCard.stories.tsx`: `PlacementMockPhone`, `PlacementMockDesktop`,
  `PlacementMockTablet` (255-266) and `Placed`/`placed` (173-252) are deleted;
  once the screen draws the card the mock's portal would put a second card in
  the row and its plays would fail.
- `frontend/ui/app/App.stories.tsx:24-36`: the fake client's answered reads gain
  `fetchLowEvents`; without it the Overview's window read never settles
  ("any other read never answers") and `CatchUpResumesWhenShown` never clears.
- `frontend/ui/app/live.test.js`: the fake client (55) gains `fetchLowEvents`;
  "switching tabs back and forth" (151) counts one low events read per window;
  a test mirroring #634's (1626-1665) for the low events read; and tests that
  a Prompt answer, Log carbs and a carb grams edit each make the Overview read
  again, when next shown, exactly the reads that write changes (below).
- `frontend/data.test.js`: a test for `fetchLowEvents`'s path and its
  transport error, beside the deadline test that reads `fetchInsulin` (153-159).
- `frontend/ui/app/live.contract.test.mjs`: literals for the card (below), in a
  subtest named `Overview low events` placed before line 544's
  `if (!expected.overview) return;`, which would otherwise skip it on every
  store but the showcase.
- `docs/design/recommendations-redesign.md`: the #634 must-survive list
  (1627-1646) is superseded by a restated one with the 2026-12-10 entry's
  additions and its two amended items applied (1898-1914).
- `frontend/app.browser.test.mjs` holds unchanged and covers the card: the
  Overview waits for no `.ui-skeleton` (75, 104), so a low events read that
  never lands fails it, and "on a laptop screen the document never scrolls"
  (139-160) holds the Overview at 1280×720.

## The served answer each gate store gives, measured

`build_low_event_windows` called through `Store.open_readonly` on a scratch
copy of `mockups/qa-e2e.synthetic/harmonic.sqlite` and on each contract-test
case store emitted by `scripts/gen_qa_e2e_db.py --case <name> --out <scratch>`
(2026-12-10; no serve, no fetch). `previous` is `lows (reading_days of
data_days)`. In every one of these stores every answer tally, `carb_logged_lows`,
`preempted_lows` and `observed_days` is 0.

| Store | 14 d | 30 d | 90 d |
|---|---|---|---|
| showcase | 5 Lows; previous 0 (14 of 14) | 5; previous 0 (5 of 30) | 5; previous null (0 of 90) |
| c3-trial | 0; previous 0 (14 of 14) | 0; previous 0 (2 of 30) | 0; previous null (0 of 90) |
| c3-ic-trial | 0; previous 0 (14 of 14) | 0; previous null (0 of 30) | 0; previous null |
| pattern-correction-fold | 4; previous 3 (14 of 14) | 7; previous null (0 of 30) | 7; previous null |
| basal-and-carb-ratio-lower | 0; previous 0 (14 of 14) | 0; previous 0 (1 of 30) | 0; previous 0 (1 of 90) |
| pattern-correction-collapse | 5; previous 1 (14 of 14) | 6; previous null | 6; previous null |
| behavioral-missed-meal | 0; previous 0 (14 of 14) | 0; previous null | 0; previous null |
| pattern-meal-two-causes | 0; previous 0 (14 of 14) | 0; previous null | 0; previous null |

So the card's states in the app gate:

- **showcase**: 14 d a rise against a whole previous window of 0 (▲ 5, red: the
  lock's "previous count of 0 against Lows above zero", which no library
  fixture serves); 30 d a partly recorded previous window (no change); 90 d a
  null previous count (no change); every window not watched (the four "–").
- **c3-trial**, 14 d: no Lows against a whole previous 0 (0, a change of 0 and
  no arrow).
- **pattern-correction-fold**, 14 d: a rise against a nonzero whole previous
  count (▲ 1, red).
- The other five repeat one of those states, so they get no literals.

The contract test asserts the card's model as printed, per window: the Low
count, the change as `[direction, tone, amount]` or null, and the four log
rows, each "–" here. From the measurements above, to be re-read from the served
answer when written (never derived at assertion time):

| Store, window | Lows | Change | Carbs eaten, No carbs, Not sure, Pre-empted lows |
|---|---|---|---|
| showcase 14 | `'5'` | `['up', 'adverse', '5']` | `'–'` ×4 |
| showcase 30 | `'5'` | null | `'–'` ×4 |
| showcase 90 | `'5'` | null | `'–'` ×4 |
| c3-trial 14 | `'0'` | `[null, null, '0']` | `'–'` ×4 |
| pattern-correction-fold 14 | `'4'` | `['up', 'adverse', '1']` | `'–'` ×4 |

## What the contract test cannot reach

No gate store serves an observed Carb log day, so the live path from a served
answer tally, `carb_logged_lows` or `preempted_lows` to a printed number is not
asserted against the engine. It is asserted elsewhere: the selector is one
function for stories and app (`overview-model.ts:411`); the adapter's trim is
unit-tested with populated figures (task 2.2); and the card's stories print
every count above zero on `wearer-rescue-log`, whose fixture the generator
reads from this same endpoint. A QA case whose Carb log watched its window
would close the gap, at the cost of a new `QaCase`, its expectation dump and a
re-measure of the five QA budgets (AGENTS.md, "Maintaining QA coverage eras").
The coordinating session decided against a new case (2026-12-10); the
proposal records it as an accepted failure.

## ADR 692 — The insulin row's widths follow the Overview body, not the viewport

The lock places the card by viewport: three across from 1120 px, across the row
above the two insulin cards from 768 to 1119 px, stacked on the phone. Piece 4
builds it as one container query on the Overview's desktop body, not a media
query:

- `.ui-overview--desktop .ui-overview__body` becomes a named inline-size
  container. In it the insulin row is two columns, the Low events card spanning
  both (`grid-column: 1 / -1`), and at a container width of 968 px and up three
  columns with the card in the first. 968 px is the body a 1120 px viewport
  gives: 1120 less the 88 px rail (`NavBar.css:24`) less the pane's 2 × 32 px
  padding (`OverviewScreen.css:45`); three cards and two 24 px gaps then give
  the lock's 307 px card. From a 1272 px viewport the body holds at its
  1120 px maximum and each card at the lock's 357 px.
- The 768 px edge needs no rule of its own: below it the app draws the phone
  layout (`App.tsx:66`, `WIDE`), where the cards stack in source order with the
  card already before the Insulin summary.
- Three across, the grid's stretch makes the three one height, the row as tall
  as its tallest card's content; spanning, the card is its own content's height
  and the two insulin cards stretch to each other, as today. The basal
  estimate's and Meal size's grid (`grid-auto-rows: 1fr`) is untouched.

**Why a container, not a media query.** Storybook frames a story as a sized box
inside a wider viewport ("a frame's layout is its own, never the viewport's",
`scripts/ui-stories.mjs:485-487`), so a viewport media query would draw every
Overview story three across whatever its frame, and no play could pin the
768–1119 px shape. The library's existing width rules are container queries
(`ChangeMetrics.css:4, 42`; `ChangeTrace.css:3, 58`). A container on the body
draws the same row in a story frame and in the app.

**The consequence.** The body's width is the viewport's only when the pane
draws no scrollbar gutter, as with overlay scrollbars. With a classic
always-on scrollbar (about 15 px) the switch to three across lands near a
1135 px viewport. Between them the card spans the row, which the lock measured
wrap-free; three across never appears where a third is narrower than 307 px,
which the lock also measured wrap-free. So nothing wraps either way, and the
proposal records the shift as an accepted failure; the coordinating session
accepted this record and the shift (2026-12-10). The Edge1120 story says so in
a comment: a story frame draws no gutter.

**Hard to reverse?** The container is a seam every later width rule on the
Overview will lean on, and the plays pin its shape at named frames. Changing to
a media query later means re-framing those plays, so it is recorded here.

## The card in the app reads its window as the other cards do

Not a new decision; #634's rule (ADR 634, "The cards read their window as the
Overview's other cards do"), restated for this read. `fetchLowEvents(days)` on
the one client; `lowEventFigures` keeps exactly `_LOW_EVENT_FIELDS`, so the
app's answer and the stories' fixture have one shape; `once('low-events <w>')`
through `served()`, so an answer carrying `input_data_age` marks the Overview
behind and `catchUp` reads it again until current; `low-events <w>` in the
Overview tab's keys (each window, so a write's catch-up and Retry read it
again) and in `drawnKeys` for the window shown (so only the window on screen
can hold the Overview behind). A window switched to whose read fails marks the
Overview stale through `readWindow`'s existing failure path; the 90 d window
is read in the background like the others whether or not the switch enables it.

## Day writes change the Overview's answers, so they forget its reads

The low events read takes its counts from the Prompt answers and the Carb log, and every
write to either advances the recorded-data revision, so the server drops its
cached answer (piece 1's ADR, "The low events read is one fixed result").
The app does not ask again by itself: `readAll` reads only keys that were
forgotten, and today a Prompt answer forgets only `prompts` and the shown days
(`readAnswersBack`, `live.js:791`), and Log carbs and a grams edit only the
shown days (`:837`, `:847-848`). Without more, after answering a Low on the Day
tab the Overview would draw its old Carbs eaten, No carbs and Not sure as
current, and after a False low its old Low count.

The same defect predates the card for the Overview's other window reads, and
this change fixes it with the card's (the operator's rule: a defect found
mid-task is fixed in the same change). Every one of them is in
`_RECORDED_DATA_RESULTS` (`api.py:181-185`), so the server recomputes each after
either kind of write. The app need only read again those whose builder reads
what the write changed:

| Overview read (app keys) | Reads Prompt answers | Reads the Carb log | Forgotten by |
|---|---|---|---|
| Low events (`low-events <w>`) | yes: tallies and false-low spans (`low_events.py:70, 104`) | yes: carb-logged Lows, Pre-empted lows | a Prompt answer; Log carbs; a grams edit |
| Profiles (`time-of-day <w>`) | yes: false-low spans (`explore_time_of_day.py:65`) | no | a Prompt answer |
| Meal size (`meal-size <w>`) | yes: false-low spans (`meal_size.py:82`) | no: its meals are boluses' carbs | a Prompt answer |
| Outcomes (`outcomes`) | yes: false-low spans (`outcomes.py:416`) | no | a Prompt answer |
| Insulin (`insulin <w>`) | no | yes: Average daily carbs adds each entry's grams (`insulin_summary.py:67, 117`) | Log carbs; a grams edit |
| The analysis (`analyze`, `basal <w>`) | yes (`api.py:804, 818`) | yes: the exclusion signal (`api.py:803, 817`) | a Prompt answer; Log carbs; a grams edit |
| Day's navigator and the months read (`navigator`, `month <YYYY-MM>`) | yes: its Lows drop false lows (`day_navigator.py:113`, `low_events.py:70`) | no: it reads the readings and the answers only | a Prompt answer, read again with the Prompts (Day is on screen) |
| The Queue (`queue`, `findings`, `guidance`, `focus`) and the Trial roster (`trials`, `changes`) | yes: through the analysis, and the exposures' false-low spans (`explore_exposures.py:139`); the roster's comparisons drop false lows (`follow_up_comparison.py:329-330`) | yes: through the analysis; the roster's comparisons read the Carb log (`follow_up_comparison.py:331`) | none: held (below) |

- A Prompt answer of any kind forgets the false-low readers, not only a False
  low: an answer replaces the Prompt's earlier one, which may have been a
  False low, and the read-back runs once for a burst of answers.
- A Yes creates a carb entry with no grams, so it moves no insulin figure; the
  answer list leaves `insulin` out.
- `analyze` is also the Queue's key, but forgetting it alone does not make
  the Queue read it again: the Queue draws its composed read (`queue`), which
  stays landed, and `readAll` reads only forgotten keys. `basal 30` reads
  through `analyze`, so both are forgotten.
- **The Queue and Changes have the same staleness, found in the build and
  held** (the coordinating session asked for the Queue's reads to be checked,
  2026-12-10). Every Queue read rests on the analysis: the findings snapshot
  is prepared from the 30-day analysis, scenarios and exposures
  (`api.py:507-522`), the guidance is composed from it (`api.py:573`), the
  Focus list's pinnable Patterns from the guidance (`api.py:1820`), and the
  case files from the same products (`api.py:645`). The Trial roster, the
  Queue's and Changes' shared read, is keyed by the input revision, which
  every write advances, and its comparisons read both the answers and the
  Carb log. Before this change a Day write forgot none of them, so the Queue
  and Changes drew their pre-write answers as current until a Retry, a Queue
  write or a sync. Forgetting them, as a first build of this change did, is
  not safe (review A1, 2026-12-10): a Queue Setting write sends the guidance
  it reads at send time (`live.js` `SENDS`), and Done carries only the subject,
  the guidance's generation and the input revision; the engine records its
  own current candidate's items for the subject (`api.py:1748-1766`,
  `selected_source` `:1728-1735`). With the guidance forgotten, a Done pressed
  while the Queue still draws its card from before the write is sent on the
  new guidance and accepted, recording a suggestion other than the one drawn.
  Kept, the Done carries the drawn card's generation, which the write has
  made stale, and the engine refuses it (`stale_source`). So a Day write
  forgets none of the Queue's or Changes' reads; the test `a Done after a Day
  write is sent on the guidance the drawn card came from` pins it. Reading
  them again safely needs the Queue's writes to send the guidance the drawn
  card came from, a mechanism the coordinating session has not admitted.
- **The navigator and the months read** count Lows without the false lows
  the answers mark (since #697), so a Prompt answer forgets `navigator` and
  each `month <m>` read and reads them again with the Prompts: Day is on
  screen, so "read when next shown" would not reach them. Each stays drawn
  until its new answer lands. A carb write leaves them: the navigator reads no
  Carb log (`build_day_navigator`, `day_navigator.py:99-133`).
- `time-of-day 14` is also the Day tab's; it is read again on its next
  showing, once.

So `live.js` defines, once beside `WINDOWS`, `ANSWER_CHANGES` and
`CARB_CHANGES` as the table's columns give them. `readAnswersBack` forgets
the first, with the navigator and the months it reads back, and `grams` and
`logCarbs` both forget the second. There are two lists because the two kinds
of write change different reads, and no third copy of either. No write reads
the Overview's back: the Day tab is on screen, and the Overview reads them
when next shown, through the same `once` path as its first read. The server
may answer with its labelled predecessor while it recomputes, which marks the
Overview behind until it is caught up (ADR 566). `write` forgets in `finally`,
so a refused write forgets them too, as it does its day keys. The adapter has
no carb-delete or answer-clear path today; one added later forgets the list
its write changes. This needs no new mechanism: it is the three key lists
these writes already pass.

## The lock document's edits

All are the 2026-12-10 entry's own instructions ("§1.1, §1.3 and §1.5 follow
then", its rows "piece 4 adds to §1.5 … in this wording", its must-survive
items "added by piece 4"):

- §1.1 Overview row: "and the Low events card" with "§2.5 2026-12-10 #692".
- §1.3 Overview row: Default names the card first in the insulin row; Empty its
  "No data"; Loading its skeleton; Other states its not watched ("–" for the
  four log counts) and its no change against a partly recorded or null
  previous window.
- §1.5: the rows **Low**, **Carbs eaten**, **No carbs** and **Pre-empted low**
  in the entry's wording, before the bolus rows' block or where the table's
  order puts them.
- §4 count sentence and §4.2 entry 31: "voted, not yet locked" reads "locked
  2026-12-10"; entries 29–31's Desktop and Phone lines name the placement as
  built (they already state it; only status words move).
- §2.5: one dated line, "<date> — the low events card on the Overview (#692
  piece 4)", restating the Overview's must-survive list, superseding the
  2026-10-26 #634 list, with each line naming the story or render that shows
  it. It adds nothing the 2026-12-10 entry did not: its eight additions and its
  two amended items applied. No quotation but the operator's recorded words.
