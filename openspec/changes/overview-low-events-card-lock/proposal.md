# Lock the Overview's low events card (#692, piece 1)

## Why

Connor asked (#692) for a card on the Overview that counts lows for the selected
window, compares the count with the window before it, and shows how the lows
were answered. Time in range hides lows treated quickly: a wearer who eats
carbs at once spends few minutes below 70, so the minutes say little about how
often lows happen. A count of Lows says it.

The Overview is a locked screen (`docs/design/recommendations-redesign.md`,
"Overview screen locked 2026-10-13"), and a new card on it reopens the lock
(ui-craft: a new component or state amends the structure first). So, as #633
did for the Insulin summary and the Bolus review, this change plans a
`/ui-craft lock` session: write the structure, build the card in the component
library on generated fixtures as the mock, amend the lock, and merge only
after Connor says "locked". Piece 2 of #692 (`overview-low-events-read`) serves
the card's figures as `/api/explore/low-events?days=N`, and this piece waits on
it merging; piece 3 puts the locked card on the Overview. A sibling piece
(`days-count-lows-as-the-card`) aligns the Day tab's per-day low marks to the
same Low.

## What changes

- **The structure, in the lock doc.** A dated §2.5 amendment for the low
  events card: what it counts, the answer tallies, the carb-logged Lows,
  Observed rescue coverage, Pre-empted lows, its states, its placement on today's Overview, the words it
  admits ahead of their §1.5 rows, and the must-survive items piece 3 adds.
  §4.2 gains entry 31 for the card, naming every served field it prints. The
  header gains the card's locked line after "locked". §1.1, §1.3 and §1.5
  change with the screen in piece 3. The amendment quotes only words Connor
  wrote or the coordinating session relays as his.
- **One library component with its stories,** under `frontend/ui/components/`,
  read through one new selector in `frontend/ui/overview-model.ts` from piece
  2's served answer, every printed number a `Sourced` value. States: populated;
  a window the Carb log never watched; a partly recorded previous window; no
  previous Low count; a window with no Lows; no data; not yet read. Phone at 390
  and desktop at the width its placement sets.
- **Generated fixtures, narrowed to what piece 2 leaves unserved.** Piece 2
  serves the read for `wearer`, `wearer-rescue-log`, `wearer-first-days` and
  `wearer-unsynced` and defines `_require_low_events`. This piece serves the
  read for an existing store wherever one holds a missing state (a partly
  recorded previous window; zero Lows), builds a store only where none does, and
  extends `_require_low_events` for each, never redefining it. The card's words
  reach the allowlist through the generator.
- **No shipped screen moves.** Not the Overview (piece 3), not the Settings
  Glossary page, and nothing in the engine (piece 2).

## Not in this change

- The served read, its Low, answer and Pre-empted low rules, and its tests
  (piece 2).
- The Overview screen, its stories, the live adapter, the app's client, the
  warm roster and the contract test (piece 3).
- An Overview restructure. Connor finds the page too long and the Insulin
  summary and Bolus review weak at a glance; that is separate later work.
- A split of carbs eaten before a low from carbs eaten after it. The store
  cannot tell them apart for a prompt answer.
- Advice, a setting move or a Finding from the count.

## Risk contract

- **Must prevent:**
  - secret exposure: no credential, token or `.env` value in a fixture, story,
    render or pull request;
  - irreversible loss of authoritative data: the session reads only scratch
    stores the generator builds and the permitted offline QA serve; it never
    opens `tconnect-data/`;
  - silent incorrect success: a story whose play passes while a printed number
    does not equal its served field, or a render attached as evidence that is
    not the story the play ran;
  - real health data on a published canvas: no value from a real store on a
    canvas, artifact, render or committed file, and no live pull;
  - a rate or percentage over rescues on the locked card: no rescue rate, no
    coverage percentage, no share of Lows answered, and no number divided by a
    rescue or answer count;
  - an unlogged low worded as untreated: no word on the card, the amendment or
    §1.5 that reads a Low with no answer, or a day the Carb log did not watch,
    as a low nobody treated; no "nothing logged" remainder; and no Low covered
    by a hand-logged Carb log entry left out of the counts;
  - a comparison drawn as like for like when the previous window is partly
    recorded, or a previous Low count printed as 0 when it is null;
  - a printed number that does not trace to a served field (precheck rule (e));
    a printed word outside the allowlist (rule (b)); a sentence or explanatory
    subtitle (§2.3 ban 1, rule (a));
  - a Pre-empted low drawn as a part of the Low count;
  - a control, advice, setting move or Finding on the card;
  - the amendment recording a decision Connor did not make, or a quotation he
    did not give;
  - a change to any shipped screen, the engine, or any item on the current
    must-survive list.
- **Must recover:** nothing automatic. A wrong card is a revision before
  "locked"; a wrong word is an amendment line, never a quiet edit.
- **Accepted failure:** a placement or word the session proposes may be
  changed at the replay; each change is a revision round on this pull request,
  at most three (ui-craft).
- **Unsupported:** a window switch on the card (the Overview's switch drives
  it, in piece 3); a tap or hover detail per Low; a per-low list; any number
  piece 2 does not serve.
- **Evidence owed:** story plays for every state at both frames, through the
  prechecks; the ui-craft cold critique over the renders, its findings fixed;
  the rendered stories attached to the pull request for the replay; the
  amendment text; the generator's `--check` and its guard for each store; the
  full pull-request gate once on the pushed commit.
