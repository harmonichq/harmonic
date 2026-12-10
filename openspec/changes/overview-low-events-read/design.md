# Design — the Overview's low events read (#692, piece 2)

## ADR 692 — The low events read is one fixed result, and stops at the fixtures

`ciq_autotune/low_events.py` exposes `build_low_event_windows(store, *,
windows=DATA_DAYS)`, returning `{"14": …, "30": …, "90": …}`.
`/api/explore/low-events` takes `days` in `TIME_OF_DAY_DAYS` (400 otherwise),
reads `fixed(("low-events",), "low-events-v1", build_low_event_windows)` and
projects its window, exactly as `/api/explore/insulin` does (api.py:991-1002).

- **Recorded data only.** The builder reads `store.cgm_readings()`,
  `store.prompt_responses()`, `store.carb_entries()` and `store.bolus_events()`,
  and no follow-up table. Carb-entry and prompt-answer writes advance the
  recorded-data revision: `upsert_carb_entry` (store.py:1406, 1415),
  `delete_carb_entry` (1452), `record_prompt_response` (1468),
  `record_carb_entry_with_response` (1500) and `clear_prompt_response` (1533) all
  call `_advance_revision(recorded_data=True)`, and the API invalidates after each
  through `carb_written` (api.py:1374-1379). So `"low-events"` joins
  `_RECORDED_DATA_RESULTS`, and the route joins the `recorded` tuple of
  `test_every_result_a_follow_up_write_keeps_reads_no_follow_up_state`
  (tests/test_guidance_api.py:662), which is the transitive proof AGENTS.md
  demands.
- **Lightest kinds.** `"low-events"` joins `_LIGHTEST` after `"insulin"`, and the
  warm roster after the insulin entry. Theory: the builder's cost is one
  false-low derivation and one run detection over the CGM history, which
  `explore_time_of_day` and `outcomes` already do per read. Task 2.3 measures it
  cold on the wearer store; if it is slower than the insulin read, it goes after
  `"outcomes"` in both lists instead.
- **The boundary.** The insulin read's change (#632) shipped the builder, the
  route, the cache wiring, the backend tests and the library fixtures; the app's
  client, the live adapter, the contract test, the roster docstring and
  AGENTS.md's roster paragraphs landed with the screen (#634). This change draws
  the same line: nothing under `frontend/ui/app/`, `frontend/ui/answers.ts`,
  `frontend/ui/fixtures.ts` or `frontend/data.js` changes. Piece 3 adds the
  read to the client and the live adapter and asserts the showcase's literals
  in `frontend/ui/app/live.contract.test.mjs`.

## ADR 692 — Low events count calendar days, as the insulin read

The windows end at the start of the day after the newest CGM day and span the
last N pump-local calendar days, the rule of the glucose profile, Meal size and
the insulin read (insulin_summary.py:60-64). The previous window is the N
calendar days just before the window opens, `[open − N days, open)`.

Evidence for calendar days over the outcomes rule (which ends at the latest
basal, CGM or bolus instant, outcomes.py:404-407, and already serves a
`previous`, outcomes.py:435-446):

- **One result for three windows.** The settled cache shape is one fixed result
  for all three windows. The calendar windows share one end, so one pass over
  the history serves them, as `build_insulin_windows` does. Outcomes is keyed per
  window (api.py:895-898).
- **A count of events adds up over days.** The Days tab and the Overview's day
  ribbon list Lows per calendar day. A window of whole days lets a reader hold
  the card's count against the days it covers; a rolling window cuts a day in
  two at each end.
