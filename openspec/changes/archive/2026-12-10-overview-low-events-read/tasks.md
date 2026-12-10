## 1. The builder (`ciq_autotune/low_events.py`, ADR 692)

- [x] 1.1 `low_nadirs(store, start=None, end=None) -> list[datetime]`: unbounded, `store.cgm_readings()` once, `drop_readings(cgm, false_low_spans(cgm, store.prompt_responses()))`, `collect_anchors((), dropped)` keeping `AnchorKind.LOW`, the nadirs sorted; bounded, the one-day padded read grown while an edge reading is at or under 70, nadirs kept in `[start, end)` (ADR 692)
- [x] 1.2 `build_low_event_windows(store, *, windows=DATA_DAYS)`: the calendar window rule and the null window for a store with no readings, as `insulin_summary.build_insulin_windows`; `window` `{start, end, data_days}`; each window's previous window `[open − N days, open)` with `data_days`, `reading_days` and `lows`, `lows` null when `reading_days` is 0; every Low count from one unbounded `low_nadirs(store)`
- [x] 1.3 The answers and the coverage: one `observe(...)` per window over the `detector == "low"` rows, with `observed_from` resolved once by `first_observation` over every carb entry and every row; serve `answers` (confirmed rescue, explicit no, not sure) and `observed_days`, and not `observe`'s `window_days`
- [x] 1.4 The carb-logged Lows: `pending_prompts.carb_logged(window_nadirs, responses=eligible low answers, carb_entries=eligible entries)`, counted as `carb_logged_lows`
- [x] 1.5 The Pre-empted lows: `compute_preempted_lows(...).total` over the entries `eligible_carb_entries(carbs, end)` keeps with event time in the window, the boluses from the window's open less `ACCOUNTING_DIA_MIN`, and the false-low-dropped CGM
- [x] 1.6 The module docstring in the idiom of `insulin_summary.py`: what is read, the rules, counts only, an unlogged Low unknown, `low_nadirs` as the one path from readings to Lows and its second caller, "a report, never a Queue item"

## 2. The engine's seams and the read

