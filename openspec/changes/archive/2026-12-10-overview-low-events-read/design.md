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
  warm roster after the insulin entry, with the label `"low-events"`. Theory: the
  builder's cost is one false-low derivation and one run detection over the CGM
  history, which `explore_time_of_day` and `outcomes` already do per read.
  Task 2.3 measures it cold on the wearer store. If it is slower than the insulin
  read, it goes after the outcomes entries in both lists instead.
  `test_the_warm_pass_starts_with_the_overviews_lighter_reads`
  (tests/test_api.py:1057-1062) pins the roster's first six labels. It then pins
  the first seven, in one of two orders:
  - placed after the insulin read: `explore-time-of-day`, `meal-size`,
    `insulin`, `low-events`, `outcomes-14`, `outcomes-30`, `outcomes-90`;
  - placed after the outcomes entries: `explore-time-of-day`, `meal-size`,
    `insulin`, `outcomes-14`, `outcomes-30`, `outcomes-90`, `low-events`.
- **The boundary.** The insulin read's change (#632) shipped the builder, the
  route, the cache wiring, the backend tests and the library fixtures. The app's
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
- **A count of events adds up over days.** The Days tab's day marks list Lows
  per calendar day. A window of whole days lets a reader hold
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
day between the latest data instant and midnight.

## ADR 692 — The low events shape

```
window:   { start, end, data_days } | null
lows                                    # Lows whose nadir falls in [start, end)
previous: { start, end, data_days, reading_days, lows }   # lows null when reading_days is 0
answers:  { confirmed_rescue, explicit_no, not_sure }     # low-prompt answers in the window
carb_logged_lows                        # Lows a manual Carb log entry covers, with no answer
preempted_lows                          # Pre-empted lows in the window
observed_days                           # Observed rescue coverage, of window.data_days
```

- `window.data_days` is the window's length, as the profile, Meal size and the
  insulin read serve it. It is served once. The card traces "days observed of
  days in the window" to `observed_days` and `window.data_days`.
  `observe(...).window_days` is the same number, so it is not served.
- `previous.reading_days` is the pump-local days inside the previous window
  holding any CGM reading. Its consumer is the card's lock (piece 1), which adds
  a state for a previous window that is only partly recorded, so the card does
  not compare a full window with a part of one. The current window serves no
  `reading_days`: no surface named for it consumes one.
- A store with no readings serves `window: null` and every other figure null,
  `previous` included.
- A previous window with no reading serves `lows: null`, never 0. A zero over
  days that held no reading would read as a fortnight without a Low. The
  wearer's 90-day previous window is this case: the wearer holds 84 days.
- Every figure is an integer count or a window bound. Nothing is a share, a
  rate or a percentage.

## ADR 692 — One function turns readings into Lows, for the read and the Days tab

`ciq_autotune/low_events.py` exposes:

```python
def low_nadirs(store: Store, start: datetime | None = None,
               end: datetime | None = None) -> list[datetime]:
    """The nadir of every Low whose nadir falls in [start, end), false lows
    removed, each exactly as a read of the whole history anchors it."""
```

`build_low_event_windows` derives every Low count, the window's and the previous
window's, and the nadirs the carb-log coverage checks, from one unbounded call,
`low_nadirs(store)`. Nothing else in the module turns readings into Lows. The
builder also drops false lows from its own read of the CGM, once, for the
Pre-empted lows' printed-low check; that series is never anchored. A test that
patches `low_nadirs` proves the card's count moves with it.