- **Same-day answers count at once.** `observe` tallies an answer only when it
  was recorded by the window's end (rescue_evidence.py:96-105, 236). Under the
  outcomes rule the end is the latest data instant, so an answer given after the
  last reading landed is dropped until the next fetch moves the end past it.
  Under the calendar rule the end is the coming midnight, so an answer given the
  same day counts on the next read. The remaining gap (an answer between
  midnight and the new day's first reading) is the accepted failure in the
  proposal.

Under this rule the card's "previous" is the N whole days before the window,
not the outcomes card's previous period. The two can differ by the part of a
day between the latest data instant and midnight. The Low count and the time
below range are therefore read over windows that differ by at most that part
of a day.

## ADR 692 — The low events shape

```
window:   { start, end, data_days, reading_days } | null
lows                                    # Lows whose nadir falls in [start, end)
previous: { start, end, data_days, reading_days, lows }   # lows null when reading_days is 0
answers:  { confirmed_rescue, explicit_no, not_sure }     # low-prompt answers in the window
preempted_lows                          # Pre-empted lows in the window
rescue_coverage: { observed_days, window_days }
```

- `data_days` is the window's length, as the profile, Meal size and the insulin
  read serve it. `reading_days` is the pump-local days inside the window holding
  any CGM reading. It lets the card say a window was only partly recorded
  without dividing anything.
- A store with no readings serves `window: null` and every other figure null,
  `previous` included.
- A previous window with no reading serves `lows: null`, never 0. A zero over
  days that held no reading would read as a fortnight without a Low. The
  wearer's 90-day previous window is this case: the wearer holds 84 days.
- Every figure is an integer count. Nothing is a share, a rate or a percentage.

## ADR 692 — A Low is the scenario anchor, with false lows removed

A Low is an `AnchorKind.LOW` anchor of `collect_anchors(...)`
(anchors.py:202-251): a run of readings at or under `gate_low_mgdl` (70), ended
by a reading above 70 or by more than `anchor_run_gap_min` (30 minutes) with no
reading, anchored at its nadir (anchors.py:133-170). The prompt queue reads the same anchors
(pending_prompts.py:239). The read:

1. reads `store.cgm_readings()` once over the whole history, the store's one
   CGM read, which collapses a doubled slot and withholds a disagreeing one
   (ADR 519);
2. drops the readings of every `false-low` excursion,
   `drop_readings(cgm, false_low_spans(cgm, store.prompt_responses()))`
   (false_low.py:149, 222), not filtered by observation time;
3. collects the anchors once over that series and keeps the LOW ones;
4. counts each Low in the window holding its nadir.

Step 2 matches the scenario engine, which drops false-low readings before it
anchors, so "the flagged low never mints a LOWS anchor"
(analyzers/scenario/engine.py:549-553). Outcomes (outcomes.py:416), the
outcomes trend (outcomes_trend.py:866) and the analysis (analyze.py:182) drop
them the same way. A `no` answer refutes an over-treated-low attribution, not
the Low, so it leaves the count alone. Step 3 runs over the whole series rather
than per window, so a run crossing a window edge is one Low, counted where its
nadir falls.

## ADR 692 — Rescue answers, coverage and pre-empted lows are the engine's

- **Answers.** `observe(carbs, low_answers, start=open, end=end,
  observed_from=first_observation(carbs, all_answers))`, where `low_answers` are
  the `prompt_responses` rows with `detector == "low"`. `observe` alone tallies
  every detector (rescue_evidence.py:236-247). The outcomes trend passes every
  row (outcomes_trend.py:978), which would count a missed-meal answer as a low
  answer here. `observed_from` is resolved from every row, as `observe` would
  resolve it alone, so filtering the tally does not move the coverage. A
  `false-low` answer maps to no state (rescue_evidence.py:56-60) and is never
  tallied.
- **Coverage.** `observed_days` and `window_days` of that same observation:
  whole days of the window since the **Carb log** first recorded anything,
  floored (rescue_evidence.py:134-145). A window the log never watched serves 0
  observed days: unknown, never rescue-free.
- **Pre-empted lows.** `compute_preempted_lows(window_carbs, boluses, cgm).total`
  (preempted.py:194-227), where `window_carbs` are the entries recorded by the
  window's end with event time in the window (`eligible_carb_entries`, as
  engine.py:560 and outcomes_trend.py:928 slice them), `boluses` are read from
  the window's open less the Accounting DIA, and `cgm` is the false-low-dropped
  series. The gate admits only a `manual` entry with no reading at or under 75
  within 30 minutes (preempted.py:70-89). A Pre-empted low is not a Low: it is
  served beside the Low count, never inside it.

**What the read does not serve, and why.**

- No "untreated" or "nothing logged" count. Lows minus answers is not
  "nothing logged". A Low a manual Rescue carb covers within 20 minutes
  (pending_prompts.py:81, ADR 0011) leaves the queue with no answer, yet it was
  logged. And a Low with no record is unknown (CONTEXT.md, **Observed rescue
  coverage**).
- No split of confirmed rescues into carbs eaten before and after the Low. A
  `carbs` answer's entry is pinned to the prompt's anchor, the nadir
  (api.py:1494), so the store holds no time of eating for it.
- No count of Lows a manual carb covers. Theory: the card could use it for
  "carbs logged after going low", but it was not among the settled counts. It
  is left for the card's lock to ask for.

The read advises nothing and feeds nothing back. No analyzer, Finding, habit or
Queue item reads it, and the **Carb log** stays an exclusion signal in the
analysis (openspec/specs/parameter-analysis/spec.md).

## ADR 692 — The previous window carries only its Low count

The previous window serves its bounds, `data_days`, `reading_days` and `lows`,
and no answers, coverage or pre-empted count. The Low count is the CGM's own
shape and means the same in any window. The other three depend on what the
**Carb log** recorded. The log began part-way through the history, so a
previous window usually holds less of it. A rise from the previous window in
confirmed rescues, or in pre-empted lows, would read as more rescuing when it
is more logging. The issue compares only the count with the window before.

