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
  - **Observed rescue coverage**: the window's days the **Carb log** was
    recording, beside the window's days;
  - the count of **Pre-empted lows** in the window.
- **Every count is the engine's own.** A Low is the glossary's Low (ADR 553),
  read through the scenario anchors as the prompt queue reads it. A `false-low`
  flag removes its Low, as it does from every analysis. The answer tallies and the
  coverage are `rescue_evidence.observe`'s, observation-aware. The pre-empted
  count is `compute_preempted_lows`'s. No new detector, threshold or window rule.
- **Counts only.** No rate, no percentage, no denominator over rescues, no list
  of Lows. The read serves no "untreated" or "nothing logged" count.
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
- A split of confirmed rescues into carbs eaten before and after the Low: the
  store cannot tell them apart (ADR 692).
- The prompt queue's reach (#693).
- Any change to how the analysis, a Finding or a habit reads Lows, carbs or
  prompt answers. The **Carb log** stays an exclusion signal in the analysis.
- Aligning the other two sub-70 run counts in the tree (the day navigator's and
  the harm layer's) with the Low. ADR 692 records where they differ.

## Risk contract

- **Must prevent:**
  - default secret exposure: the read serves counts and window bounds only, no
    credential, note text or carb grams;
  - irreversible loss of authoritative data: the read writes nothing;
  - silent incorrect success: a served count that is not what the store holds
    (a Low counted twice across a window edge, a `false-low` Low still counted,
    a missed-meal answer tallied as a low answer, an answer recorded after the
    window's end tallied in it, a previous window with no readings served as
    zero Lows), or a stale cached answer after a carb or prompt write;
  - a rate or percentage over rescues: no served field divides by a count of
    rescues, answers or Lows;
  - an unlogged Low shown as untreated: no served field counts Lows without an
    answer, and the coverage is served beside the tallies so an unwatched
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
  - The Overview's day ribbon counts sub-70 runs by the day navigator's rule,
    so its per-day marks can sum to a different number than the Low count.
- **Unsupported:** a store with no readings (a null window and every figure
  null); a previous window with no reading (its Low count null).
- **Evidence owed:** a backend test building Lows from readings (never a
  hand-set count) and asserting each served figure as a literal per window,
  with every edge listed in tasks 3.1; the Overview-instant tests extended to
  the new read; the follow-up-read record extended to the new read (AGENTS.md's
  condition for `_RECORDED_DATA_RESULTS`); the fixtures' store-state guard; both
  generators' `--check` green; the builder's cold time on the wearer store
  beside the insulin read's.
