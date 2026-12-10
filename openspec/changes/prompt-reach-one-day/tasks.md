## 1. Tests first (`tests/test_pending_prompts.py`)

- [ ] 1.1 A test that fails first: through `pending_prompts`, a low candidate anchored exactly 24 hours before `now` is served and one 24 hours and one minute before is not; replaces `test_older_than_window_is_dropped_silently`'s and `test_expiry_still_drops_old_answered`'s week-old anchor with the day's edge
- [ ] 1.2 A test that fails first against a read narrowed to one day, through `build_pending_prompts` on a manufactured store (readings built, never hand-set candidates): an over-treated low with its nadir 24 hours and five minutes before the newest reading rebounds with no bolus into a High inside the last day, and the queue serves neither a "did you eat here?" prompt for the High nor the low's prompt; and a meal-shaped rise inside the last day whose carb bolus sits ten minutes before the cutoff raises no prompt. Run it once against a build that passes `window_days=1` to the read as well, and record that it fails there, for the right reason, in the pull request
- [ ] 1.3 A test that a low answered `carbs` 30 hours before the newest reading is off the queue while its `prompt_responses` row and its `low-prompt` carb entry are still in the store
- [ ] 1.4 Move every existing test whose candidates sit more than a day back inside the day, asserting the same behaviour: `IncludeAnsweredTest.test_pending_keep_priority_over_answered_at_cap`, `ExpiryAndCapTest.test_age_days_filled_relative_to_now`, `test_display_cap_keeps_the_oldest` (its candidates eight hours apart become minutes apart, still `DISPLAY_CAP + 5` of them), `test_oldest_first_ordering`; and the store recipes of `tests/test_prompt_answer_reconcile.py` (three pending prompts) and `tests/test_fetch_beside_follow_up_reconcile.py` so their prompts fall inside the last day. `tests/test_api.py`'s prompt tests, `test_wall_clock.py`, `test_first_load_under_writer.py`, `test_scenario_engine.py` and `test_low_events.py` already pass at one day and stay unchanged

## 2. The queue (`ciq_autotune/pending_prompts.py`, ADR 693)

- [ ] 2.1 The asking reach: `PROMPT_WINDOW_DAYS = 7` becomes the derivation read's reach under a name that says so, and a new `PROMPT_REACH = timedelta(hours=24)` is the reach `pending_prompts` drops candidates by (`c.anchor_t < now - reach`); `pending_prompts`' `window_days` keyword becomes `reach`. `build_pending_prompts` keeps reading `[now − 7 days, now]` for the events, `low_prompt_answers` and the carb entries, and passes the reach through
- [ ] 2.2 The module docstring's "7-day expiry" bullet, the constant comments and `build_pending_prompts`' docstring say one day on the data clock, derived from seven days, and why (ADR 693)
- [ ] 2.3 `ciq_autotune/api.py`'s carb-log prompt queue comment ("derived LIVE over the last 7 days") says the queue asks for one day, derived from seven
- [ ] 2.4 `CONTEXT.md` **Carb-log prompt**: "derived live over the last 7 days" becomes asked for one day after its anchor, derived live, never stored

## 3. The component library's fixtures (`scripts/gen_ui_fixtures.py`)

- [ ] 3.1 Move the Day Prompts recipe so `_require_prompts`' families hold unchanged at one day: `wearer-pending`, `wearer`, `wearer-answered` serve 2, 1, 0 unanswered lows and no rise; `rises-pending`, `rises`, `rises-answered` serve 2, 1, 0 rises beside one low. The prompted lows and the two unbolused meals must sit inside the last day of the store each list is read from. Move only what the Prompts read; if holding the families needs the shared wearer's history changed anywhere but its Prompts' stores, stop and ask
- [ ] 3.2 The `wearer-rescue-log` store keeps its three answers (Yes, No, Not sure on the oldest unlogged lows): answer each by its anchor through `/api/prompts/answer` under `clock_at` a time inside that low's own day, rather than reading them off the queue at the last reading, so `_require_low_events` holds unchanged. `PROMPTED_DAYS`' comment says what it now means (the days the person stops logging), not the queue's reach
- [ ] 3.3 The docstring paragraph on `day.prompts` and the comments at `LOGGING_DAYS`, `PROMPTED_DAYS` and `UNBOLUSED_LUNCHES` say where the prompted events now sit
- [ ] 3.4 Regenerate `frontend/ui/__fixtures__/ui-fixtures.json` and `ui-allowlist.json`; list every changed path in the pull request and account for each one as the moved recipe's; `uv run python scripts/gen_ui_fixtures.py --check` green; every other `_require_*` guard green unchanged
- [ ] 3.5 The Day screen's stories render the regenerated Prompts with their counts and "n / N" places unchanged: `npm run build-storybook && UI_STORY=day node scripts/ui-stories.mjs check`

## 4. The app's contract coverage (`scripts/qa_e2e_cases.py`, `frontend/ui/app/live.contract.test.mjs`)

- [ ] 4.1 A new emitted-only `QaCase`, `prompt-last-day`, over a short source span: a sub-70 low and an unbolused meal-shaped rise inside the last day, a sub-70 low with its nadir 24 hours and five minutes before the newest reading, and an unbolused rise with its onset 24 hours and ten minutes before it. Not part of the showcase; `gen_qa_e2e_db.py --check` stays byte-identical
- [ ] 4.2 Materialize it, run `execute_case`, and copy its complete serialized dump into literal `QaExpectation` values (AGENTS.md "Maintaining QA coverage eras"); `test_case_prompt_last_day` green; re-measure the five budgets without raising a limit, and record them in the pull request
- [ ] 4.3 `live.contract.test.mjs`: a `prompt-last-day` entry whose `prompts` are one low and the one rise inside the day, with its served anchor, peak time and peak as literals; the showcase's `prompts` becomes `{ lows: 0, rises: [] }` and `pattern-correction-fold`'s likewise, each re-measured from a served case store, never derived; the showcase's `day.firstLowBg` moves to the new case's entry (the showcase serves no low prompt), or goes if the new entry already asserts the low's reading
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
