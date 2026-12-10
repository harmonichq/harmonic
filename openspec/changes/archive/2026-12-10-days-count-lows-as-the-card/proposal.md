# The Days tab counts Lows as the Overview's card does (#692)

## Why

The Overview's low events card (#692) counts **Lows**: runs of readings at or
under 70 mg/dL, ended by the first reading above 70 or by more than 30 minutes
with no reading, each counted once at its lowest reading, with false lows
removed (CONTEXT.md, **Low**; ADR 553). The Days tab marks each day's lows with
a ▽ and a number, and those marks follow a different rule. They count runs
strictly under 70, have no gap rule, split a run at midnight, and keep a
flagged false low. A wearer who adds up the marks over a fortnight therefore
cannot arrive at the card's count. Connor decided on 2026-12-09: "Yes, align
them."

## What changes

- **One Low, counted on the day of its lowest reading.** The day navigator's
  per-day `lows` becomes the number of Lows whose lowest reading falls on that
  pump-local calendar day. It reads the Lows through the low events read's own
  path in `ciq_autotune/low_events.py`, so the tree keeps one Low detector for
  both surfaces. The navigator's own run loop for lows goes.
- **The marks add up to the card.** For any window of whole calendar days, the
  day marks summed over its days equal the card's Low count for that window. A
  backend test asserts this through both public reads, on a store built from
  readings. The store covers a Low across midnight, a dip whose lowest reading
  is exactly 70, a sensor gap of more than 30 minutes inside a stretch under
  70, and a flagged false low.
- **A month reads as the whole history would.** The navigator still reads about
  a month and a half of readings, not the whole history. It calls the read's
  `low_nadirs` bounded to that span. The read defines that bounded form and
  tests that it finds the same Lows as a whole-history read. This change does
  not edit `low_events.py`.
- **Nothing else on the day changes.** Highs, time in range and the sparkline
  keep their current rules. The route, its cache key, its place in the warm
  roster and its response shape are unchanged.

## Not in this change

- The low events read itself (#692, piece 2), on which this change waits, and
  the card (#692, pieces 1 and 3).
- The harm layer's printed lows (`harm.find_printed_lows`), which attribute
  lows to settings and are safety-adjacent. ADR 692 records why they stay.
- Time below 70 on the Overview, which is minutes strictly under 70, not a
  count of events. ADR 692 records why it stays.
- Highs on the day marks (strictly over 180, no gap rule). The issue and the
  card concern lows.
- Any analyzer, Finding, Queue item, staging rule or advice. No analyzer reads
  the day navigator.

## Risk contract

- **Must prevent:**
  - default secret exposure: the navigator serves the same per-day counts,
    percentages and curve as today. It serves no answer text, carb grams or
    credential;
  - irreversible loss of authoritative data: the navigator writes nothing, and
    a false low removes readings from the count only, never from the store;
  - silent incorrect success: a served per-day count that is not the number of
    Lows whose lowest reading falls on that day. That includes a Low counted on
    two days, a flagged false low still counted, and two months serving one padded day with different counts.
    It also includes a stale count after a prompt answer is written;
  - the day marks and the card's count disagreeing for a calendar-day window;
  - any change to advice, staging or a Finding.
- **Must recover:** nothing automatic. A wrong count is a bug fix. A prompt
  answer, including a false-low flag, invalidates the cache, and the next read
  recomputes the navigator (ADR 692, cache).
- **Accepted failure:**
  - A day can show a Low and 100 % in range. A Low whose lowest reading is
    exactly 70 is a Low, and time in range counts 70 as in range.
  - A day's sparkline and time in range still include a flagged false low's
    readings. Only the count drops them, as the Day chart draws them greyed
    rather than removing them.
  - The day marks' highs keep the old run rule.
  - The harm layer's printed lows and the time below 70 still follow their own
    rules (ADR 692).
- **Unsupported:** a store with no readings. Every day serves `has_data: false`
  and 0 Lows, as today.
- **Evidence owed:**
  - the acceptance test in tasks 2.1, built from readings and asserting
    literals, never derived from either read's output;
  - the existing navigator, warm-order and follow-up-read tests green;
  - the navigator's cold time on the wearer fixture store and on the showcase,
    before and after;
  - `gen_ui_fixtures.py --check` green on the regenerated fixtures, with a diff
    confined to the navigator's `lows`;
  - the full pull-request gate once, on the pushed commit, with its whole-pytest
    time against the 1,477.15 s ceiling.