- [x] 2.1 `ciq_autotune/pending_prompts.py`: `_matching_answer` and `_is_covered` take the detector and anchor instant in place of a `Prompt`, `pending_prompts()` passes its candidate's; the one new public `carb_logged(anchors, *, responses, carb_entries)`, low answers only, built from `_answered_index`, `_matching_answer`, `_manual_carb_times` and `_is_covered`; no second copy of either rule
- [x] 2.2 `ciq_autotune/false_low.py` (proposed for the operator's approval, ADR 692): `excursion_span` collects readings at or under `gate_low_mgdl`; nothing else changes. If declined: leave it, narrow the spec and record the accepted failure (ADR 692)
- [x] 2.3 `ciq_autotune/api.py`: `/api/explore/low-events?days=N` through `fixed(("low-events",), "low-events-v1", build_low_event_windows)`, projecting the window; 400 off `TIME_OF_DAY_DAYS`
- [x] 2.4 `"low-events"` in `_RECORDED_DATA_RESULTS` and in `_LIGHTEST` after `"insulin"`, and its roster entry, labelled `"low-events"`, after the insulin entry; the roster docstring and AGENTS.md's roster paragraphs are piece 3's (ADR 692)
- [x] 2.5 Time the builder cold on the `wearer-rescue-log` store beside `build_insulin_windows`, and record both in the pull request body; if it is slower, move it after the outcomes entries in `_LIGHTEST` and the roster (ADR 692)

## 3. Tests

- [x] 3.1 `tests/test_low_events.py`: a manufactured store of 40 days of readings, with every Low built from readings and never from a hand-set count, and each served figure a literal off the recipe per window. The store holds:
  - Lows: a dip with its nadir at exactly 70, a dip to 72, a run under 70 crossing the 14-day window's opening midnight with its nadir after it, a run with a 45-minute stretch of no readings inside it, Lows in the previous 14 days, a Low under 70 answered `false-low`, and a Low at exactly 70 answered `false-low`;
  - answers: low-prompt answers `carbs`, `no` and `not-sure` in the 14-day window, a `no` recorded after its end, and a missed-meal answer in it;
  - carb-logged Lows: a Low covered 10 minutes after its nadir with no answer, a covered Low also answered `not-sure`, a Low with a manual entry 30 minutes off, a Low with a low-prompt entry at its nadir, and a Low whose covering entry was recorded after the end;
  - coverage: a first carb-log row recorded 3 days and 6 hours before the end;
  - pre-empted: a pre-empting manual entry, a manual entry beside a 66 nadir, a low-prompt entry, and a manual entry recorded after the end.

  The test also asserts the 90-day previous window null, the null window on an empty store, the 400, and `low_nadirs(store, start, end)` equal to `low_nadirs(store)` kept to `[start, end)` for bounds cutting through a run at or under 70 and through a flagged excursion
- [x] 3.2 `tests/test_false_low.py`: a test that fails first, before 2.2: a run 72, 70, 70, 72 flagged at its nadir gets one span from `false_low_spans`, and `drop_readings` removes it; every existing test in the file stays green unchanged
- [x] 3.3 `tests/test_pending_prompts.py`: `carb_logged` returns a covered, unanswered anchor; leaves out an answered one, one covered only by a `low-prompt` entry, and one with its entry 30 minutes off; and the queue's existing tests stay green unchanged
- [x] 3.4 `tests/test_api.py` `OverviewInstantTest`: the read in `_OVERVIEW`, in the restart test's counted builders, and in the worker-order test after the insulin read; `test_the_warm_pass_starts_with_the_overviews_lighter_reads` pins the first seven labels, `explore-time-of-day`, `meal-size`, `insulin`, `low-events`, `outcomes-14`, `outcomes-30`, `outcomes-90`, or, if 2.5 moves the read, `explore-time-of-day`, `meal-size`, `insulin`, `outcomes-14`, `outcomes-30`, `outcomes-90`, `low-events`
- [x] 3.5 `tests/test_guidance_api.py`: `("/api/explore/low-events", {"days": 14})` in the `recorded` tuple of `test_every_result_a_follow_up_write_keeps_reads_no_follow_up_state` (the transitive proof AGENTS.md requires for `_RECORDED_DATA_RESULTS`), and the follow-up-write test counts the new builder once beside the insulin read's

## 4. The fixtures (`scripts/gen_ui_fixtures.py`, ADR 692)

- [x] 4.1 `_wearer` can log the fortnight's treated lows as they happen (`created_at` each entry's own time) up to the last week; the default stays as today, so no existing store changes
- [x] 4.2 The `wearer-rescue-log` store: under `clock_at` the wearer's last reading, the three oldest low prompts answered Yes (unknown grams), No and Not sure, and one manual Rescue carb at the first half-hour from 16:00 three days before the last day whose readings within 30 minutes all sit above 75 mg/dL, `created_at` its own time
- [x] 4.3 `_low_events(client)` for each window, trimmed to the shape ADR 692 serves, under `overview` for `wearer`, `wearer-rescue-log`, `wearer-first-days` and `wearer-unsynced`; `_require_low_events` as ADR 692 states it, carb-logged Lows above zero included; the module docstring names the read and the new store
- [x] 4.4 Regenerate `frontend/ui/__fixtures__/ui-fixtures.json` and `ui-allowlist.json`; the diff against the committed fixtures is only the added `low_events` blocks; `uv run python scripts/gen_ui_fixtures.py --check` green; every existing `_require_*` guard green without change
- [x] 4.5 Every drift check green with no byte change, after 2.2 as well: `gen_qa_e2e_db.py --check` (no change under `mockups/` or `scripts/qa_e2e_cases.py`), `gen_ui_fixtures.py --check`, `gen_chart_builder_fixtures.py --check`, `gen_findings_projection_fixtures.py --check`, `gen_missed_meal_comparison_fixtures.py --check`

## 5. Records and the gate

- [x] 5.1 The pull request body in the app's terms: what the Overview will be able to show, that every figure is a count and an unlogged Low stays unknown, the false-low line and its approval, why the wearer needed a rescue-log store, the known differences from the Days tab's day marks until `days-count-lows-as-the-card` lands, and what to check
- [x] 5.2 Run the full pull-request gate from AGENTS.md ("Install, test, run": the build, pytest, the frontend tests, the Storybook suite, the smoke test and every contract-test case, OpenSpec validation, the ADR, product-name, allowlist and public-tree guards, and the four drift checks plus the UI fixture `--check`) once, on the commit that will be pushed, and paste the full output into the pull request
