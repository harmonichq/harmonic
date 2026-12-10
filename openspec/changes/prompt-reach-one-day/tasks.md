## 1. Tests first (`tests/test_pending_prompts.py`)

- [x] 1.1 A test that fails first: through `pending_prompts`, a low candidate anchored exactly 24 hours before `now` is served and one 24 hours and one minute before is not; replaces `test_older_than_window_is_dropped_silently`'s and `test_expiry_still_drops_old_answered`'s week-old anchor with the day's edge
- [x] 1.2 A test that fails first against a read narrowed to one day, through `build_pending_prompts` on a manufactured store (readings built, never hand-set candidates): an over-treated low with its nadir 24 hours and five minutes before the newest reading rebounds with no bolus into a High inside the last day, and the queue serves neither a "did you eat here?" prompt for the High nor the low's prompt; and a meal-shaped rise inside the last day whose carb bolus sits ten minutes before the cutoff raises no prompt. Run it once against a build that passes `window_days=1` to the read as well, and record that it fails there, for the right reason, in the pull request (spec scenario "Context before the day still decides a prompt inside it")
- [x] 1.3 `test_reach_counts_on_the_data_clock`, through `build_pending_prompts` on a manufactured store whose newest reading is five days before the pinned wall clock, with a sub-70 low twelve hours before that reading: the queue serves it (spec scenario "The day is counted on the data clock"). `test_grace_uses_wall_clock_not_lagging_event_time` stays, its `:373` bound compared against the new reach
- [x] 1.4 `test_an_expired_prompt_keeps_its_answer`, on a manufactured store: a low answered `carbs` through the store's own write 30 hours before the newest reading is off the queue; its `prompt_responses` row and its `low-prompt` carb entry are still in the store; the Scenario's reader, `low_prompt_answers(store, start, now)`, still returns the answer; and the Overview's low events read, `build_low_event_windows(store)`, still counts it under `answers.confirmed_rescue` (spec scenario "An expired prompt keeps its answer", both halves)
- [x] 1.5 Move every existing test whose candidates sit more than a day back inside the day, asserting the same behaviour: `IncludeAnsweredTest.test_pending_keep_priority_over_answered_at_cap`, `ExpiryAndCapTest.test_age_days_filled_relative_to_now`, `test_display_cap_keeps_the_oldest` (its candidates eight hours apart become minutes apart, still `DISPLAY_CAP + 5` of them), `test_oldest_first_ordering`; and the store recipes of `tests/test_prompt_answer_reconcile.py` (three pending prompts) and `tests/test_fetch_beside_follow_up_reconcile.py` so their prompts fall inside the last day. `tests/test_api.py`'s prompt tests, `test_wall_clock.py`, `test_first_load_under_writer.py`, `test_scenario_engine.py` and `test_low_events.py` already pass at one day and stay unchanged
- [x] 1.6 `tests/test_pending_prompts.py:27`'s import of `PROMPT_WINDOW_DAYS` and its uses (`:304`, `:373`, `:387`) follow task 2.1's names: the expiry tests and `:373` compare against `PROMPT_REACH`

## 2. The queue (`ciq_autotune/pending_prompts.py`, ADR 693)

- [x] 2.1 The asking reach: `PROMPT_WINDOW_DAYS = 7` becomes the derivation read's reach under a name that says so, and a new `PROMPT_REACH = timedelta(hours=24)` is the reach `pending_prompts` drops candidates by (`c.anchor_t < now - reach`); `pending_prompts`' and `build_pending_prompts`' `window_days` keyword becomes `reach`, defaulting to `PROMPT_REACH`. `build_pending_prompts` keeps reading `[now − 7 days, now]` for the events, `low_prompt_answers` and the carb entries whatever the reach, and passes the reach through. Called with `reach=timedelta(days=7)` it is therefore exactly today's `/api/prompts`, which task 3.1 relies on
- [x] 2.2 The module docstring's "7-day expiry" bullet, the constant comments and `build_pending_prompts`' docstring say one day on the data clock, derived from seven days, and why (ADR 693)
- [x] 2.3 `ciq_autotune/api.py`'s carb-log prompt queue comment ("derived LIVE over the last 7 days") says the queue asks for one day, derived from seven
- [x] 2.4 `CONTEXT.md` **Carb-log prompt**: "derived live over the last 7 days" becomes asked for one day after its anchor, derived live, never stored

## 3. The component library's fixtures (`scripts/gen_ui_fixtures.py`, `scripts/ui_patient.py`)

The shared wearer's history does not change. Measured on synthetic stores
materialized by `ui_patient` (ADR 693 states the numbers): its prompted lows sit
at 2025-05-23 22:35 and 2025-05-24 18:55 against a last reading of 2025-05-25
23:55, so its last day holds no prompt, and no pair of consecutive unbolused
lunches ever puts two rises inside one day.

