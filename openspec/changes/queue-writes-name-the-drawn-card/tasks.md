## 0. Before

- [ ] 0.1 Branch off a freshly fetched `origin/main` that holds #701's merge (the test "a Done after a Day write is sent on the guidance the drawn card came from" and `ANSWER_CHANGES` / `CARB_CHANGES` in `frontend/ui/app/live.js`); bring this plan's commit across from `702-plan`; record the base SHA
- [ ] 0.2 Get the operator's answer to design.md open question 1 before task group 3's card change (3.4); every other task holds under either answer

## 1. Red first (each fails for the stated reason before any fix)

- [ ] 1.1 `frontend/ui/app/live.test.js`, the catch-up path: the fake serves a basal Setting candidate with `state_token: 't1'` and an `action` at 1.10 under a labelled predecessor read, then `t2` at 1.20 under a current one; the findings read stalls so the composed Queue read cannot land; `live.catchUp('queue')`, then a Done pressed with the drawn card's token. Assert the Done sends `state_token: 't1'`. Fails today: no token is sent, and the generation sent is the new read's
- [ ] 1.2 The same through `live.retryTab('queue')`
- [ ] 1.3 The Day-write path, for each of `DAY_WRITES` (`live.test.js:1729`): a Done after the write carries `state_token: 't1'` while the Queue still draws `t1`. Fails today: no token is sent
- [ ] 1.4 The burst: two Dones on two Setting subjects, and a Snooze then a Done on one, the second pressed before the first is answered. Each sends its own card's token and a fresh read's `analysis_generation` and `input_revision`, different from the first's; both save against a fake engine that refuses a spent generation. Then a Retry after a refusal sends the token of the card the composed Queue draws when Retry is pressed. This pins rule 3 and the burst requirement
- [ ] 1.5 Composition: with the guidance landed and the findings read stalled, `answers.queue.wearer.guidance` is still the drawn one (`t1`, 1.10) until the composed read lands. Fails today (`live.js:228-241`): the red run in design.md printed 1.2
- [ ] 1.6 `frontend/ui/app/live.contract.test.mjs`, against the engine: for each store the contract test serves with a Setting card (the showcase, `c3-ic-trial`, `basal-and-carb-ratio-lower`), the card's printed suggested value equals the `recommended` of the candidate action a Done records at the card's block start. Record whether it fails, and on which store; that answers design.md Fact 2's theory
- [ ] 1.7 Backend, `tests/test_setting_done.py`, through `POST /api/plan/apply` on a synthetic store built from N nights (never a hand-set flag): a Done with the current candidate's `state_token` records exactly that candidate's `done_items`; a Done whose token is another suggestion's (the store moved by a synthetic sync between the guidance read and the Done) is refused 409 `stale_source` and records no Plan; a Done without a token is refused 422; two Dones on two subjects, each on its own card's token and a fresh read's tokens, both record. Fails today: no token is read
- [ ] 1.8 Backend, `tests/test_guidance_api.py`: a Snooze with a superseded token is refused 409 and stores no preference; with the current one it stores the baseline the token digests. `tests/test_durable_follow_up.py`: a durable Pattern Focus and a durable habit Focus with a superseded token are refused and record nothing. The habit Focus compares against the habit's own candidate, even where the Pattern's candidate supplies its decision context
- [ ] 1.9 Backend: every guidance candidate, current and predecessor (`serve_stale`), carries `state_token`, equal to the digest of `baseline_for(candidate)`, and it is unchanged by a Snooze, a Done, an Undo and a Focus on any subject (follow-up writes)

## 2. The engine (ADR 702 rules 1-2)

- [ ] 2.1 `ciq_autotune/guidance.py`: `state_token(candidate)` beside `baseline_for`, the SHA-256 of `baseline_for`'s canonical JSON (sorted keys, no whitespace); stamped on every candidate where the guidance composes its rows. 1.9 green
- [ ] 2.2 `ciq_autotune/api.py`: one helper that, given the current source and the payload, refuses `stale_source` when the sent subject's current candidate's `state_token` differs from the payload's. `durable_request(..., creation=True)` requires `state_token`; the snooze endpoint requires it beside `generation`. Called from `apply_plan_endpoint`'s `apply`, `pin_focus_endpoint`'s `pin` (durable only), and `set_guidance_preference_endpoint`. 1.7 and 1.8 green
- [ ] 2.3 Update every backend test that posts a Done, a Snooze or a durable pin to send the candidate's token, through the tests' own helpers where they have them; no test hand-writes a token
- [ ] 2.4 `uv run python -m pytest tests/test_setting_done.py tests/test_guidance_api.py tests/test_durable_follow_up.py tests/test_read_beside_a_sync.py tests/test_api.py -q` green

