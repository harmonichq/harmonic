## 0. Before the session

- [ ] 0.1 Piece 2's read is merged on `main`, and this branch is rebased onto it; its served field names replace "piece 2's route" in every later task
- [ ] 0.2 Embodiment: the Overview is shipped, so piece 3 runs `revise`; "before" renders come from the permitted offline QA serve only (AGENTS.md), never `harmonic serve` without `--no-fetch` and `--token ''`

## 1. The structure (no pixels)

- [ ] 1.1 `docs/design/recommendations-redesign.md`: a dated §2.5 amendment "<date> — Low events for the Overview (#692)" recording the request, rules 1–6 of ADR 692, the states, the placement on today's page, the words admitted to the library card ahead of their §1.5 rows, the §1.5 rows piece 3 adds, the open items, and the must-survive items piece 3 adds to the 2026-10-26 #634 list; §4.2 entry 31 with its states, served fields, desktop and phone placement, "Nothing to act on"; the §4 count sentence. §1.1, §1.3 and §1.5 are not edited here
- [ ] 1.2 Put the session's open questions to Connor in one numbered round (placement, the tallies' labels, the change's direction, and every open item in design.md), echo his answers back as a numbered list, and record each as a default or a decision
- [ ] 1.3 Quote only words Connor wrote on #692 or the pull request, or that the coordinating session relays as his verbatim words

## 2. The fixtures

- [ ] 2.1 `scripts/gen_ui_fixtures.py`: piece 2's read served for each Overview store; a store for each state no existing store serves (no Lows, a window the Carb log never watched, no previous data), through a `scripts/ui_patient.py` `materialize` keyword whose default leaves every existing store byte-identical; a `_require_low_events` guard for each state; the card's plain words in `OVERVIEW_LABELS`
- [ ] 2.2 Regenerate `frontend/ui/__fixtures__/ui-fixtures.json` and `ui-allowlist.json`; `uv run python scripts/gen_ui_fixtures.py --check` green; every existing `_require_*` guard green

## 3. The component

- [ ] 3.1 `frontend/ui/overview-model.ts`: one selector for the card (null when not read, 'none' for no data, otherwise a `Sourced` value for every printed number); the change against the previous window a formula over the two printed counts
- [ ] 3.2 The card under `frontend/ui/components/<Name>/` (tsx, css, stories), in the library's idiom (InsulinSummaryCard, MealSizeCard), tokens only from `frontend/ui/tokens.css`; if the change takes a direction, its row in `frontend/ui/direction.ts` and §4.2 Delta's table
- [ ] 3.3 Stories, each with a play, at 390 and at the desktop width its placement sets: Populated, No Lows, Not watched, No previous, No data, Loading (design.md); plays assert each printed number's source, that no Pre-empted low is drawn inside the Low count, and that no percentage or rate is printed
- [ ] 3.4 `npm run test:ui` clean for every new story (`UI_STORY=<name>` while iterating)
- [ ] 3.5 The ui-craft cold critique: a fresh read-only reviewer given only the lock doc (with this change's amendment) and the rendered stories, reporting violations of the lock, the design-rules bans and a persona walk; its confirmed findings fixed and the prechecks re-run before 4.1

## 4. The replay

- [ ] 4.1 Render every story at both frames from synthetic fixtures and attach the renders to the pull request, which names every default and open item and asks Connor to replay and say "locked"
- [ ] 4.2 After "locked" (in revise): the header's locked line quoting him, with the commit; any default he changed, applied and re-rendered; piece 3 named as the build on #692
- [ ] 4.3 The full pull-request gate (AGENTS.md) once, on the commit that will be pushed
