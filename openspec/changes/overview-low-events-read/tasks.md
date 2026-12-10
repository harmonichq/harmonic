## 1. The builder (`ciq_autotune/low_events.py`, ADR 692)

- [ ] 1.1 `build_low_event_windows(store, *, windows=DATA_DAYS)`: the calendar window rule and the null window for a store with no readings, as `insulin_summary.build_insulin_windows`; each window's previous window `[open − N days, open)`; `data_days` (the length) and `reading_days` (the days holding a CGM reading) for both
- [ ] 1.2 The Lows: `store.cgm_readings()` once, `drop_readings(cgm, false_low_spans(cgm, store.prompt_responses()))`, `collect_anchors(...)` once over that series keeping `AnchorKind.LOW`, counted by nadir in the window and in the previous window; previous `lows` null when its `reading_days` is 0
- [ ] 1.3 The answers and the coverage: one `observe(...)` per window over the `detector == "low"` rows, with `observed_from` resolved once by `first_observation` over every carb entry and every row; serve `answers` (confirmed rescue, explicit no, not sure) and `rescue_coverage` (`observed_days`, `window_days`)
- [ ] 1.4 The Pre-empted lows: `compute_preempted_lows(...).total` over the entries `eligible_carb_entries(carbs, end)` keeps with event time in the window, the boluses from the window's open less `ACCOUNTING_DIA_MIN`, and the false-low-dropped CGM
- [ ] 1.5 The module docstring in the idiom of `insulin_summary.py`: what is read, the rules, counts only, an unlogged Low unknown, "a report, never a Queue item"

## 2. The read (`ciq_autotune/api.py`)

- [ ] 2.1 `/api/explore/low-events?days=N` through `fixed(("low-events",), "low-events-v1", build_low_event_windows)`, projecting the window; 400 off `TIME_OF_DAY_DAYS`
- [ ] 2.2 `"low-events"` in `_RECORDED_DATA_RESULTS` and in `_LIGHTEST` after `"insulin"`, and its roster entry after the insulin entry; the roster docstring and AGENTS.md's roster paragraphs are piece 3's (ADR 692)
- [ ] 2.3 Time the builder cold on the `wearer-rescue-log` store beside `build_insulin_windows`, and record both in the pull request body; if it is slower, move it after `"outcomes"` in `_LIGHTEST` and the roster (ADR 692)

## 3. Tests

- [ ] 3.1 `tests/test_low_events.py`: a manufactured store of 40 days of readings, with every Low built from readings and never from a hand-set count: a dip with its nadir at exactly 70, a dip to 72, a run under 70 crossing the 14-day window's opening midnight with its nadir after it, a run with a 45-minute stretch of no readings inside it, Lows in the previous 14 days, and a Low answered `false-low`; low-prompt answers `carbs`, `no` and `not-sure` in the 14-day window, a `no` recorded after its end, and a missed-meal answer in it; a first carb-log row recorded 3 days and 6 hours before the end; a pre-empting manual entry, a manual entry beside a 66 nadir, a low-prompt entry, and a manual entry recorded after the end. Each served figure is a literal off the recipe per window: the 90-day previous window null, the null window on an empty store, and the 400
- [ ] 3.2 `tests/test_api.py` `OverviewInstantTest`: the read in `_OVERVIEW`, in the restart test's counted builders, and in the worker-order test after the insulin read
- [ ] 3.3 `tests/test_guidance_api.py`: `("/api/explore/low-events", {"days": 14})` in the `recorded` tuple of `test_every_result_a_follow_up_write_keeps_reads_no_follow_up_state` (the transitive proof AGENTS.md requires for `_RECORDED_DATA_RESULTS`), and the follow-up-write test counts the new builder once beside the insulin read's

## 4. The fixtures (`scripts/gen_ui_fixtures.py`, ADR 692)

- [ ] 4.1 `_wearer` can log the fortnight's treated lows as they happen (`created_at` each entry's own time) up to the last week; the default stays as today, so no existing store changes
- [ ] 4.2 The `wearer-rescue-log` store: under `clock_at` the wearer's last reading, the three oldest low prompts answered Yes (unknown grams), No and Not sure, and one manual Rescue carb at the first half-hour from 16:00 three days before the last day whose readings within 30 minutes all sit above 75 mg/dL, `created_at` its own time
- [ ] 4.3 `_low_events(client)` for each window, trimmed to the shape ADR 692 serves, under `overview` for `wearer`, `wearer-rescue-log`, `wearer-first-days` and `wearer-unsynced`; `_require_low_events` as ADR 692 states it; the module docstring names the read and the new store
- [ ] 4.4 Regenerate `frontend/ui/__fixtures__/ui-fixtures.json` and `ui-allowlist.json`; the diff against the committed fixtures is only the added `low_events` blocks; `uv run python scripts/gen_ui_fixtures.py --check` green; every existing `_require_*` guard green without change
- [ ] 4.5 `uv run python scripts/gen_qa_e2e_db.py --check` green with no change under `mockups/` or `scripts/qa_e2e_cases.py`

## 5. Records and the gate

- [ ] 5.1 The pull request body in the app's terms: what the Overview will be able to show, that every figure is a count and an unlogged Low stays unknown, why the wearer needed a rescue-log store, the known differences from the day ribbon, and what to check
- [ ] 5.2 Run the full pull-request gate from AGENTS.md ("Install, test, run": the build, pytest, the frontend tests, the Storybook suite, the smoke test and every contract-test case, OpenSpec validation, the ADR, product-name, allowlist and public-tree guards, and the four drift checks plus the UI fixture `--check`) once, on the commit that will be pushed, and paste the full output into the pull request
