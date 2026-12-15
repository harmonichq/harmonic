# Design: Changes opens fast on a real install (#707)

## Facts

- The Changes tab reads the Trial roster, then the active change's detail:
  `GET /api/verify/trials?selected=<id>&assessment=retained`, with `kind=focus`
  for a Focus, only when the roster lists the change its admission names active
  (`frontend/ui/app/live.js`, `changesRead`).
- That read is a fixed result keyed by the input revision (`reads_follow_up=True`)
  and read with `while_computing=False` (`ciq_autotune/api.py`,
  `verify_trials_endpoint`). Its key is not in `_RECORDED_DATA_RESULTS`, so a
  follow-up write drops it as a recorded-data write does.
- Every write, recorded-data or follow-up, sets the warm pass due, and the pass
  runs the whole roster (`invalidate`, `recompute_worker`).
- Profiled in-process on a read-only snapshot, the detail took 36.5 s. Of that,
  22.7 s was the basal Trial's readiness. Almost all of it was the clean-window
  filter's walk of about 1.5 million minutes, and the two linear span scans it
  makes for each one.

## ADR 707 — The Trial readiness walks its own window, and the active change's detail is warmed

**Rule 1. A basal Trial's readiness walks only the minutes of `[start, end)`.**
`CleanWindow.samples(start, end)` walks the span's whole minutes inside the
window. The indexes the rules read are still built from the whole inputs.
`_failure(t)` reads those indexes and `t`, never another minute's verdict, so
each walked minute's verdict is the one the whole walk gives. The minutes walked
are exactly the whole walk's minutes in the window, in the same order. The
readiness drops its own `start <= t < end` check, because the window now holds
it.

The inputs are deliberately not clipped. Clipping them would need every rule's
reach, and several are unbounded by any configuration:

| Rule | Reach from minute `t` | Where |
|---|---|---|
| Delivered and programmed basal | back to the start of the segment covering `t`: a segment's own duration, unbounded | `model.py:224-226` |
| Glucose in range | the nearest reading within `bg_max_stale_min` either side | `model.py:265-271`, `model.py:93` |
| Glucose flat | readings in `[t − slope_window_min, t]` | `model.py:289`, `model.py:95` |
| Bolus insulin on board | doses in `[t − insulin_dia_min, t]`; an extended bolus spreads its doses forward from its start by its extended duration | `insulin.py:142`, `insulin.py:133`, `model.py:90` |
| Carb log back buffer | an entry up to `carb_exclusion_back_min` after `t` | `model.py:368`, `model.py:142` |
| Carb log on board | entries from `t − guard − (onset + the largest entry's grams over its rate)` to `t`, unbounded by configuration | `carbs.py:102-103`, `carbs.py:68` |
| NULL-gram Carb log window | an entry from `carb_exclusion_fwd_min` before `t` to `carb_exclusion_back_min` after it | `model.py:371`, `model.py:142-143` |
| Excluded pump events | an event from `event_margin_min` after `t` back to its own duration plus that margin before it, unbounded | `model.py:334`, `model.py:96` |
| The walked span | the earliest basal start or reading to the latest, so clipped inputs would also move the span's end | `model.py:478-479` |

Rest windows are not a clean-window rule. The basal comparison detects them
separately over its whole inputs and keeps those starting in the window
(`trial_evidence.py:364`), unchanged here.

**Rule 2. Exclusion spans are looked up by bisection.** `_ClosedSpans` sorts the
closed spans by start and keeps the running furthest end. A minute `t` is inside
one exactly when some span starting at or before `t` ends at or after it, which
is that running furthest end among the spans starting at or before `t`. The
answer is the linear scan's for overlapping spans, nested ones and both closed
ends. The excluded pump events, the Carb log back buffers and the NULL-gram
windows each use it. The Carb log on board lookup was already a bisection.

**Rule 3. The warm pass computes the active change's detail right after the
Trial roster.** The shape reads the roster just warmed and, when its admission
names an active Trial or Focus the roster lists, reads that change's detail
through the endpoint exactly as the tab does, retained assessment and all. It
stays keyed by the input revision, so after any write it is dropped and the next
pass computes it again. The read keeps `while_computing=False` (ADR 566, ADR 579,
#665). Another change's detail stays lazy.

**Who shares the changed code, and how identity is shown.**

- The bisection sits under every caller of the clean-window filter: the basal
  analyzer (`CleanWindow.samples` and `night_failure`), `clean_samples` and so the
  profile suggestion, the backtest and the report, and the Trial readiness.
  Identity is pinned by literals recorded before the change: the count and digest
  of every clean minute and the digest of every night's failure in every slot,
  over the whole inputs of each store. Span boundary tests pin the closed ends,
  overlaps, nesting, no span and unsorted input.
- The windowed walk has one caller, the Trial readiness. The whole walk is
  unchanged for everyone else. A test asserts the windowed walk equals the whole
  walk filtered to the window, on every store and on edge windows: one beyond
  the data, one between whole minutes, an empty one, and one per night's Trial
  block.
- The Trial readiness's served answer is pinned by literals recorded before the
  change: a digest of every Trial and Focus detail at each assessment, without the
  two wall-clock stamps a payload carries.

The literals were recorded once from the code before #707 (`0f8a0d6a`), not
from a copy of it kept in the tests.

**Rejected.**

- *Clip the filter's inputs to the window plus each rule's reach.* Three reaches
  are unbounded by configuration (the table), and a clipped span end moves which
  minutes are walked. The windowed walk gets the same saving with nothing to
  prove about reaches.
- *Answer the detail's predecessor while it computes.* Settled the other way
  (ADR 566, ADR 579, #665).
- *Warm every change's detail.* The tab opens on the active one. Warming the rest
  would take background compute on the home server for reads that rarely come.

## Measurements

Timings only, three runs each, median. Before is `0f8a0d6a` and after is this
change, in-process, the retained detail of the change the tab opens on.

| Store | Before | After | Load average at the time |
|---|---|---|---|
| Showcase (a carb ratio Trial) | 0.15 s | 0.14 s | 39.7 |
| `delivery-basal-block` (a basal block Trial, the most clean minutes) | 0.67 s | 0.47 s | 39.7 |
| The dense store (a basal Trial) | 0.53 s | 0.30 s | 39.7 |

On a read-only snapshot of the operator's store, the first three of its fourteen
Trials (none active when it was taken), with the machine otherwise idle (load
average 4.4 falling to 1.5). Each detail's digest was identical before and after.

| Detail | Before | After |
|---|---|---|
| A basal Trial | 18.22 s | 8.86 s |
| A second basal Trial | 19.84 s | 9.07 s |
| A carb ratio Trial | 10.20 s | 8.50 s |

Profiled after the change, the clean-window filter is under a second of a basal
detail. Most of what remains is rest-window detection over the whole history
and parsing stored timestamps, both outside this change. The warm pass now pays
for them in the background.
