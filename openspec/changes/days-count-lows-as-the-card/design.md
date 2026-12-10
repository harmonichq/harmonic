# Design — the Days tab counts Lows as the card does (#692)

## ADR 692 — The day marks count the card's Lows, by the day of each nadir

**Decision.** Connor, 2026-12-09: "Yes, align them." The day navigator's
per-day `lows` is the number of **Lows** whose nadir falls on that pump-local
calendar day. A Low is the low events read's Low: an `AnchorKind.LOW` anchor of
`collect_anchors` over the CGM with every `false-low` excursion's readings
removed. The navigator reads it through the read's module and keeps no run
detector of its own.

**The rule today.** `day_navigator._day_stats` (day_navigator.py:50-73) walks
each day's readings on their own and starts a low at each reading under
`_LOW = 70.0` (day_navigator.py:29) that follows one at or above it.
`build_day_navigator` buckets readings by `r.t.date()` before counting
(day_navigator.py:113-114, 121-124). So the count:

- is strictly under 70, while a Low is at or under 70 (anchors.py:157,
  `gate_low_mgdl = 70.0`, scenario_config.py:71);
- has no gap rule, while a Low ends after more than 30 minutes with no reading
  (anchors.py:159-161, `anchor_run_gap_min = 30.0`, scenario_config.py:59);
- splits a run at midnight and counts it on both days, while a Low is one Low
  at its nadir (anchors.py:148-153);