A second caller is real, so this is no speculative seam. The sibling piece that
aligns the Days tab's per-day low marks
(`openspec/changes/days-count-lows-as-the-card/`, its ADR "The navigator reads
the Lows through one named seam in `low_events.py`") calls `low_nadirs` bounded
to a month. The signature and the semantics below are the ones that draft
expects.

**A Low** is an `AnchorKind.LOW` anchor of `collect_anchors(...)`
(anchors.py:202-251): a run of readings at or under `gate_low_mgdl` (70), ended
by a reading above 70 or by more than `anchor_run_gap_min` (30 minutes) with no
reading, anchored at its nadir (anchors.py:133-170). The prompt queue anchors
the same way (pending_prompts.py:239).

**Unbounded** (`start` and `end` None):

1. read `store.cgm_readings()` once, the store's one CGM read, which collapses a
   doubled slot and withholds a disagreeing one (ADR 519);
2. drop the readings of every `false-low` excursion,
   `drop_readings(cgm, false_low_spans(cgm, store.prompt_responses()))`
   (false_low.py:149, 222). This is not filtered by observation time;
3. `collect_anchors((), dropped)`, keeping `AnchorKind.LOW`. Boluses and basal
   make no LOW anchor (anchors.py:242-244), so the empty bolus sequence changes
   no Low;
4. return the nadirs, sorted.

**Bounded.** Each bound applies on its own side; None leaves that side open.

1. Read `store.cgm_readings(start − 1 day, end + 1 day)`.
2. While the series' first reading is at or under 70 and the store holds an
   earlier reading, move the read's start back one more day. While its last
   reading is at or under 70 and the store holds a later reading, move the
   read's end forward one more day.
3. Drop false lows over that series with every prompt response, collect LOW
   anchors, and keep the nadirs in `[start, end)`.

Why the bounded read is exact, as theory until task 3.1's test proves it on a
run crossing the read's edge:

- After step 2, every run at or under 70 that touches `[start, end)`, and both
  readings that bound it, lie inside the read.
- A false-low span reaches at most 120 minutes before its run
  (`_BACK_SCAN_CAP_MIN`, false_low.py:57) and at most 180 minutes after its
  nadir (`segment_rebound_horizon_min`, scenario_config.py:91). Both fit inside
  the one-day margin.

Step 2 is a guard at a trust boundary: the CGM feed is external input, and a
sensor can read at or under 70 for more than a day without a 30-minute gap. The
read calls `low_nadirs` unbounded; the bound is the Days tab's need. Because it
is defined here, its test is here (task 3.1).

Step 2 of the unbounded read matches the scenario engine, which drops false-low
readings before it anchors (analyzers/scenario/engine.py:549-553), and so do
outcomes (outcomes.py:416), the outcomes trend (outcomes_trend.py:866) and the
analysis (analyze.py:182). A `no` answer refutes an over-treated-low
attribution, not the Low, so it leaves the count alone. The anchors are
collected over the whole series, not per window, so a run crossing a window
edge is one Low, counted where its nadir falls.

## ADR 692 — A false low flagged at exactly 70 is dropped (proposed for the operator's approval)

**The defect.** A Low is a run at or under 70 (anchors.py:157). The false-low
span looks only for readings strictly under 70: `excursion_span` collects
`r.bg < low_bg` (false_low.py:99), so a flagged Low whose nadir is exactly 70
resolves to no span, and nothing is dropped. The person answered "Not real" on a
Low the prompt queue asked about, and every read still counts it. ADR 553 makes
70 the one low line, so the span must use it too.

**The change.** `excursion_span` collects `r.bg <= low_bg`, the same at-or-under
line as the anchors. Nothing else in `false_low.py` changes. The test that fails
first goes through `false_low_spans` and `drop_readings`, the module's public
interface: a flagged Low whose nadir is exactly 70 gets one span and its
readings are dropped. Today that call returns no span. A second test goes
through `/api/explore/low-events`, which no longer counts that Low.

**This touches what the analysis reads.** Every consumer reads the span
through `false_low_span_records` → `excursion_span` (by an unfiltered grep of
the tree; no frontend module computes a span). Only a store holding a
`false-low` answer whose flagged run contains a reading of exactly 70 moves.
Three effects:

- **A flagged run with its nadir at exactly 70** goes from no span to its whole
  excursion, drop onset to rejoin. Probe: a run 72, 70, 70, 72 flagged at its
  nadir resolved before to None and after to 03:30-04:00.
- **A flagged run under 70 with a reading of exactly 70 at its start** grows
  through that reading, so the drop-onset walk starts one reading earlier and
  the span can open earlier. A 70 at its end does not move the end, which comes
  from the nadir's rebound.
- **A reading of exactly 70 between two parts under 70 of one flagged Low** now
  joins them. Before, the run grew only through readings under 70, so a flag at
  62 on 65, 68, 70, 66, 62 found the run 66, 62, and the drop-onset walk stopped
  at the 70: the span dropped 70 to the rebound, and 65 and 68 stayed. The harm
  layer groups readings under 70 by time gap alone (harm.py:121-135), so it
  still read 65 and 68 as a printed low. After, the run is 65 to 62 and the
  whole excursion drops, so that printed low goes. **This can remove a printed
  low the harm layer attributed to a setting** (its basal, I:C or ISF arm,
  harm.py `HarmArm`), for a run the wearer flagged as not real. That is the flag's
  intent: the wearer said the whole excursion was not real.
  `tests/test_false_low.py` pins it through `false_low_spans`, `drop_readings`
  and `find_printed_lows`.

What moves for each consumer, in such a store:

| Consumer | Reads | What moves |
|---|---|---|
| Scenario engine (analyzers/scenario/engine.py:549-553) | Patterns, the Queue's findings, habits | the Low leaves the LOW population; its rebound no longer reads as a High |
| Day findings (analyzers/scenario/model_view.py:338-339) | Day chart marks | the Low's finding goes |
| Timeline (timeline.py:234) | Day chart | the excursion is greyed, its readings kept |
| Analysis (analyze.py:182) | basal, carb ratio, harm layer | the excursion's readings leave clean windows; a printed low left by the part of a flagged run before a 70 goes with the run |
| Outcomes (outcomes.py:416), outcomes trend (outcomes_trend.py:866) | metrics, clean rates | the readings leave TIR, mean and the tallies |
| Time of day (explore_time_of_day.py:65), Meal size (meal_size.py:82), exposures (explore_exposures.py:139-140) | Overview profiles, Meal size, exposures | the readings leave those series |
| Case files (finding_case_file.py:501-502, 520-521) | the Queue's case files | the readings leave the judged CGM |
| Follow-up comparison (follow_up_comparison.py:330) | Trial and Focus outcomes | the readings leave both arms |
| QA helper (scripts/qa_e2e_cases.py:2989) | case expectations | spans computed the same way |
| Low events (this read) | the card | the Low leaves the count |

The prompt queue is not a consumer: it builds its candidates from the raw window
readings (pending_prompts.py:455-459), so a flagged Low stays a candidate and
shows its `false-low` answer.

**Committed bytes.** Verified:

- the committed showcase holds no prompt answer, so no `false-low` answer;
- `frontend/ui/__fixtures__/ui-fixtures.json` contains no `false-low`, and
  `scripts/gen_ui_fixtures.py` writes none;
- no other generator under `scripts/` writes one;
- one QA case writes one: `behavioral-false-low-suppressed`
  (qa_e2e_cases.py:2716-2717, materialized at 677-703). Its run holds a 70 at
  minute 195, after the 47 nadir.

A probe resolved that case's span before and after: 02:30-06:00 both times, so
the same readings drop and no advisory output moves. Run in memory with the line
patched to `<=` and no file changed, these all passed:

- all 295 tests in the nine false-low test modules (`test_false_low`,
  `test_explore_time_of_day`, `test_finding_case_file`, `test_outcomes_trend`,
  `test_pattern_replay`, `test_rescue_evidence`, `test_scenario_engine`,
  `test_scenario_timeline_hoist`, `test_timeline`);
- `test_case_behavioral_false_low_suppressed`.

No committed fixture, QA expectation or generated artifact changes bytes. The
implementation reruns every drift check to prove it:

- `gen_qa_e2e_db.py --check`
- `gen_ui_fixtures.py --check`
- `gen_chart_builder_fixtures.py --check`
- `gen_findings_projection_fixtures.py --check`
- `gen_missed_meal_comparison_fixtures.py --check`

**Alternative, if the operator declines.** Leave `false_low.py` alone, and
record a flagged Low with its nadir at exactly 70 as an accepted failure: still
counted by this read and by every analysis. The spec then narrows "a `false-low`
answer removes its Low" to "a flagged run that reaches under 70".

## ADR 692 — Answers, carb-logged Lows, coverage and pre-empted lows are the engine's

- **Answers.** `observe(carbs, low_answers, start=open, end=end,
  observed_from=first_observation(carbs, all_answers))`, where `low_answers` are
  the `prompt_responses` rows with `detector == "low"`. `observe` alone tallies
  every detector (rescue_evidence.py:236-247). The outcomes trend passes every
  row (outcomes_trend.py:978), which would count a missed-meal answer as a low
  answer here. `observed_from` is resolved from every row, as `observe` would
  resolve it alone, so filtering the tally does not move the coverage. A
  `false-low` answer maps to no state (rescue_evidence.py:56-60) and is never
  tallied.
- **Carb-logged Lows.** These are the Lows in the window that the prompt queue
  would drop silently. A manual **Carb log** entry within `CARB_COVERAGE_WINDOW`
  (20 minutes, pending_prompts.py:81) of the nadir covers the prompt, with no
  stored answer (ADR 0011). CONTEXT.md calls the manual stream "in practice a
  low-treatment log", so without this count those Lows sit under no tally.
  - **The interface.** The rule is reused, not restated. `pending_prompts.py`
    gains one public function:
    `carb_logged(anchors: Sequence[datetime], *, responses: Sequence[dict],
    carb_entries: Sequence[CarbEntry]) -> list[datetime]`.
    It returns the anchors that no stored low-prompt answer matches within
    `ANCHOR_TOLERANCE` and that a manual entry covers. It is built from the
    module's own `_answered_index`, `_matching_answer`, `_manual_carb_times` and
    `_is_covered` (pending_prompts.py:262-320). `_matching_answer` and
    `_is_covered` take the detector and anchor instant in place of a `Prompt`;
    `pending_prompts()` passes its candidate's. No second copy of either rule
    exists.
  - **Eligibility.** The read passes the answers `eligible_prompt_responses(…,
    end)` keeps and the entries `eligible_carb_entries(…, end)` keeps, the same
    observation-aware cut as the other tallies.
  - **Precedence.** A stored answer wins: a Low with both a matching answer and
    a covering entry is counted once, in its answer's tally, and not here. This
    is the queue's own order: "coverage is a fallback checked only after the
    answered-match" (pending_prompts.py, `pending_prompts` docstring). The
    answer is what the person said about that Low; the entry only says there
    were carbs near it.
  - **Disjoint from Pre-empted lows.** A covering entry sits within 20 minutes
    of a nadir at or under 70. The pre-empted gate excludes any entry with a
    reading at or under 75 within 30 minutes (preempted.py:70-89). So no entry
    is in both.
- **Coverage.** `observed_days` of that same observation: whole days of the
  window since the **Carb log** first recorded anything, floored
  (rescue_evidence.py:134-145). A window the log never watched serves 0: unknown,
  never rescue-free.
- **Pre-empted lows.** `compute_preempted_lows(window_carbs, boluses, cgm).total`
  (preempted.py:194-227). `window_carbs` are the entries recorded by the window's
  end with event time in the window (`eligible_carb_entries`, as engine.py:560
  and outcomes_trend.py:928 slice them). `boluses` are read from the window's
  open less the Accounting DIA. `cgm` is the false-low-dropped series. A
  Pre-empted low is not a Low: it is served beside the Low count, never inside
  it.

**What the read does not serve, and why.**

- No "untreated" or "nothing logged" remainder. A Low with no record is unknown
  (CONTEXT.md, **Observed rescue coverage**), and the answer tallies count
  answers by anchor, not matched Lows, so a subtraction would not even be the
  number of Lows without a record.
- No split of confirmed rescues into carbs eaten before and after the Low. A
  `carbs` answer's entry is pinned to the prompt's anchor, the nadir
  (api.py:1494), so the store holds no time of eating for it.

The read advises nothing and feeds nothing back. No analyzer, Finding, habit or
Queue item reads it, and the **Carb log** stays an exclusion signal in the
analysis (openspec/specs/parameter-analysis/spec.md). The one change to what
the analysis reads is the false-low line above, proposed separately.

## ADR 692 — The previous window carries only its Low count

The previous window serves its bounds, `data_days`, `reading_days` and `lows`,
and no answers, carb-logged Lows, coverage or pre-empted count. The Low count is
the CGM's own shape and means the same in any window. The others depend on what
the **Carb log** recorded. The log began part-way through the history, so a
previous window usually holds less of it. A rise from the previous window in
confirmed or carb-logged Lows would then read as more rescuing when it is more
logging. The issue compares only the count with the window before.

## ADR 692 — Where the Low differs from the other sub-70 counts

Three definitions of a sub-70 run are in the tree. This change aligns none of
them (the Days tab's is the sibling piece's). It records the difference so a
reviewer can tell an expected mismatch from a bug.

| Count | Line | What ends a run | False lows | Window |
|---|---|---|---|---|
| Low (this read, the scenario engine, the prompt queue) | ≤ 70 | a reading above 70, or more than 30 min with no reading | dropped by this read and the engine; the prompt queue keeps the candidate (pending_prompts.py:455-459) and shows its `false-low` answer | calendar days, by nadir |
| Day navigator `lows` (the Days tab's day marks) | < 70 | a reading at or above 70; a gap with no reading never ends it | kept | per calendar day, so a run over midnight counts on both days |
| Harm layer printed lows | < 70 | sub-70 readings more than 30 min apart; a brief climb above 70 between them does not end it | dropped before it reads (analyze.py:176-182) | analysis window |

Low: anchors.py:133-170; day navigator: day_navigator.py:29, 50-73; harm layer:
harm.py:121-135, 190.

Visible consequences:

- The Days tab's ▽ day marks (DayRibbon.tsx:94, from `day_navigator.lows`; the
  Overview draws no days, live.test.js:828) can sum, over the window's days,
  above or below the card's Low count. This holds only until the sibling change
  `days-count-lows-as-the-card` (#692, which waits on this piece) lands and the
  marks count Lows through `low_nadirs`. Until then: a dip whose nadir is
  exactly 70 is one Low here and no mark. A Low with a sensor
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
  the wearer's).
  - The person logs the fortnight's treated lows as they happen, `created_at`
    each entry's own time, up to the last week. Those entries cover the
    second week's Lows, which makes the carb-logged count. The last week's Lows
    stay in the prompt queue.
  - Under `clock_at` set to the wearer's last reading, inside the window, the
    person answers the three oldest low prompts Yes (`carbs`, unknown grams, as
    the Prompt's Yes does), No and Not sure.
  - The person logs one manual Rescue carb, `created_at` its own time, at the
    first half-hour from 16:00 three days before the last day whose readings
    within 30 minutes all sit above 75 mg/dL.

  The generator reads the low events of this store, and nothing else of it.
- `wearer`, `wearer-first-days` and `wearer-unsynced` also carry the read, as
  served: the wearer's Lows with no recorded observation, the first days with
  an empty previous window, the unsynced store with no window.
- **`_require_low_events`** fails unless, at 14 days:
  - `wearer-rescue-log` serves its Lows, its previous Lows, each answer kind,
    its carb-logged Lows and its pre-empted lows above zero, with
    `0 < observed_days < window.data_days`;
  - `wearer-first-days` serves 0 observed days and previous Lows null;
  - `wearer-unsynced` serves a null window.

  At 90 days, `wearer` must serve previous Lows null.

`scripts/ui_patient.py` does not change. Every count is reached by the
person's writes through the public API. A change to the simulator moves every
store's glucose and so every fixture. Every existing `_require_*` guard must stay
green without change. The regenerated `ui-fixtures.json` must differ from the
committed file only by the added `low_events` blocks.

The committed QA showcase and `scripts/qa_e2e_cases.py` do not change. No QA
expectation moves, including under the false-low line (above), so AGENTS.md's
"Maintaining QA coverage eras" steps are not triggered. The five budgets are
untouched apart from the full-pytest time the new tests add, which the gate run
records.
