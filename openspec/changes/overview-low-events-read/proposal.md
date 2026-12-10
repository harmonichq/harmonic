# Serve the Overview's low events per window (#692, piece 2)

## Why

Time in range hides lows that are treated quickly. A wearer who eats carbs at
once spends few minutes below range, so the minutes say little about how often
Lows happen. Connor asked (#692) for an Overview card that counts Lows over the
selected window, compares the count with the window before it, and says how the
Lows were treated, without ever reading an unlogged Low as an untreated one.
The card's lock (piece 1) and its build (piece 3) need the counts served first,
because the Storybook prechecks trace every printed number to a served field and
the frontend derives none.

## What changes

- **One new fixed read, `/api/explore/low-events?days=N`.** Built as the insulin
  read is: one fixed result for all three windows (14, 30 and 90 days), keyed by
  the recorded-data revision, routed through `fixed()`, warmed by the roster
  beside the insulin cards and computed among the lightest kinds. Each window
  serves:
  - the count of **Lows** whose nadir falls in the window, and the count in the
    same-length window just before it;
  - the low-prompt answers anchored in the window, by kind: confirmed rescue,
    explicit no, not sure;
  - the count of Lows a manual **Carb log** entry covers with no answer: the
    Lows the prompt queue drops because the person already logged carbs there;
  - **Observed rescue coverage**: the window's days the **Carb log** was
    recording, read against the window's length;
  - the count of **Pre-empted lows** in the window.
- **One function turns readings into Lows.** `low_events.low_nadirs` is the
  read's only path from readings to Lows. The sibling piece that aligns the
  Days tab's low marks calls the same function.
- **Every count is the engine's own.** A Low is the glossary's Low (ADR 553),
  read through the scenario anchors. A `false-low` flag removes its Low, as it
  does from every analysis. The answer tallies and the coverage are
  `rescue_evidence.observe`'s, observation-aware. The carb-logged count is the
  prompt queue's own coverage rule, through one new public function on
  `pending_prompts`. The pre-empted count is `compute_preempted_lows`'s.
- **This changes what the analysis reads, in one place, for approval.** A Low
  is a run at or under 70, but the false-low span looks only for readings
  strictly under 70. So a Low flagged "Not real" whose nadir is exactly 70 is
  still counted by every read: the Queue, the analysis, outcomes, the profiles.
  This change moves the span to the same at-or-under-70 line. It moves nothing
  in any committed fixture or QA case (ADR 692 states the evidence). The
  operator approves this part separately; the alternative is to leave it and
  record it as an accepted failure.
- **Counts only.** No rate, no percentage, no denominator over rescues, no list
  of Lows, no "untreated" or "nothing logged" count.
- **The library fixtures carry the answer.** `scripts/gen_ui_fixtures.py` adds
  the read under `overview` for the wearer, a new `wearer-rescue-log` store
  whose every count is above zero, the first days and the unsynced store, with a
  store-state guard.
- **The committed QA showcase is untouched.**

## Not in this change

- The card, its lock, its stories and the Overview's revision (#692 pieces 1
  and 3); the app's client, the live adapter and the contract test, which land
  with the card, as the insulin read's did (ADR 692, the boundary).
- The roster docstring and AGENTS.md's roster paragraphs, which name what the
  app reads: piece 3, when the app reads it.
- The Days tab's per-day low marks: the sibling piece, through `low_nadirs`.
- A split of confirmed rescues into carbs eaten before and after the Low: the
  store cannot tell them apart (ADR 692).
- The prompt queue's reach (#693).
- Any other change to how the analysis, a Finding or a habit reads Lows, carbs
  or prompt answers. The **Carb log** stays an exclusion signal in the analysis.
- Aligning the harm layer's sub-70 run count with the Low. ADR 692 records
  where it differs.

## Risk contract

- **Must prevent:**
  - default secret exposure: the read serves counts and window bounds only, no
    credential, note text or carb grams;
  - irreversible loss of authoritative data: the read writes nothing, and the
    false-low change drops readings from a read, never from the store;
  - silent incorrect success: a served count that is not what the store holds.
    Examples: a Low counted twice across a window edge, a flagged false low
    still counted, a missed-meal answer tallied as a low answer, a Low counted
    both in an answer tally and as carb-logged, an answer or entry recorded
    after the window's end counted in it, a previous window with no readings
    served as zero Lows, or a stale cached answer after a carb or prompt write;
  - a rate or percentage over rescues: no served field divides by a count of
    rescues, answers or Lows;
  - an unlogged Low shown as untreated: no served field counts Lows with no
    record, and the coverage is served beside the tallies so an unwatched
    window reads as unknown.
- **Must recover:** nothing automatic; a wrong count is a bug fix. A write
  answers the labelled predecessor until the worker recomputes (ADR 566).
- **Accepted failure:**
  - A prompt answer recorded between midnight and the first reading of the new
    day is not tallied until that reading lands, because the window ends at the
    midnight after the newest CGM day and eligibility keys on that end.
  - Answers are tallied by their anchor, not matched to a current Low, so an
    answer whose Low a later backfill re-anchored past the prompt tolerance
    still counts.
  - The Days tab's day marks count sub-70 runs by the day navigator's rule, so
    over a window they can sum to a different number than the card's Low count.
    This holds only until the sibling change `days-count-lows-as-the-card`
    (#692, which waits on this piece) lands and the marks count Lows through
    `low_nadirs`.
- **Unsupported:** a store with no readings (a null window and every figure
  null); a previous window with no reading (its Low count null).
- **Evidence owed:**
  - a backend test that builds Lows from readings (never a hand-set count) and
    asserts each served figure as a literal per window, with every edge listed
    in task 3.1;
  - `low_nadirs`, bounded, equal to the unbounded result inside its bounds on a
    run crossing an edge;
  - a test that fails first for a flagged false low still counted (nadir
    exactly 70);
  - the carb-logged count through the queue's own rule, an answered Low
    counted once;
  - the roster's first seven labels;
  - the Overview-instant tests and the follow-up-read record extended to the
    new read (AGENTS.md's condition for `_RECORDED_DATA_RESULTS`);
  - the fixtures' store-state guard;
  - every drift check green with no byte change;
  - the builder's cold time on the wearer store beside the insulin read's.
