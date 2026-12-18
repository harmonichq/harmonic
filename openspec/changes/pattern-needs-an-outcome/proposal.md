# A Pattern needs an outcome to be listed (#714)

## Why

The phone's Insights page lists "Lows after correcting highs · 0 of N lows". The
outcome-Pattern roster carries every Pattern whose family has opportunities, so a
Pattern none of whose outcomes belong to it still reaches every reader: the
Insights list, the Queue's findings, guidance candidates and case files. A
Pattern that happened zero times is not a pattern.

## What changes

- The roster carries a Pattern only when at least one outcome in its window
  belongs to it (its count is above zero), for all four Patterns. The policy
  stays in its owner, the roster; every reader just stops getting the row.
- A staged carb ratio move that would have ridden on a meal Pattern with no
  claimed meal is served as the Carb ratio Setting itself, with the same moves,
  as basal already is (ADR 714).
- A set-aside Pattern the roster no longer carries is served as an absent row
  named by its roster title, like a set-aside setting or habit.
- A Focus already pinned on a Pattern keeps its comparison: the follow-up read
  counts opportunities itself and never read the roster.
- A Snooze or a new Focus sent on the card of a Pattern no longer carried is
  refused as a superseded suggestion, so the app draws the engine's current
  answer (ADR 702).

## Impact

- `ciq_autotune/analyzers/scenario/outcome_patterns.py` (the rule),
  `ciq_autotune/guidance.py` (the absent row's name), `ciq_autotune/api.py`
  (the Snooze and Focus refusals).
- The QA catalog's literal rosters and titles lose their zero-hit Patterns; the
  findings-projection and component-library fixtures are regenerated.
