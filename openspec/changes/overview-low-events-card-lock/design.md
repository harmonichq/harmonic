# Design — the Overview's low events card (#692, piece 1)

## ADR 692 — A count of Lows beside how they were answered, on today's Overview

Connor's request (#692) is one card on the Overview: low events for the
selected window, against the window before it, split by how each was treated.
Triage settled nine rules the lock session holds. None reopens in the session.

1. **What it counts.** The card counts Lows, the glossary's Low (CONTEXT.md;
   ADR 553, `openspec/changes/recommendations-redesign/design.md:1608`): a CGM
   run at or under 70 mg/dL, anchored at its nadir, false lows dropped by the
   read. It counts them for the window the Overview shows (14, 30 or 90 days),
   moving with the Overview's one window switch as the basal estimate, Meal size
   and the insulin cards do, and compares the count with the window of the same
   length before it.
2. **How the Lows were answered, as counts.** Beside the count the card prints
   the three answer tallies, confirmed rescue, explicit no and not sure; the
   Lows a hand-logged Carb log entry covers; and Observed rescue coverage as
   days observed of days in the window. Counts only. The surface carries no
   rescue rate, no coverage percentage, no denominator over rescues, no
   "nothing logged" remainder, no per-low ledger or audit trail, and no word
   that reads an unlogged low as untreated (CONTEXT.md's Avoid lists for Rescue
   carb, Pre-empted low and Observed rescue coverage).
3. **Pre-empted lows stand apart.** The card prints the window's Pre-empted
   lows as a count beside the Lows, never as a slice of them. A Pre-empted low
   never printed and is not a Low (CONTEXT.md, Pre-empted low).
4. **No before or after split.** #692 asked to split carbs logged ahead of a
   low from carbs logged after it. The store cannot tell the two apart for a
   prompt answer, so the card has no such split.
5. **Display only.** No advice, no setting move, no Finding, no control. The
   Overview is a report ("No Queue items and nothing to act on", §1.1).
6. **Today's layout.** The card ships on the Overview as it is today. Connor
   finds the page too long and the Insulin summary and Bolus review weak at a
   glance; the restructure that answers that is separate later work. The session
   decides the card's desktop row and phone order on today's page, and keeps
   every item on the current must-survive list, one scrolling page with the
   summary as its first screenful among them.
7. **Words.** Every user-facing word comes from CONTEXT.md and the lock doc's
   §1.5. A new word is a §1.5 addition Connor approves in the session.
8. **Grounding.** Synthetic fixtures and the one permitted offline QA serve in
   AGENTS.md only. No real data on any canvas, artifact, render or commit.
