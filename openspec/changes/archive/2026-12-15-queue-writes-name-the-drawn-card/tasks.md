## 0. Before

- [x] 0.1 Wait for #701 to merge. Branch each piece off a freshly fetched `origin/main` that holds it (the test "a Done after a Day write is sent on the guidance the drawn card came from", and `ANSWER_CHANGES` / `CARB_CHANGES` in `frontend/ui/app/live.js`), bring this plan's commit across from `702-plan`, and record the base SHA. Pieces ship in the order 1, 2, 3. Piece 2 needs piece 1's token on the candidate it prints from, and piece 3 needs piece 1's refusal. As built: #701 merged as dd2c0dfc, piece 1 as 1be823ab (#704); piece 2 as 0f8a0d6a (#705); piece 3 was built on piece 2's branch at 0ca3c2df and merged with origin/main at 0f8a0d6a, a merge that changed no file

## 1. Piece 1: the engine compares the drawn suggestion (ADR 702 rules 1-4, 6)

### Red first. Each test fails for the stated reason before any fix.

- [x] 1.1 `frontend/ui/app/live.test.js`, the catch-up path. The fake serves a basal Setting candidate with `state_token: 't1'` and an action at 1.10 under a labelled predecessor read, then `t2` at 1.20 under a current read. The findings read stalls, so the composed Queue read cannot land. Call `live.catchUp('queue')`, then `queueWrites.done('setting:basal_rate', 't1')`. Assert the Done sends `state_token: 't1'` verbatim. Fails today: no token is sent
- [x] 1.2 The same through `live.retryTab('queue')`
- [x] 1.3 The superseded Retry (ADR 702 rule 2-3). The fake engine refuses a Done whose token is not current with 412 `superseded_suggestion`. Make a Done with `t1` while the engine serves `t2`. It is refused and held. The Queue reads again and draws `t2`. `queueWrites.retry()` sends the Done again with `t1`, the engine refuses it outright again, the held refusal is dropped (ADR 666), and the fake records no Plan. Fails today: the Retry re-reads the guidance and sends the current read, which the fake accepts
- [x] 1.4 The burst. Two Dones on two Setting subjects, and a Snooze then a Done on one, each second write made before the first is answered. Each sends its own card's token, plus a fresh read's `analysis_generation` and `input_revision` that differ from the first write's. Both save against a fake engine that refuses a spent generation. This pins the burst requirement under the new field
- [x] 1.5 Composition (rule 4). With the guidance landed and the findings read stalled, `answers.queue.wearer.guidance` still holds the drawn `t1` candidate until the composed read lands. Fails today (`live.js:228-241`): design.md's red run printed 1.2
- [x] 1.6 Focus. `queueWrites.pin(subject, lever, token)` and `pin(subject, undefined, token)` put `state_token` in the `pinFocus` request object beside its existing fields (ADR 594's lever, ADR 528's habit target). Undo still reads `applied_at` when it is sent, so an Undo made before its Done is answered still sends the Done's acknowledgment (`surfaces/spec.md:4735`)
- [x] 1.7 Backend: the token, behaviourally, built from analyzer output (a synthetic store of N nights, never a hand-set flag or a hand-written token). Every candidate in `/api/guidance` carries a non-empty `state_token`, including a predecessor answer read with `serve_stale`, except an absent row, which carries none. Its token changes when, between two stores, any recorded field changes: a basal action's recommended value; a member start only (`member_start_mins`, which the Snooze baseline alone does not cover, design.md Fact 4); a carb-ratio block's bounds or member starts (`ic_block_provenance`); a Pattern's chosen member action. It is unchanged across a Snooze, a Done, an Undo and a Focus on any subject, and across a restart that re-warms from the derived-results file. The test asserts equal or unequal tokens and never recomputes the digest
- [x] 1.8 Backend, `tests/test_setting_done.py`, through `POST /api/plan/apply`:
  - a Done with the current token records exactly that candidate's `done_items`;
  - a Done whose token is a superseded suggestion's (the store moved by a synthetic recorded-data write between the guidance read and the Done) is refused 412 `superseded_suggestion` with its message, and records no Plan;
  - the same request sent again is refused again;
  - a Done without a token is refused 422;
  - two Dones on two subjects, each with its card's token and a fresh read's tokens, both record.

  Fails today: no token is read