- [x] 3.1 Every recipe answer that today comes off the queue keeps answering the anchor it answers today, so no store's `prompt_responses` change: `_answer_prompts` and `_rescue_log` pick their prompts from `build_pending_prompts(store, reach=timedelta(days=7))` on the store the client serves (task 2.1: exactly today's list) instead of `GET /api/prompts`, and still post each answer through `/api/prompts/answer`. This covers the wearer's `no` (`:461`), its Yes to the rest (`:489`), every `_wearer(answer=True)` store (`:436`), `_rises` (`:1303`-`:1307`) and the rescue-log store's three answers (`:925`). The new `wearer-prompts` store (task 3.2) holds no earlier answers and answers what Day serves
- [x] 3.2 The Day Prompts' lows come from a dedicated store, `wearer-prompts`: `_wearer(scratch, "wearer-prompts", trial=True, answer=False, days=PROMPTS_DAYS)` with `PROMPTS_DAYS = 82.875` (the pull stops at 2025-05-24 21:00, as `IC_FIRST_HOURS_DAYS` stops one part-way through a day). Measured with the logging recipe off: its last reading is 2025-05-24 20:55 and its last day holds exactly the two lows the shared wearer prompts today, 2025-05-23 22:35 and 2025-05-24 18:55, each with the readings to 20:55 its card draws. `wearer-pending` is read from it before any answer, the top-level `prompts` (the `wearer` member) after one `no`, and `wearer-answered` after the rest are answered Yes. Its person answers the prompts Day serves, not the week's list: that list reaches back a day further than the shared wearer's, to two lows the carb log leaves uncovered, and a `no` picked from it would leave the served `wearer` with two open lows. The top-level `prompts` is therefore decoupled from the shared wearer, whose own answers (task 3.1) stay as today
- [x] 3.3 The Day Prompts' rises: `ui_patient.simulate` and `materialize` take `unbolused_dinners=()` beside `unbolused`, missing the 18:00-19:45 dinner on each day named, with every plan drawn as before so a history passing neither is byte-identical. `_rises` builds `wearer-rises` with `unbolused=(81,)`, `unbolused_dinners=(81,)` and `days=82`; measured with the logging recipe off, on a scratch copy of `ui_patient` carrying the flag: last reading 2025-05-23 23:55, its last day holds two rises (onsets 2025-05-23 14:15 and 19:55) and one low (2025-05-23 22:30), the latest, which `_rises` leaves open. `UNBOLUSED_LUNCHES` gives way to these constants. If the generator, with its logging and answers, does not reproduce the counts measured in 3.2 and 3.3, stop and ask rather than move another store
- [x] 3.4 Regenerate `frontend/ui/__fixtures__/ui-fixtures.json` and `ui-allowlist.json`; `uv run python scripts/gen_ui_fixtures.py --check` green; `_require_prompts`' families and every other `_require_*` guard green unchanged. The expected diff: `day.prompts.rises-pending`, `day.prompts.rises` and `day.prompts.rises-answered` change (new anchors, peaks and readings). `prompts`, `day.prompts.wearer-pending` and `day.prompts.wearer-answered` are expected byte-identical, because `wearer-prompts` serves the same two lows with the same readings; any byte of them that moves is accounted for in the pull request. No other block moves: `overview`, `queue`, `changes`, `day.states`, `day.days`, `settings` and every `low_events` block are byte-identical, and a change in any of them is a defect in task 3.1, not a regeneration to commit. `ui-allowlist.json` is byte-identical
- [x] 3.5 The docstring paragraph on `day.prompts`, and the comments at `LOGGING_DAYS`, `PROMPTED_DAYS` (the days the person stops logging, no longer the queue's reach) and the new constants, say where the prompted events sit and why
- [x] 3.6 The Day screen's stories render the regenerated Prompts with their counts and "n / N" places unchanged: `npm run build-storybook && UI_STORY=day node scripts/ui-stories.mjs check`

## 4. The app's contract coverage (`scripts/qa_e2e_cases.py`, `frontend/ui/app/live.contract.test.mjs`)

- [ ] 4.1 A new emitted-only `QaCase`, `prompt-last-day`, over a short source span: a sub-70 low and an unbolused meal-shaped rise inside the last day, an unbolused rise with its onset 24 hours and ten minutes before the newest reading (its peak inside the day, still not asked), and a sub-70 low with its nadir about 27 hours before it. The low first planned at 24 hours and five minutes could not exist beside that rise: a rise onset at or above 250 mg/dL and a low nadir under 70 five minutes apart on one trace; the low's edge to the minute is pinned by `test_open_for_exactly_one_day`. Not part of the showcase; `gen_qa_e2e_db.py --check` stays byte-identical
- [ ] 4.2 Materialize it, run `execute_case`, and copy its complete serialized dump into literal `QaExpectation` values (AGENTS.md "Maintaining QA coverage eras"); add `prompt-last-day` to `tests/test_qa_e2e_cases.py`'s `EXPECTED_CASE_NAMES`; `test_case_prompt_last_day` green; re-measure the five budgets without raising a limit, and record them in the pull request
- [ ] 4.3 `live.contract.test.mjs`, every literal measured from the served case store, never derived:
  - delete the 'Day' test's unguarded `values(day.promptsOfKind('low'))[0].bg` (`:591`) and the showcase's `day.firstLowBg` (`:134`): at one day the showcase serves no low prompt, and that test runs only for entries with `overview`;
  - the showcase's `prompts` becomes `{ lows: 0, rises: [] }` and `pattern-correction-fold`'s likewise; the other cases carry no `prompts` expectation, as today, so their Day Prompts block does not run;
  - the `prompts` expectation gains an optional `low: { anchorT, bg }`, asserted inside the 'Day Prompts' block (`:526`) against the first served low's anchor and reading when present;
  - a `prompt-last-day` entry: `queue`, `change` and `done` (the Queue and Changes tests read them for every entry, `:318`-`:322`, `:413`, `:450`), and `prompts: { lows: 1, low: { anchorT, bg }, rises: [{ anchorT, at, bg }] }` for the low and the rise inside the day; no `overview`
- [ ] 4.4 The new case in AGENTS.md's gate list and the app-job paragraph (what it covers: the Prompts' one-day reach), and in `.github/workflows/ci.yml`'s app job, hand-listed beside the others