## 3. The app (ADR 702 rules 3-6)

- [ ] 3.1 `frontend/data.js`: `setGuidancePreference(subject, { generation, state_token, reason })` sends the token; `frontend/data.test.js`'s snooze body test updated first
- [ ] 3.2 `frontend/ui/app/live.js`: the flattening of the guidance moves from `guidance()` into `queue()`'s composition (rule 4); `queueWrites.done`, `snooze` and `pin` take the drawn token and hold it on the write; `SENDS` send it verbatim beside the fresh read's tokens they send today; a Retry's re-send takes each held write's token from the composed Queue when Retry is pressed; Undo takes `applied_at` from the composed Queue when the write is made. 1.1-1.5 green
- [ ] 3.3 `frontend/ui/queue-model.ts`: each Queue item carries its candidate's `state_token`; `frontend/ui/screens/Queue/QueueScreen.tsx`: `liveDone`, `liveSnooze` and `livePin` pass it; the `writes` prop types gain the argument; `App.tsx` passes it through
- [ ] 3.4 Gated on open question 1. If yes: `basalSetting` and `carbRatioSetting` print `suggested` from the candidate action covering the card's block start, traced to `queue.<store>.guidance.candidates[subject=…].0.action[…].recommended`; the lock's §4.2 entry gets a dated line naming the new source; nothing else on the card moves. 1.6 green. If no: record the answer in design.md and keep 1.6 as a pinned equality on the stores it holds for
- [ ] 3.5 `QueueScreen.stories.tsx`: the `LiveQueue` fakes accept the token; a play on the Not saved story asserts a refused Done is held and the card redraws, and a Retry play asserts the re-send. `npm run build-storybook && UI_STORY=screens-queue node scripts/ui-stories.mjs check` and `UI_STORY=app-reads` green
- [ ] 3.6 `uv run python scripts/gen_ui_fixtures.py` if the fixtures keep whole candidates, then `--check`; `uv run python scripts/gen_qa_e2e_db.py --check`; the focused QA tests for any serialized candidate literal that gains the token

## 4. Day writes refresh the Queue and Changes (#701's hold lifted)

- [ ] 4.1 Red first in `live.test.js`: after each of `DAY_WRITES`, showing the Queue again reads `guidance`, `findings` and `focus` once more and recomposes the Queue; showing Changes again reads the roster once more; neither is read by the write itself; Changes keeps drawing its answer until its read lands
- [ ] 4.2 Invert #701's "a Done after a Day write is sent on the guidance the drawn card came from": it becomes "a Done after a Day write names the drawn card's token, and the Queue reads again when next shown", asserting `state_token: 't1'` on the Done and the new read on show. `overviewReadsAfter`'s counts are unchanged
- [ ] 4.3 `live.js`: `ANSWER_CHANGES` and `CARB_CHANGES` gain `queue`, `findings`, `guidance`, `focus`, `changes` and `trials`; the comment at `live.js:54-61` says why it is now safe (ADR 702). 4.1 and 4.2 green
- [ ] 4.4 `openspec/changes/overview-low-events-card/specs/surfaces/spec.md`'s last sentence ("A Day write SHALL NOT make the Queue send a Setting write on guidance other than the one its drawn card came from") is superseded by this change's requirement; if that change is archived first, this change's delta MODIFIES the archived requirement instead

## 5. Verify and ship

- [ ] 5.1 Narrowed while iterating: `node --test frontend/ui/app/live.test.js frontend/data.test.js`; the backend files in 2.4; `UI_STORY=screens-queue`; one contract case: `uv run python scripts/smoke_app.py --then node --test frontend/ui/app/live.contract.test.mjs` and `--case c3-ic-trial`
- [ ] 5.2 `npx --yes @fission-ai/openspec@1.14.0 validate --all --strict` and `python3 scripts/check_adr_numbers.py`
- [ ] 5.3 The full pull-request gate in AGENTS.md once, on the commit that will be pushed
- [ ] 5.4 The pull-request body in the app's terms: what a Done, a Snooze and a Focus now refuse, what the person sees when one is refused, and that a Prompt answer or a Carb log write now refreshes the Queue and Changes. Review depth Full
