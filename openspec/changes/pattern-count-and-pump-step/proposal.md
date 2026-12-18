# A Pattern counts what its habit counts; a range is read at the pump's step (#716)

## Why

Lows after correcting highs can be admitted through its habit, Correction
stacking, whose count says some correction clusters went low, while the
Pattern's own count says no low followed a correction. The habit counts the low
its stacked doses drove anywhere in its look-ahead; the Pattern counted a low
only inside the stacking dose's own episode. A low that landed in a later episode
was counted by one and not the other, so the row could read 0 while its reason
was not.

A setting's range is compared with what is programmed to decide whether the
setting moves (ADR 489). A bound a fraction of a pump step past the programmed
value let the comparison call the range clear of it, though no value the pump can
be set to lies between them. Connor: "if the pump can set it, we should compare
versus it".

## What changes

- The low a Correction stacking episode reached is the low its matched verdict
  judged, whichever episode holds it. The Pattern, its case files and Day count
  that one low, so the Pattern's count and its habit's count are one population.
- Each setting kind's range is taken to the step the pump programs it in before it
  is compared with the programmed value: basal at 0.001 U/h, carb ratio at 0.1 g
  below 1:10 and whole grams from 1:10 up, from Tandem's t:slim X2 user guide.

## Impact

- `ciq_autotune/analyzers/scenario/model_view.py`, `attribute.py` and
  `explore_exposures.py` (the reached low).
- `ciq_autotune/uncertainty.py` (`Estimate.excludes` takes the step),
  `ciq_autotune/settings.py` (the steps), and the two predicates' callers in
  `safety.py`, `analyzers/basal.py` and `analyzers/ic.py`.