## 5. Records and the gate

- [ ] 5.1 The pull request body in the app's terms: the Prompts now ask about a low or a missed meal for a day after it; nothing stored changes; what the person loses (events not answered within a day are never asked about again, and fewer labels reach the analysis over time, ADR 693); why the library fixtures and the contract case moved; what to check (Day's Lows and Rises on a store with events in its last day and before it)
- [ ] 5.2 While iterating, run only what a step touches: `uv run python -m pytest tests/test_pending_prompts.py tests/test_prompt_answer_reconcile.py tests/test_fetch_beside_follow_up_reconcile.py tests/test_api.py -k "rompt or arb"`, `uv run python -m pytest tests/test_qa_e2e_cases.py -k prompt_last_day`, and one `--case prompt-last-day` contract run
- [ ] 5.3 Run the full pull-request gate from AGENTS.md ("Install, test, run") once, on the commit that will be pushed, and paste its full output into the pull request:

  ```sh
  npm ci && npm run build
  uv run python -m pytest
  node --test 'frontend/**/*.test.js'
  npm run test:ui
  uv run python scripts/smoke_app.py
  uv run python scripts/smoke_app.py --then node --test frontend/ui/app/live.contract.test.mjs frontend/app.browser.test.mjs
  uv run python scripts/smoke_app.py --case c3-trial --then node --test frontend/ui/app/live.contract.test.mjs
  uv run python scripts/smoke_app.py --case c3-ic-trial --then node --test frontend/ui/app/live.contract.test.mjs
  uv run python scripts/smoke_app.py --case pattern-correction-fold --then node --test frontend/ui/app/live.contract.test.mjs
  uv run python scripts/smoke_app.py --case basal-and-carb-ratio-lower --then node --test frontend/ui/app/live.contract.test.mjs
  uv run python scripts/smoke_app.py --case pattern-correction-collapse --then node --test frontend/ui/app/live.contract.test.mjs
  uv run python scripts/smoke_app.py --case behavioral-missed-meal --then node --test frontend/ui/app/live.contract.test.mjs
  uv run python scripts/smoke_app.py --case pattern-meal-two-causes --then node --test frontend/ui/app/live.contract.test.mjs
  uv run python scripts/smoke_app.py --case prompt-last-day --then node --test frontend/ui/app/live.contract.test.mjs
  npx --yes @fission-ai/openspec@1.14.0 validate --all --strict
  python3 scripts/check_adr_numbers.py
  python3 scripts/check_owned_identifiers.py
  python3 scripts/check_public_allowlist.py
  t=$(mktemp -d) && python3 scripts/build_public_tree.py "$t" && python3 scripts/check_public_links.py "$t" && python3 scripts/scan_public_tree.py "$t"
  uv run python scripts/gen_chart_builder_fixtures.py --check
  uv run python scripts/gen_qa_e2e_db.py --check
  uv run python scripts/gen_findings_projection_fixtures.py --check
  uv run python scripts/gen_missed_meal_comparison_fixtures.py --check
  uv run python scripts/gen_ui_fixtures.py --check
  ```
