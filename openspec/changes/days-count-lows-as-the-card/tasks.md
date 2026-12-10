## 0. Prerequisite

- [ ] 0.1 The low events read (#692 piece 2, `openspec/changes/overview-low-events-read/`) is merged to `main`; this branch is rebased onto it before any code lands

## 1. One Low path (`ciq_autotune/low_events.py`, ADR 692)

- [ ] 1.1 `low_nadirs(store, start=None, end=None)` exists as ADR 692 states it: if the read merged with it, call it; if not, move the read's Low steps (one CGM read, the false-low drop, `collect_anchors((), dropped)` keeping LOW) into it and have `build_low_event_windows` count its result per window, a move with the read's tests green unchanged
- [ ] 1.2 The bounded form: read `cgm_readings(start − 1 day, end + 1 day)`, widen a day at a time while the series' first or last reading is at or under 70 and the store holds a reading beyond it, drop false lows over that series with every prompt response, keep the nadirs in `[start, end)`

## 2. The navigator (`ciq_autotune/day_navigator.py`)

- [ ] 2.1 `build_day_navigator` reads `low_nadirs(store, win_start, win_end)` once for the padded span and serves each day's `lows` as the count of nadirs on that day; days with no readings keep `lows: 0`
- [ ] 2.2 `_day_stats` keeps highs and time in range and loses its low branch; `_LOW` stays for time in range only
- [ ] 2.3 Time `build_day_navigator` cold on the wearer fixture store and on a scratch copy of the showcase before and after (read-only open), and record both in the pull request body; if the wearer's time more than doubles, stop and report (ADR 692, cost)
- [ ] 2.4 The module docstring names the Low, ADR 692 and the one path; the stale `day-chart.js` / `nav-chart.js` claims go

## 3. Tests

- [ ] 3.1 `tests/test_day_navigator.py`, the acceptance test, through `GET /api/day-navigator` and `GET /api/explore/low-events` on one app over a store built from readings (no hand-set count), spanning two calendar months and at least 40 days: a Low across midnight (nadir after midnight), a Low across the first of the month so two month reads serve its padded day, a dip whose nadir is exactly 70, a dip to 72, a stretch under 70 with 45 minutes of no readings inside it, a Low answered `false-low`, and a run at or under 70 lasting more than a day that crosses one month read's edge; assert each named day's `lows` as a literal off the recipe, that both months serve the padded day with the same count, and that for each window (14, 30) and its previous window the per-day `lows` summed over its days (each day taken once from a month that serves it) equal the read's `lows` and `previous.lows`, also asserted as literals
- [ ] 3.2 In the same file, a false-low answer written through the API removes that day's mark on the next navigator read, and clearing it restores the mark
- [ ] 3.3 Rewrite `DayStatsTest` and `test_real_day_stats_and_curve` through `build_day_navigator`: highs and time in range unchanged, lows by the new rule
- [ ] 3.4 `frontend/ui/app/live.contract.test.mjs`: on the showcase, the Days tab's served lows for 2024-06-26 to 2024-06-29 are 1, 1, 2, 1 (ADR 692 probe; the other `--case` stores assert no low marks and are untouched)
- [ ] 3.5 The navigator's existing readers green unchanged: `tests/test_api.py` (warm order, restart, lazy months), `tests/test_guidance_api.py` (the follow-up-read record), `tests/test_first_load_under_writer.py`, `tests/test_engine_cuts.py`

## 4. The fixtures

- [ ] 4.1 Regenerate `frontend/ui/__fixtures__/ui-fixtures.json` and `ui-allowlist.json` with `scripts/gen_ui_fixtures.py`; the diff is confined to `overview.wearer.day_navigator.days[*].lows`, and `ui-allowlist.json` is unchanged; `uv run python scripts/gen_ui_fixtures.py --check` green; every `_require_*` guard green without change
- [ ] 4.2 `uv run python scripts/gen_qa_e2e_db.py --check` green with no change under `mockups/` or `scripts/qa_e2e_cases.py`

## 5. Records and the gate

- [ ] 5.1 The pull request body in the app's terms: the Days tab's ▽ counts now count Lows as the Overview's card does, a day's marks add up to the card over any whole-day window, what a wearer will see change (a dip bottoming at 70 gains a mark, a false low loses one, a Low over midnight counts once), what stays different (highs, time in range, the harm layer's printed lows) and why, the measured times, and what to check
- [ ] 5.2 Run the full pull-request gate from AGENTS.md ("Install, test, run": the build, pytest, the frontend tests, the Storybook suite, the smoke test and every contract-test case, OpenSpec validation, the ADR, product-name, allowlist and public-tree guards, and the four drift checks plus the UI fixture `--check`) once, on the commit that will be pushed, and paste the full output and the whole-pytest time (ceiling 1,477.15 s) into the pull request
