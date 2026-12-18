## 1. Tests first

- [x] 1.1 A test that fails first through `build_exposures` and `build_outcome_patterns`: a stack whose low lands in a later episode is the Pattern's low, and the Pattern counts 1 of 1
- [x] 1.2 A test that fails first through `analyze_basal`: a raise whose range starts 0.0004 U/h above the set rate holds
- [x] 1.3 A test that fails first through the carb ratio blocks: a band whose lower end sits under half a 0.1 g step above the programmed ratio holds

## 2. The rules

- [x] 2.1 The matched Correction stacking verdict retains its judged low; `stacking_reached_low` reads it across episodes, for the exposure feed and Day
- [x] 2.2 `Estimate.excludes` takes the pump's step; basal and carb ratio pass theirs from `settings.py`
