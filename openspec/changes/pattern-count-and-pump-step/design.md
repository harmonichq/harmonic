# Design: A Pattern counts what its habit counts; a range is read at the pump's step (#716)

## ADR 716 — A Correction stacking low is the low its verdict judged

**Decision.** `stacking_reached_low` names the low whose run holds the reading the
matched Correction stacking verdict judged (its `nadir_t`, now retained on the
driver anchor's `AnchorVerdict`), from every episode's lows. It no longer looks
only inside the stacking dose's own episode.

**Why.** The classifier decides the habit: a stack matches when a low follows it
within its look-ahead, read from the CGM across episode bounds. The Pattern counted
the reached low only when the episode walk left it in the stacking episode. A low
in a later episode made the habit's count and the Pattern's count two populations,
and the row read "0 of N lows followed a correction" beside a habit whose count was
not zero ("Population is part of the contract"). The exposure feed's opportunistic
cross-family rule stays: the low is stamped only when the lows family emitted it.

**Consequences.** Day marks the same low. The test that pinned a later-episode low
as unclaimed now pins it as claimed.

## ADR 716 — A setting's range is compared at the pump's step

**Decision.** `Estimate.excludes(value, at_pump_step)` takes both served bounds to
the step the pump programs that setting in before the closed comparison of ADR 489.
Each kind's one predicate passes its own step: basal (`cap()`, `apply_harm`, and the
basal analyzer's range-hold reads) passes `basal_at_pump_step`, 0.001 U/h; carb
ratio (`band_excludes_programmed`) passes `carb_ratio_at_pump_step`, 0.1 g below
1:10 and whole grams from 1:10 up. The steps live in `settings.py`, the module that
owns the pump's settings.

**Connor's words.** "if the pump can set it, we should compare versus it".

**Evidence for the steps.** Tandem's t:slim X2 user guide (Control-IQ 7.6 and
Basal-IQ 6.4 editions, technical specifications): "Basal Rate Increment 0.001 at
programed rates equal to or greater than 0.1 units/hr", and for the carb ratio "1:1
to 1:300 (can be set by 0.1 below 10)"; its Personal Profiles chapter: "Below a
carb ratio of 1:10, increments can be entered in 0.1 g."

**Why inside `excludes`.** The step is part of the range rule, and the range rule
lives in each kind's one predicate (ADR 489). A required argument makes every
caller name its setting's step, so no reader compares at a finer resolution than
another.

**Consequences.** A range whose bound sits within half a step of the programmed
value now holds that setting; the served `lo`/`hi` are unchanged. The correction
factor is never estimated (ADR 564), so it has no step here.