## ADR 692 — Where the Low differs from the other sub-70 counts

Three definitions of a sub-70 run are in the tree. This change aligns none of
them. It records the difference so a reviewer can tell an expected mismatch
from a bug.

| Count | Line | What ends a run | False lows | Window |
|---|---|---|---|---|
| Low (this read, Queue, prompts) | ≤ 70 | a reading above 70, or more than 30 min with no reading | dropped | calendar days, by nadir |
| Day navigator `lows` (Overview day ribbon, Days) | < 70 | a reading at or above 70; a gap with no reading never ends it | kept | per calendar day, so a run over midnight counts on both days |
| Harm layer printed lows | < 70 | sub-70 readings more than 30 min apart; a brief climb above 70 between them does not end it | dropped before it reads (analyze.py:176-182) | analysis window |

Low: anchors.py:133-170; day navigator: day_navigator.py:29, 50-73; harm layer:
harm.py:121-135, 190.

Visible consequences on the Overview:

- The day ribbon's ▽ marks (DayRibbon.tsx:94, from `day_navigator.lows`) can
  sum, over the window's days, above or below the Low count. A dip whose nadir
  is exactly 70 is one Low here and no mark on the ribbon. A Low with a sensor
  gap longer than 30 minutes inside it is two Lows here and one mark. A Low over
  midnight is one Low here and a mark on each day. A flagged false low is no
  Low here and still a mark.
- The time-in-ranges bar's "below 70" is outcomes' strict `< 70`
  (outcomes.py:68) over the rolling window. A Low whose nadir is exactly 70
  adds no minutes below 70.

## ADR 692 — The fixtures gain a rescue-log store, the showcase nothing

A probe run against scratch copies, with the rule above, found the following.
This is evidence, not the implementation:

- **The wearer as it stands** (`_wearer(..., trial=True)`, one `no` answer):
  Lows 13 / 25 / 101 at 14 / 30 / 90 days, previous 9 / 42 / none. Every tally
  and every observed day is 0. The cause is that `pinned_clock` stamps every
  write at `CLOCK`, an hour after the wearer's last day ends
  (gen_ui_fixtures.py:193). Every hand-logged entry and answer is therefore
  observed after every window's end. Only two Lows of the last week reach the
  prompt queue: the rest are covered by the hand-logged entries
  (`UNLOGGED_LOWS = 2`, gen_ui_fixtures.py:205). Two prompts cannot carry
  three answer kinds.
- **The committed showcase**: 5 Lows at every window, previous 0 at 14 days
  (it holds readings there), no carb entry and no prompt answer, so 0 observed
  days.

So the wearer as it stands cannot carry every count above zero. Changing its
writes would move the Queue, the prompts and the Day fixtures, which read the
same store. The generator therefore adds one store:

- **`wearer-rescue-log`**: the wearer's history (`trial=True`, so its Lows are
  the wearer's), in which the person logs the fortnight's treated lows as they
  happen, `created_at` each entry's own time, up to the last week. The last
  week's Lows stay in the prompt queue. Under `clock_at` set to the wearer's
  last reading, inside the window, the person answers the three oldest low
  prompts Yes (`carbs`, unknown grams, as the Prompt's Yes does), No and Not
  sure, and logs one manual Rescue carb, `created_at` its own time, at the first
  half-hour from 16:00 three days before the last day whose readings within 30
  minutes all sit above 75 mg/dL. The generator reads the low events of this
  store, and nothing else of it.
- `wearer`, `wearer-first-days` and `wearer-unsynced` also carry the read, as
  served: the wearer's Lows with no recorded observation, the first days with
  an empty previous window, the unsynced store with no window.
- **`_require_low_events`** fails unless, at 14 days: `wearer-rescue-log`
  serves its Lows, its previous Lows, each answer kind and its pre-empted lows
  above zero, with `0 < observed_days < window_days`; `wearer-first-days`
  serves 0 observed days and previous Lows null; and `wearer-unsynced` serves a
  null window. At 90 days, `wearer` must serve previous Lows null.

`scripts/ui_patient.py` does not change. Every count is reached by the
person's writes through the public API. A change to the simulator moves every
store's glucose and so every fixture. Every existing `_require_*` guard must stay
green without change. The regenerated `ui-fixtures.json` must differ from the
committed file only by the added `low_events` blocks.

The committed QA showcase and `scripts/qa_e2e_cases.py` do not change. No
analyzer state or Finding changes, so AGENTS.md's "Maintaining QA coverage
eras" steps are not triggered, and the five budgets are untouched apart from
the full-pytest time the new tests add, which the gate run records.
