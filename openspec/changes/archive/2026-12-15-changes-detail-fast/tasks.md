## 1. Red first

- [x] 1.1 Record, from the code before #707, the clean-minute and night-failure fingerprints and every Trial and Focus detail's digest over the Trial QA cases, the showcase and the dense store, as literals in `tests/test_trial_readiness_identity.py`. They pass before the change
- [x] 1.2 A windowed walk equals the whole walk filtered to its window, on every store and on edge windows. Fails before the change: `samples()` takes no window
- [x] 1.3 Span boundary tests in `tests/test_model.py`: closed ends, a long span past a later shorter one inside it, overlapping NULL-gram windows, no span, unsorted input. They pin today's answers and pass before the change
- [x] 1.4 The warm pass test in `tests/test_api.py`: the roster entry right after the Trial roster, and the active change's detail answering with no compute after the pass, a recorded-data write and a follow-up write, for a Trial and a Focus. Fails before the change

## 2. Build

- [x] 2.1 `_ClosedSpans` bisection for the excluded pump events and the Carb log's back buffers and NULL-gram windows
- [x] 2.2 `CleanWindow.samples(start, end)`, and the basal Trial readiness walking its window
- [x] 2.3 The `verify-trials-active` warm shape after `verify-trials`
- [x] 2.4 AGENTS.md's cache text names the detail beside the Trial roster

## 3. Verify

- [x] 3.1 Before-and-after timings on the synthetic stores and on a read-only snapshot of the operator's store, timings only (design.md)
- [x] 3.2 The full pull-request gate once, on the final commit
