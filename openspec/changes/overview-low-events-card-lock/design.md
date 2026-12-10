# Design — the Overview's low events card (#692, piece 1)

## ADR 692 — A count of Lows beside how they were answered, on today's Overview

Connor's request (#692) is one card on the Overview: low events for the
selected window, against the window before it, split by how each was treated.
Triage settled nine rules the lock session holds. None reopens in the session.

1. **What it counts.** The card counts Lows, the glossary's Low (CONTEXT.md;
   ADR 553, `openspec/changes/recommendations-redesign/design.md:1608`): a CGM
   run at or under 70 mg/dL, anchored at its nadir. It counts them for the
   window the Overview shows (14, 30 or 90 days), moving with the Overview's one
   window switch as the basal estimate, Meal size and the insulin cards do, and
   compares the count with the window of the same length before it.
2. **How the Lows were answered, as counts.** Beside the count the card prints
   three tallies: confirmed rescue, explicit no and not sure (CONTEXT.md,
   Observed rescue coverage). It prints Observed rescue coverage as days
   observed of days in the window. Counts only. The surface carries no rescue
   rate, no coverage percentage, no denominator over rescues, no per-low ledger
   or audit trail, and no word that reads an unlogged low as untreated
   (CONTEXT.md's Avoid lists for Rescue carb, Pre-empted low and Observed
   rescue coverage).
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
9. **The read is piece 2's.** Piece 2 serves, per window: the Low count, the
   previous window's Low count, the three answer tallies, the observed days and
   the Pre-empted low count. The lock requires no number that read does not
   serve, unless the amendment names it as an open item for Connor.

## What the precedent did, step by step

`openspec/changes/archive/2026-10-26-overview-insulin-cards-lock/` (#633,
merged as b3e7ae2a, archived as aa2e6fce) is the shape this session follows.

1. It read a served answer that already existed: #632 served
   `/api/explore/insulin?days=N` before #633 began. This session likewise
   starts after piece 2 merges.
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
  BolusReviewCard (line 2156): its title, rows, states, fields under piece
  2's route, desktop, phone and "Nothing to act on". The §4 count sentence
  (line 1819) gains the card.
- **§4.2 Delta** (entry 28, line 1905): the Low count's good way joins the
  table there and in `frontend/ui/direction.ts`, if the session gives the
  count's change a direction. Every change on every screen is a Delta.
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

By analogy with `InsulinSummaryCard.stories.tsx`, whose states are
Populated, No boluses, No data, No delivery and Loading, each at 390 and at a
desktop width named by its placement:

- **Populated** (phone) and **Populated Desktop**: the wearer at 30 days, a
  Low count, its change against the previous window, the three tallies, the
  observed days and the Pre-empted lows, each traced to its field.
- **No Lows** and **No Lows Desktop**: a window whose Low count is 0, the
  tallies at 0, no number invented in their place.
- **Not watched** and **Not watched Desktop**: a window with 0 observed days.
  The tallies read as counts of nothing recorded, never as Lows left untreated.
- **No previous** and **No previous Desktop**: a window whose previous window
  holds no data: the count with no change, as MetricFigure's "no previous data".
- **No data** and **No data Desktop**: the unsynced store, "No data" under the
  title and no number.
- **Loading** and **Loading Desktop**: the card's skeleton in its own rows at
  the populated height.
- **Stale** is a screen state, not a card story: the Overview's `StalePhone`
  and `StaleDesktop` draw each card's last answer under Unavailable and Retry.
  The amendment adds the card to that must-survive item for piece 3.

Each state comes from a store the generator serves, guarded by a `_require_*`
check. A state no store serves gets a store built through a `materialize`
keyword whose default leaves every existing store byte-identical.

## What the prechecks demand

`frontend/ui/prechecks.js`, run over every story by `npm run test:ui`:

- **(a)** No sentence or question in visible text. Labels only.
- **(b)** Every visible word and accessible name in
  `frontend/ui/__fixtures__/ui-allowlist.json`, which the generator writes
  from §1.5 and its label lists. "Lows", "Yes", "No", "Not sure", "of",
  "days", "vs" and "previous" are already admitted. "Pre-empted", "rescue" and
  "observed" are not: each needs Connor's approval and an admission.
- **(c)** Any button is its role's §4.1 height. The card has none.
- **(d)** At most one primary. The card has none.
- **(e)** Every visible number sits in a `[data-source]` naming its fixture
  field, or a formula over fields in its `data-format`, and equals it as
  printed. A change against the previous window traces as
  `<count> − <previous count>`, taken between the values as printed. The
  window length in "days observed of days in the window" is a number too: it
  must trace to a field piece 2 serves.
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
  sure" as the answers at a low. Reusing them adds no word; new labels add
  §1.5 rows.
- **The change's direction.** Whether fewer Lows is the good way, coloured as
  Below 70's is, or the change stays neutral.

## Open items for Connor

- **False low.** A False low marks the reading itself invalid. Piece 2 decides
  whether such a run is still a Low; the card prints no fourth tally for it.
- **Lows with no answer.** #692 listed "nothing logged". The read serves no
  such count, and the card derives none (a frontend difference of served
  counts is a second copy of the read's policy). Printing one needs piece 2 to
  serve it and a word that does not read as untreated.
- **The previous window's tallies and Pre-empted lows.** The read serves only
  the Low count for the previous window, so only that count carries a change.
- **The window's day count.** If piece 2 serves no field for the days in the
  window, the coverage line cannot pass rule (e) and the session asks.