- [x] 1.9 Backend, `tests/test_guidance_api.py`: a Snooze with a superseded token is refused 412 and stores no preference, and one with the current token stores its baseline. `tests/test_durable_follow_up.py`:
  - a durable and a non-durable Pattern Focus, and a habit Focus, with a superseded token are refused 412 and record nothing;
  - a pin without a token is refused 422, durable or not;
  - a habit pin whose subject has no current candidate (its habit now owned by a Pattern, `guidance.py:298-302`) is refused, not recorded against the Pattern;
  - with the current token, the Focus's decision context is the sent subject's candidate

### Build

- [x] 1.10 `ciq_autotune/guidance.py`: `state_token(candidate)` beside `baseline_for`, the SHA-256 of the canonical JSON of `{"baseline": baseline_for(candidate), "items": done_items(candidate)}`, with `items` empty for anything but a Setting with action rows. Stamp it where the guidance composes its rows, skipping absent rows. 1.7 green
- [x] 1.11 `ciq_autotune/api.py`:
  - one helper refuses 412 `superseded_suggestion` (a new entry in `_REFUSAL_MESSAGES`, "The suggestion changed since this page was read.", the detail shaped as the lifecycle's coded refusals with `follow_up_read`) when the payload's `state_token` is not the token of the candidate about to be recorded, and refuses when the sent subject has no current candidate;
  - `state_token` is required on `apply_plan_endpoint`, `set_guidance_preference_endpoint` and every `pin_focus_endpoint` request (422);
  - the helper is called inside `apply`'s and `pin`'s mutate, and in the snooze endpoint after its generation check;
  - delete the habit pin's Pattern branch (`api.py:1905-1909`), naming the invariant that makes it unreachable for a tokened pin (`guidance.py:298-302` and the refusal);
  - 1.8 and 1.9 green
- [x] 1.12 Every backend test that posts a Done, a Snooze or a pin sends the candidate's served token, through the tests' own helpers where they have them, read from `/api/guidance`
- [x] 1.13 `frontend/data.js`: `setGuidancePreference(subject, { generation, state_token, reason })`. `frontend/data.test.js`'s body test changes first
- [x] 1.14 `frontend/ui/app/live.js`:
  - the guidance flattening moves into `queue()` (rule 4);
  - `queueWrites.done(subject, token)`, `snooze(subject, token)` and `pin(subject, lever, token)` hold the token on the write;
  - `SENDS` send it verbatim, and a Retry's re-send keeps the held write's token;
  - Undo is unchanged.

  1.1-1.6 green
- [x] 1.15 `frontend/ui/queue-model.ts`: each Queue item carries its candidate's `state_token`. `QueueScreen.tsx`: the `QueueWrites` types gain the trailing token, and `liveDone`, `liveSnooze` and `livePin` pass the item's. `App.tsx` passes it through
- [x] 1.16 `QueueScreen.stories.tsx`: the `LiveQueue` fakes accept the token. One play: a Done refused 412 holds "Not saved" with Retry, the card is back in the Queue, and a Retry clears the bar with nothing saved. `npm run build-storybook`, then `UI_STORY=screens-queue node scripts/ui-stories.mjs check` and `UI_STORY=app-reads` green
- [x] 1.17 `frontend/ui/app/live.contract.test.mjs`, against the real engine. The Queue model exposes each item's token, and the test passes it on Done (the showcase and `c3-ic-trial`) and on a Focus (`pattern-meal-two-causes`'s cause, `behavioral-missed-meal`'s habit), and asserts the engine records each. Also one Done with another card's token, asserting 412 and no Plan
- [x] 1.18 Regenerate `frontend/ui/__fixtures__/ui-fixtures.json` if it keeps whole candidates, then `uv run python scripts/gen_ui_fixtures.py --check`, `uv run python scripts/gen_qa_e2e_db.py --check`, and the focused QA tests for any serialized candidate literal
- [x] 1.19 Narrowed verify:
  - `node --test frontend/ui/app/live.test.js frontend/data.test.js`;
  - `uv run python -m pytest tests/test_setting_done.py tests/test_guidance_api.py tests/test_durable_follow_up.py tests/test_read_beside_a_sync.py tests/test_api.py -q`;
  - `uv run python scripts/smoke_app.py --then node --test frontend/ui/app/live.contract.test.mjs`, then the same with `--case c3-ic-trial`, `--case pattern-meal-two-causes` and `--case behavioral-missed-meal`;
  - `npx --yes @fission-ai/openspec@1.14.0 validate --all --strict` and `python3 scripts/check_adr_numbers.py`.

  Then the full pull-request gate once, on the pushed commit. Pull-request body in the app's terms, review depth Full. Piece 1 merged as #704 with the full gate passed on its pushed commit (24 of 24, issue #702)

## 2. Piece 2: one card, one analysis (ADR 702 rule 5)

- [x] 2.1 Red first, backend, built from analyzer output. A synthetic store whose basal profile is edited at one slot inside the 30 d window, with pre-edit nights that agree: the state right after a Done is programmed. Assert that the pooled and unpooled 30 d analyses (`/api/analyze?window=30&pool=true` and `/api/analyze`) serve different `estimate.value` or `recommended` at that slot, and that the guidance candidate's action at that slot equals the pooled one. This pins design.md Fact 2 with literals from the recipe, never derived from the output at assertion time. Built as the QA case `basal-lower-after-edit` (`scripts/qa_e2e_cases.py`, literal expectations from `execute_case`): no existing case shows the disagreement. `tests/test_setting_done.py` `EditedSlotTest`, which also asserts the Done records 0.46 at 03:00
- [x] 2.2 Red first, `live.test.js`: the Queue reads `fetchAnalysis(30, { pool: true })` under its own key, and the Overview's 30 d basal still reads the unpooled `analyze`. The Queue's tab keys and `drawnKeys` name the new key, so Retry and catch-up read it again, and the Overview's keys do not. Fails today: one shared `analyze` read
- [x] 2.3 Red first, the Queue stories: the Setting card's suggested value is traced to `queue.<store>.guidance.candidates[subject=…].0.action[…].recommended`, and its current, estimate, range, count and dots to the pooled analysis the Queue holds. This uses the "every number traced" precheck
- [x] 2.4 `frontend/data.js`: `fetchAnalysis(window, { pool })`, with its `data.test.js` URL test first. `live.js`: the Queue's pooled read, and the Queue's `answers.queue.wearer.analyze` composed from it. `queue-model.ts`: `basalSetting` and `carbRatioSetting` print `suggested` from the candidate action covering the card's block start, and the stale `§4.2` comment at `queue-model.ts:307-309` changes. 2.2 and 2.3 green
- [x] 2.5 `scripts/gen_ui_fixtures.py`: the Queue store reads the pooled analysis (`gen_ui_fixtures.py:1515`). Regenerate, then `--check`. `live.contract.test.mjs`'s Queue literals: unchanged, or updated with the reason (pooled) named in the commit. They are unchanged; the new case adds its own, and every Done case asserts the printed suggestion is the value the Plan records. The Queue's trimmed analysis no longer carries `recommended`, so the card cannot read the analysis's suggestion. Warm roster: no change, since the pooled read is already warmed (`api.py:2028`). Its comment at `api.py:2031` ("The Queue's analysis, and the Overview's at 30 days") becomes the Overview's only, and the pooled entry's names the Queue. `_RECORDED_DATA_RESULTS` needs no change (the key starts `analyze`)
- [x] 2.6 The lock, `docs/design/recommendations-redesign.md`. These locked sentences change, read as built:
  - §4.2 entry 10 (SettingCard), the Fields sentence "`analyze.basal[slot].current, recommended, estimate.value, estimate.lo, hi, days, evidence.night_roster[].delivered_rate`; `analyze.ic_blocks[].current_values, recommended, estimate.value, lo, hi, evidence.counted_runs[].true_ic` and its length (ADR 523)." `recommended` moves to `guidance.candidates[].action[].recommended` at the block start, and `analyze` is named as the pooled 30 d analysis;
  - §4.2 entry 11 (EvidenceChart), the Fields sentence "`analyze.basal[slot].evidence.night_roster`; `analyze.ic_blocks[].evidence.counted_runs[].true_ic`.", named as the pooled 30 d analysis.

  Then one dated §2.5 line records the change as a correctness fix (#702, ADR 702 rule 5): the card's suggestion is the value a Done records, and the card reads one analysis, the one the suggestion is built from. No earlier amendment and no locked header line is edited. QueueRow's setting state (entry 7) prints the same `SettingData` and names no field, so its sentences do not change
- [x] 2.7 Narrowed verify:
  - `node --test frontend/ui/app/live.test.js frontend/data.test.js`;
  - the backend file of 2.1;
  - `UI_STORY=screens-queue`;
  - the showcase, `c3-ic-trial` and `basal-and-carb-ratio-lower` contract cases.

  Then the full gate once, on the pushed commit. Before and after renders of the Queue's Setting card per ui-craft `revise`

## 3. Piece 3: Day writes refresh the Queue and Changes

- [x] 3.1 Red first, `live.test.js`: after each of `DAY_WRITES` (`live.test.js:1729`), showing the Queue again reads `guidance`, `findings`, `focus` and the Queue's pooled analysis once more and recomposes the Queue; showing Changes again reads the roster once more. Neither is read by the write itself, and Changes keeps drawing its answer until its read lands. Saved and refused, the seven keys each read once more on show (`live.test.js`, "after … the Queue and Changes read again when next shown"); a failed read keeps the tab drawn, marked, with Retry, and a held refusal's bar
- [x] 3.2 Invert #701's "a Done after a Day write is sent on the guidance the drawn card came from". It becomes "a Done after a Day write names the drawn card's token, and the Queue reads again when next shown", asserting `state_token: 't1'` on the Done and the new read on show. `overviewReadsAfter`'s counts are unchanged. As built on `movingEngine`, whose drawn token is `tA`: the Done sends `tA` beside the fresh read's `gB`, is refused, and records nothing
- [x] 3.3 `live.js`: `ANSWER_CHANGES` and `CARB_CHANGES` gain `queue`, `findings`, `guidance`, `focus`, the Queue's pooled-analysis key, `changes` and `trials`. The comment at `live.js:54-61` says why it is now safe (ADR 702). 3.1 and 3.2 green. As one list, `DAY_FOLLOW_UP`, ending both
- [x] 3.4 This change's surfaces delta supersedes `openspec/changes/overview-low-events-card/specs/surfaces/spec.md`'s sentence "A Day write SHALL NOT make the Queue send a Setting write on guidance other than the one its drawn card came from". If that change is archived first, this delta MODIFIES the archived requirement instead. Archived first: the delta MODIFIES "The Overview shows the low events card for its window"
- [x] 3.5 Narrowed verify: `node --test frontend/ui/app/live.test.js`, then the full gate once, on the pushed commit
- [x] 3.6 Review round 1, red first in `live.test.js`:
  - only the newest read of an answer draws it or marks it behind: the Queue's composed read and its parts, Changes, each Overview card's window and the outcomes, the navigator and each month, so a read begun before a Day write, a Queue write or a Retry lands behind the read made since;
  - a Prompt answer also reads again a month still being read;
  - a Carb log write reads the Prompts again, saved or refused;
  - the showcase's browser smoke and contract test run one after the other, the smoke first, as two `node --test` runs (`ci.yml`, AGENTS.md): the contract test's Day write would otherwise recompute under the smoke
- [x] 3.7 Review round 2, red first in `live.test.js`, one mechanism in `once` rather than a gate in each read:
  - each read is a `run`, which reads, and a `land`, which draws and marks; only the newest read of a key lands. A superseded read, served or failed, lands nothing and hands its callers the newest read of its key, beginning one if that has been forgotten too, so a tab whose first read was superseded settles only with the read made since (the Queue, the Overview, a month), and nothing is saved from it;
  - only the newest read's failure forgets its answer: an older read failing after a newer one landed leaves the tab current;
  - the behind mark is the newest read's: an older current read landing after a newer labelled one leaves the Overview and the Queue stale;
  - a Queue read with no case file to read clears the Queue's behind mark;
  - a Restore's case file is merged only while no Queue read has begun since it began (replaced in 3.8);
  - a composed read draws the newest read of each part: the Queue composes again when Changes reads the roster again during its read, and Changes reads again when the Queue's Retry reads the roster again during its read; the sync status a Retry read since stands

- [x] 3.8 Review round 3, red first in `live.test.js`:
  - a Restore's case file is merged while the Queue holds none for that Pattern, so a Restore answered before its case file draws it (3.7's gate dropped it);
  - the Queue takes its parts' read numbers as it begins them, so a roster read again by Changes before the Queue's slowest part lands has it composed again; Changes reads one part and keeps its check once it lands;
  - a composed read is marked from any earlier answer it drew, the roster among them, so Changes' or the Queue's reading the roster again current leaves the other marked, and that tab's catch-up reads it again;
  - a composed read superseded before its case files or active change reads none;
  - a superseded read whose newer read failed begins a read of its forgotten key, and its tab settles only with it; the newest-only guard on forgetting a failed read is gone, since a superseded failure never reaches it;
  - the Queue's re-run is the plain read, so a read superseded by a Queue write's never composes with that write's held roster

- [x] 3.9 Review round 4, red first in `live.test.js`: a Queue read whose part is read again while still in flight awaits its parts again before its case files, so it reads them once; the spec says a composed read superseded before it reads its case files or active change reads none

## 4. Close

- [x] 4.1 After piece 3 merges: archive the change and roll its deltas into `openspec/specs/` in the one documentation-only pull request