9. **The read is piece 2's.** The card reads `GET
   /api/explore/low-events?days=N` (change `overview-low-events-read`). The lock
   requires no number that read does not serve, unless the amendment names it
   as an open item for Connor.

## Order and siblings

- **This piece waits on the read.** The session starts only after piece 2
  (`overview-low-events-read`) merges, on a branch rebased onto it, because the
  stories' fixtures are that read's answers. This is #633's order: #632 served
  the insulin read before the cards were locked
  (`docs/design/recommendations-redesign.md:1557-1559`).
- **The Days tab is aligned elsewhere.** A sibling piece (change
  `days-count-lows-as-the-card`) makes the Day tab's per-day low marks count the
  same Low. This card does not touch them. The Overview has no day ribbon: its
  recent-days strip went on 2026-10-14 (lock doc header, lines 24-27).

## The served shape, and where each field goes

Each window of `/api/explore/low-events?days=N` (piece 2's ADR "The low events
shape"):

| Served field | On the card |
|---|---|
| `window` null | "No data" under the title, no number |
| `window.start`, `window.end` | No consumer. The card prints no window, as the insulin cards print none; the Overview's switch and date line name it |
| `window.data_days` | No consumer since Connor's "Drop the row" (2026-12-10): the Carb log days row that printed it is gone |
| `lows` | The Low count |
| `previous.lows` | The change, `lows − previous.lows` between the printed counts, when the previous window is fully recorded; null draws no change |
| `previous.reading_days`, `previous.data_days` | Whether the previous window is fully recorded (`reading_days` equal to `data_days`), partly recorded, or holds no reading |
| `previous.start`, `previous.end` | No consumer, for the same reason as the window's bounds |
| `answers.confirmed_rescue`, `answers.explicit_no`, `answers.not_sure` | The three answer tallies |
| `carb_logged_lows` | The Lows a hand-logged Carb log entry covers, summed with `answers.confirmed_rescue` as Carbs eaten (Connor's vote d, 2026-12-10) |
| `observed_days` | Never printed ("Drop the row", 2026-12-10): when 0, the Carb log watched no day of the window, and Carbs eaten, No carbs, Not sure and Pre-empted lows print "–", not 0 |
| `preempted_lows` | The Pre-empted low count, apart from the Low count |

Every number the lock expects has a producer above: the Low count, its change,
Carbs eaten, the No and Not sure tallies, and the Pre-empted low count. The previous window's reading days print
nowhere: Connor chose no change and no previous count for a partly recorded
window (vote e, 2026-12-10). Only the Low count carries a
change: the read serves no tallies, carb-logged count, coverage or Pre-empted
count for the previous window (piece 2's ADR "The previous window carries only
its Low count").

`carb_logged_lows` is the Lows a manual Carb log entry covers within 20 minutes
of the nadir with no stored answer, the prompt queue's own coverage rule (ADR
0011). Hand-logging is the wearer's usual way of treating a low, and such a Low
reaches no prompt, so without this count a treated Low would sit under no
tally. A stored answer matching the Low (within the 10-minute anchor
tolerance) takes precedence, so it is left out of this count; but the tallies
count answers by the anchor they were given, so a Low a later sync moves past
that tolerance can sit in both. The card must show it, as a count.

## What the precedent did, step by step

`openspec/changes/archive/2026-10-26-overview-insulin-cards-lock/` (#633,
merged as b3e7ae2a, archived as aa2e6fce) is the shape this session follows.

1. It read a served answer that already existed: #632 served
   `/api/explore/insulin?days=N` before #633 began.
2. It wrote this kind of change, answered a plan review, and committed it on
   the lock's branch.
3. It settled its open names under Connor's delegation (Food, not Meal) and
   recorded them as numbered defaults pending the replay.
4. It amended the lock doc: a dated §2.5 entry with the request, the cards,
   the states, the defaults and the words admitted ahead of their §1.5 rows;
   §4.2 entries 29 and 30, each with its states, fields, desktop and phone.
5. It built the generator's missing state as a store (`wearer-no-bolus`,
   through a new `ui_patient.materialize` keyword whose default left every
   store byte-identical), guarded it in `_require_insulin`, and added the
   cards' plain words to `OVERVIEW_LABELS`.
6. It built the two components and their selectors in
   `frontend/ui/overview-model.ts`, every printed number `Sourced`, with a
   story per state at 390 and at half the desktop row, each with a play.
7. It ran the cold critique and answered its round (each skeleton its own
   rows; a `wearer-no-delivery` store for No data).
8. It acknowledged the stories' "0.0 U" literals in the public scan's
   dose-ratio baseline, through the scan's own re-record flag.
9. It recorded "locked" in the header with the commit and Connor's words.
10. #642 archived the change and rolled its requirement into
    `openspec/specs/surfaces/spec.md`; #634 then put the cards on the Overview,
    added their §1.5 rows, §1.1 and §1.3, and replaced the must-survive list.

## Where each part lands in the lock doc

- **Header.** After "locked", one bullet after "Settings' Sign out locked
  2026-11-28" (`docs/design/recommendations-redesign.md:97`): "**Low events
  card locked <date>** (#692, §2.5): Storybook `<Component>` at commit
  `<sha>`", the placement it was locked with, "to be put on the locked
  Overview by piece 3", and Connor's words. The header is this document's
  Approved screens record.
- **§2.5.** A dated entry after the 2026-11-28 Sign out entry (ending at line
  1795), before §2.6: the request, rules 1–6, the states, the placement, the
  words, open items, and the must-survive items piece 3 adds.
- **§4.2.** Entry 31 in the **Overview** group, after entry 30
  BolusReviewCard (line 2156): its title, rows, states, the fields in the
  table above under `/api/explore/low-events?days=N`, desktop, phone and
  "Nothing to act on". The §4 count sentence (line 1819) gains the card.
- **§4.2 Delta** (entry 28, line 1905): every change on every screen is a
  Delta. If Connor gives the Low count's change a good way, it joins the table
  there and in `frontend/ui/direction.ts`.
- **§1.5.** Untouched in this change. The amendment admits the card's new
  words to the library component ahead of their rows, as the 2026-10-25 entry
  did, and names the rows piece 3 adds with the card on the Overview. The
  shipped Glossary page lists only terms the app prints.
- **§1.1, §1.3.** Untouched here; piece 3 names the card in the Overview's
  rows.
- **Must survive.** The current list is the 2026-10-26 #634 entry's (lines
  1627–1646). The amendment adds the card's items for piece 3 to show; it
  removes none.
- **`mockups/INDEX.md`.** Not in this tree: #511 (a8de4d3a) deleted it, and
  #633 touched no ledger. The header line above stands in for the ui-craft
  ledger line, as it did for every lock since.

## The stories the lock lists

By analogy with `InsulinSummaryCard.stories.tsx`, whose states are Populated,
No boluses, No data, No delivery and Loading, each at 390 and at a desktop
width its placement sets. Each names the store that serves it.

- **Populated**: `wearer-rescue-log` at 14 days, where piece 2's guard holds
  every count above zero and `0 < observed_days < window.data_days`. Its play
  traces the Low count, the change, Carbs eaten, the No and Not sure tallies
  and the Pre-empted lows.
- **Not watched**: `wearer` at 30 days. It has Lows and a fully recorded
  previous window, but every tally, the carb-logged count, the observed days and
  the Pre-empted lows are 0, because the generator stamps the person's writes
  after every window ends. Its play asserts the Lows and change as served, "–"
  and no number for Carbs eaten, No carbs, Not sure and Pre-empted lows (a
  window the Carb log never watched, the lock's rule since "Drop the row",
  2026-12-10), and no word that names a Low as untreated.
- **Previous partly recorded**: a store whose previous window has
  `0 < previous.reading_days < previous.data_days`. None of piece 2's four
  stores serves it. Theory, from the stores' lengths: `wearer-focus-maturing`
  (57 days, `gen_ui_fixtures.py:517`) at 30 days has about 27 reading days of
  30. The card must not draw the change as if the two windows were alike: a
  count over 27 days of readings against one over 30 is not like for like.
- **No previous Lows**: `wearer-first-days` at 14 days, or `wearer` at 90
  days, both serving `previous.lows` null (piece 2's guard). The card draws no
  change, as MetricFigure's "no previous data". It must not print 0, or any
  change, which would read as a previous window without a Low.
- **No Lows**: a window whose `lows` is 0. No store is known to serve it.
  `wearer-no-bolus` does not: `materialize` drops only the bolus rows and keeps
  the wearer's CGM (`ui_patient.py:580-581`), so its Lows are the wearer's. The
  session first checks `wearer-first-day` (one day); if it serves 0 Lows, the
  generator serves the read for it. Otherwise it builds a store through a
  `materialize` keyword whose default leaves every store byte-identical.
- **No data**: `wearer-unsynced`, `window` null: "No data" under the title,
  and no number.
- **Loading**: the card's skeleton in its own rows at the populated height.
- **Stale** is a screen state, not a card story: the Overview's `StalePhone`
  and `StaleDesktop` draw each card's last answer under Unavailable and Retry.
  The amendment adds the card to that must-survive item for piece 3.

Piece 2 defines `_require_low_events`. The session extends it for each store
it adds, and never redefines it.

## What the prechecks demand

`frontend/ui/prechecks.js`, run over every story by `npm run test:ui`:

- **(a)** No sentence or question in visible text. Labels only.
- **(b)** Every visible word and accessible name in
  `frontend/ui/__fixtures__/ui-allowlist.json`, which the generator writes
  from §1.5 and its label lists. "Lows", "Yes", "No", "Not sure", "of",
  "days", "vs" and "previous" are already admitted. "Pre-empted", "rescue",
  "observed" and "logged" are not: each needs Connor's approval and an
  admission.
- **(c)** Any button is its role's §4.1 height. The card has none.
- **(d)** At most one primary. The card has none.
- **(e)** Every visible number sits in a `[data-source]` naming its fixture
  field, or a formula over fields in its `data-format`, and equals it as
  printed. The change traces as `lows − previous.lows`; Carbs eaten, the sum Connor chose
  (vote d, 2026-12-10), as `answers.confirmed_rescue + carb_logged_lows`
  (`frontend/ui/provenance.js:70-95`).
- **(f)** Nothing scrolls inside the card.
- **(g)–(n)**, the keyboard walk and contrast: a card with no control has no
  Tab stop. Any graphic it draws carries an accessible name.

## Questions for the session's one round

- **Placement.** Today the desktop rows are the basal estimate, Meal size,
  then the insulin row; the phone order ends Insulin summary, Bolus review.
  `ScrolledPhone` and `ScrolledDesktop` assert the Bolus review is the last
  card, and `EstimatesPhone` and `EstimatesDesktop` assert the exact order and
  heights. Any placement changes those plays in piece 3. The equal-height rule
  stays on the basal estimate's and Meal size's rows.
- **Labels for the tallies.** §1.5 already has "Yes / No / False low / Not
  sure" as the answers at a low. Reusing Yes, No and Not sure adds no word;
  new labels add §1.5 rows.
- **The change's direction.** Whether fewer Lows is the good way, coloured as
  Below 70's is, or the change stays neutral.

## Open items for Connor

1. **How the carb-logged Lows print.** The card shows `carb_logged_lows` as a
   count either way.
   - *Its own figure.* It prints beside the three tallies under a word of its
     own. No §1.5 term fits today: "Log carbs" is a verb, and "logged" is not
     in the allowlist. So it needs a new §1.5 row Connor approves, admitted to
     the library card ahead of the row. It keeps the person's answer apart from
     their log.
   - *Together with confirmed rescues.* One figure prints
     `answers.confirmed_rescue + carb_logged_lows`, traced as a formula. It
     cannot sit under "Yes", which names an answer no one gave for a
     carb-logged Low, so it too needs a new §1.5 word. It also adds answers to
     Lows: the read tallies answers by anchor and carb-logged Lows by Low
     (piece 2's ADR, "What the read does not serve"), so the sum is the
     person's records of carbs at a low, not a count of distinct Lows.
   Either way the card prints no "nothing logged" remainder and no rate.
2. **A partly recorded previous window.** The card must not draw the change
   as if the windows were alike. Connor chooses between two options. The
   first draws no change, as for a null previous count. The second draws the
   previous count with its reading days of its days, as counts, which adds
   `previous.reading_days` and `previous.data_days` to the printed fields.