- keeps a flagged false low, while the read drops its readings first
  (false_low.py:222-236; the read's draft, step 2).

**The rule after.** A day's `lows` = `|{Low : nadir.date() == day}|`. Over a
window of whole days, the sum of the per-day counts is the number of Lows whose
nadir falls in the window. That is the read's Low count, because the read also
counts each Low once in the window holding its nadir. The read's draft spans
the last N calendar days ending at the midnight after the newest CGM day.

**Why one path.** The charter's reuse rule applies here: the Low is reachable
through the read's module at the call site, so a fourth run detector would be
one fact with two implementations. The tree already holds three sub-70 run
detectors: anchors.py:133-170, day_navigator.py:50-73 and harm.py:120-135.
This change removes one of them and adds none.

## ADR 692 — The navigator reads the Lows through one named seam in `low_events.py`

The read's draft (`openspec/changes/overview-low-events-read/`, #692 piece 2)
exposes only `build_low_event_windows(store, *, windows=DATA_DAYS)`. That
function returns windowed totals and no instants. The navigator cannot call it
without re-deriving Lows. This change therefore needs one function in
`ciq_autotune/low_events.py`:

```python
def low_nadirs(store: Store, start: datetime | None = None,
               end: datetime | None = None) -> list[datetime]:
    """The nadir of every Low whose nadir falls in [start, end), false lows
    removed, each exactly as a read of the whole history anchors it."""
```

- Unbounded (`start` and `end` None), it is the read's steps 1 to 3:
  `store.cgm_readings()` once,
  `drop_readings(cgm, false_low_spans(cgm, store.prompt_responses()))`, then
  `collect_anchors((), dropped)`, keeping `AnchorKind.LOW`. Boluses and basal
  make no LOW anchor (anchors.py:242-244), so the empty bolus sequence changes
  no Low.
- The read's Low counts (its window and its previous window) are counts of
  `low_nadirs(store)` by window.
- If the read merges with this function already, this change only calls it. If
  the read merges without it, this change moves the read's Low steps into
  `low_nadirs` and has `build_low_event_windows` call it. That is a move, not a
  copy, and the read's own tests must stay green unchanged. Either way, one
  function in the tree turns readings into Lows for both surfaces.

## ADR 692 — A bounded read finds the Lows a whole read finds

The navigator answers one month at a time, padded by `_PAD_DAYS = 7`
(day_navigator.py:39, 110-112). It is computed on the warm roster
(api.py:2021) and on every month the Day screen steps to. It must stay
month-sized, so `low_nadirs(store, start, end)` reads a bounded series. A
truncated series can change a Low in two ways. A run cut at the series edge
anchors at the wrong nadir. A false-low span whose run lies outside the series
does not resolve (`excursion_span` returns None when no reading under 70 sits
within 15 minutes of the anchor, false_low.py:99-103). The analysis avoids the
second by computing spans "once here off the full CGM so the anchor's whole
excursion resolves" (analyze.py:174-182).

The bounded rule:

1. Read `store.cgm_readings(start − 1 day, end + 1 day)`.
2. While the series' first reading is at or under 70 and the store holds an
   earlier reading, move the read's start back one more day. While its last
   reading is at or under 70 and the store holds a later reading, move the
   read's end forward one more day.
3. Drop false lows over that series with every prompt response, collect LOW
   anchors, and keep the nadirs in `[start, end)`.

Why it is exact, as theory until the test in tasks 3.1 proves it on a run that
crosses the read's edge:

- After step 2, every run at or under 70 that touches `[start, end)` lies
  wholly inside the read. Both bounding readings (one above 70, or a gap of
  more than 30 minutes) are inside it too.
- A false-low span reaches at most 120 minutes before its run
  (`_BACK_SCAN_CAP_MIN`, false_low.py:57) and at most 180 minutes after its
  nadir (`segment_rebound_horizon_min`, scenario_config.py:91,
  segment.py:354). Both fit inside the one-day margin.
- `store.cgm_readings` already answers a ranged read "exactly as the whole read
  does" across slot edges (store.py:1263-1287). This rule does the same for
  runs.

Step 2 is a guard at a trust boundary: the CGM feed is external input, and a
sensor can read at or under 70 for more than a day without a 30-minute gap.

The read can keep calling `low_nadirs(store)` unbounded. The bound is the
navigator's need, not the read's.

## ADR 692 — The navigator's cache needs no new marker

The navigator is not a fixed result. Its route computes through
`cache.get_or_compute(("day-navigator", month), compute)` (api.py:856-880).
That is the in-process cache, with no `shape_marker` and no derived-results
file. The marker convention applies to fixed results: a change of meaning bumps
the marker, as #602 moved `meal-size-v3` to `meal-size-v4` (77bd1e0e). It has
nothing to bump here. A deploy restarts the process, so no answer computed
under the old rule survives it. The key, the route and the response shape do
not change.

Invalidation already covers the new input. The navigator now reads
`store.prompt_responses()`. Prompt writes advance the recorded-data revision
(`record_prompt_response`, store.py:1468; `record_carb_entry_with_response`,
1500; `clear_prompt_response`, 1533). The API calls `invalidate()` after each
write, through `carb_written` (api.py:1374-1379). Prompt answers are recorded
data, not follow-up state (AGENTS.md, ADR 538), so `"day-navigator"` stays in
`_RECORDED_DATA_RESULTS` (api.py:180-184). The follow-up-read record already
lists the route (tests/test_guidance_api.py:669) and is the transitive proof
AGENTS.md demands. It must stay green unchanged.

## ADR 692 — Cost: month-sized, and measured

The navigator stays on the warm roster where it is (api.py:2021), outside
`_LIGHTEST` (api.py:99). Probe on a scratch copy of the committed showcase
(10,080 readings, 35 days), read with `Store.open_readonly`:
`build_day_navigator(store, "2024-06")` took 0.035 s. A whole-history
`cgm_readings()` took 0.023 s. The false-low drop plus `collect_anchors` over
it took 0.001 s.

Theory: the bounded read adds about two days of readings and one prompt-answer
read to the navigator's month, a few milliseconds. A whole-history read per
month would grow with the history, by roughly 0.5 s for two years extrapolated
from the probe. That growth is why the read is bounded.

Measured in tasks 2.3, with both numbers recorded in the pull request:

- the navigator's cold time on the wearer fixture store and on the showcase,
  before and after;
- the whole pytest from the gate run, against the 1,477.15 s ceiling of 2.5×
  the chunk-1 baseline
  (archive/2026-11-28-carb-ratio-block-evidence/coverage-appendix.md:16).

No analyzer state or Finding changes, so AGENTS.md's "Maintaining QA coverage
eras" steps are not triggered. The committed showcase's size and drift and the
QA case times are untouched by construction: no QA case reads the navigator
(scripts/qa_e2e_cases.py names it only in a docstring, :3183). If the
navigator's cold time on the wearer store more than doubles, the work stops and
reports it.

## ADR 692 — The other per-day facts keep their rules

The navigator serves `iso`, `has_data`, `lows`, `highs`, `tir` and `curve`
(day_navigator.py:100-131). It serves no low minutes and no lowest reading.

| Fact | Today | After |
|---|---|---|
| `lows` | runs `< 70` in `_day_stats` | Lows by nadir day, through `low_nadirs` |
| `highs` | runs `> 180` in the same loop (day_navigator.py:62-67) | unchanged |
| `tir` | share of the day's readings in 70–180 inclusive (day_navigator.py:57, 69-72) | unchanged, false-low readings included |
| `curve` | every sixth reading (day_navigator.py:76-97) | unchanged |
| `has_data` | the day holds a reading | unchanged |

`_day_stats` loses its low branch and keeps highs and time in range. The day
model's ✓ (`isClean`, overview-model.ts:427) reads `lows` and `highs`. A day
whose only dip was a flagged false low, or stayed between 70 and the old line,
now shows ✓. A day whose only dip bottomed at exactly 70 now shows ▽1 and loses
its ✓.

The module docstring's claims that the counts mirror `day-chart.js`
`dayStats`, and that `nav-chart.js` holds the severity encoding
(day_navigator.py:9-11, 53), are stale. Neither file exists in the tree, so
there is no frontend counter to align. The docstring is rewritten to name the
Low and ADR 692.

## ADR 692 — Who reads the count, and what each needs

An unfiltered whole-tree grep for `day_navigator`, `day-navigator`,
`build_day_navigator` and `navigator` found the readers below. The archive and
`docs/scope/` hold history and are not changed.

- **Route and cache.** `/api/day-navigator` (api.py:856-880), key
  `("day-navigator", month)`, warm roster (api.py:2021),
  `_RECORDED_DATA_RESULTS` (api.py:182). Unchanged. Only api.py:864 imports
  `build_day_navigator`, and no analyzer, Finding, guidance, staging or safety
  module reads it.
- **The Days tab.** `DayRibbon` prints ▽ and the count (DayRibbon.tsx:93-94)
  from `overview-model.day()` (overview-model.ts:415-424), in the month's weeks
  and in the week under the header (DayScreen.tsx:231, 731). The live adapter
  stores the answer (live.js:254-255). The frontend derives no count, so it
  does not change.
- **The Overview draws no day ribbon.** OverviewScreen.tsx imports neither
  `DayRibbon` nor `day()`, and live.test.js:828 asserts "the Overview draws no
  days". The issue's "day ribbon beside the card" is the Days tab's ribbon. The
  card's lock (#692 piece 1) adds none. The alignment matters as specified:
  the wearer holds the card's count against the Days tab.
- **Stories and screen-variant helpers.** `served-variants.ts:124` sets `lows:
  0` for the unsynced navigator. That is still the rule's answer for a day
  with no readings. No story asserts a ribbon's low count. The only assertions
  on `.ui-ribbon__*` are the selection and mark counts
  (DayRibbon.stories.tsx:33-35), and DayScreen's `lowsCount` counts Prompts
  (DayScreen.stories.tsx:1010).
- **Generated fixtures.** `scripts/gen_ui_fixtures.py` captures
  `/api/day-navigator?month=NAVIGATOR_MONTH` for the wearer, keeping `lows`
  (gen_ui_fixtures.py:339, 458, 886-892).
  `frontend/ui/__fixtures__/ui-fixtures.json` changes bytes wherever a wearer
  day's count moves under the new rule. Whether any moves is unknown until it
  is regenerated: the wearer has no false-low answer (the generator writes
  none), so only the at-70, gap and midnight differences can move it.
  `ui-allowlist.json` holds words, not counts, so it should not change. The
  generator rewrites both, and `gen_ui_fixtures.py --check` (ci.yml:92) must
  pass in the same change. No other generator reads the navigator. The four
  AGENTS.md drift checks (ci.yml:76-88) are unaffected and are run by the gate.
- **Contract tests.** `live.contract.test.mjs` reads the navigator only for
  adjacency and served days (:136, :596). It asserts no low count for any
  `--case` store: showcase, c3-trial, c3-ic-trial, pattern-correction-fold,
  basal-and-carb-ratio-lower, pattern-correction-collapse,
  behavioral-missed-meal or pattern-meal-two-causes. Its `prompts.lows` are
  Prompts, a different fact. This change adds one showcase literal (tasks
  3.4). A probe of the showcase under both rules found the same per-day counts
  (26 June 1, 27 June 1, 28 June 2, 29 June 1; five Lows), matching the read
  draft's probe of five Lows. So no existing literal moves.
- **Backend tests.** `tests/test_day_navigator.py` tests `_day_stats` lows
  directly (:30-41) and one day's run (:65-73). Both are rewritten through
  `build_day_navigator`. These read the route but not `lows`, and stay
  unchanged: tests/test_api.py:1812, 1871, 2225, 2236, 2299;
  tests/test_guidance_api.py:669; tests/test_first_load_under_writer.py:29;
  tests/test_engine_cuts.py:86.
- **QA case expectations.** `scripts/qa_e2e_cases.py` records no navigator
  output (`QaExpectation` dumps analyzer, queue and Finding rows). Unchanged.
- **Specs.** No requirement states the navigator's count today. surfaces
  spec.md:99 and :110 name the navigator and its route, and http-api
  spec.md:88 lists it among the cached reads. The served count's rule is an
  http-api fact, beside the read's requirement, so this change adds one http-api
  requirement.
- **`frontend/index.html`** names no navigator field.
- **`docs/design/build.py` and `provenance.tsv`** read a September 2026
  snapshot JSON that is not in the tree. They are the redesign's frozen
  evidence and are not regenerated.

## ADR 692 — Two sub-70 facts stay as they are

**The harm layer's printed lows** (`harm.find_printed_lows`, harm.py:190-207,
`_low_runs` at harm.py:120) group readings strictly under 70 that are at most
30 minutes apart. A brief climb above 70 does not end their run. They are a
different fact: each printed low is attributed to a dosing arm by the bolus IOB
at its nadir, and the analysis and the carb-ratio analyzer read them to price
harm and gate moves (analyze.py:241, 309; ic.py:1614, 2577). Changing their run
rule moves Findings and staging. That is advice, outside this change's display
scope and under the safety invariants. It is deferred to its own issue with its
own evidence. The analysis already drops false lows before the harm layer reads
(analyze.py:182), so the false-low half of the difference is already closed
there.

**Time below 70** on the Overview is outcomes' `TBR_L1 = 70.0`, counted `v <
70` over readings (outcomes.py:68, 271). It is a share of minutes, not a count
of events, and follows the 2019 consensus definition (outcomes.py:65). A Low
whose nadir is exactly 70 adds no time below 70, by that definition. Aligning
it would leave the clinical standard the card sits beside, so it stays.

What remains after this change:

| Count | Line | Ends a run | False lows | Placed by |
|---|---|---|---|---|
| Low: the card, the day marks, the Queue, prompts | ≤ 70 | a reading above 70, or more than 30 min with no reading | dropped | the nadir's calendar day |
| Harm layer printed lows | < 70 | sub-70 readings more than 30 min apart | dropped (analyze.py:182) | the analysis window |
| Time below 70 | < 70 | (minutes, not runs) | kept | the outcomes window |
