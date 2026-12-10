## 0. Before the session

- [x] 0.1 Piece 2 (`overview-low-events-read`) is merged on `main`, and this branch is rebased onto it; the session starts no earlier
- [ ] 0.2 Embodiment: the Overview is shipped, so piece 3 runs `revise`; "before" renders come from the permitted offline QA serve only (AGENTS.md), never `harmonic serve` without `--no-fetch` and `--token ''` — not taken: another worker's full gate held the machine's serves throughout, and this piece changes no shipped screen (the placement is shown as a mock on today's Overview in the library; piece 4 takes the before renders when it changes the screen)

## 1. The structure (no pixels)

- [x] 1.1 `docs/design/recommendations-redesign.md`: a dated §2.5 amendment "<date> — Low events for the Overview (#692)" recording the request, rules 1–6 of ADR 692, the states, the placement on today's page, the words admitted to the library card ahead of their §1.5 rows, the §1.5 rows piece 3 adds, Connor's answers to the open items, and the must-survive items piece 3 adds to the 2026-10-26 #634 list; §4.2 entry 31 with its states, served fields, desktop and phone placement, "Nothing to act on"; the §4 count sentence. §1.1, §1.3 and §1.5 are not edited here
- [x] 1.2 Put the session's open questions to Connor in one numbered round (placement, the tallies' labels, the change's direction, how the carb-logged Lows print, and how a partly recorded previous window shows), echo his answers back as a numbered list, and record each as a default or a decision
- [x] 1.3 Quote only words Connor wrote on #692 or the pull request, or that the coordinating session relays as his verbatim words

## 2. The fixtures

- [x] 2.1 `scripts/gen_ui_fixtures.py`, only for states piece 2's four stores leave unserved: a partly recorded previous window (first check `wearer-focus-maturing` at 30 days) and zero Lows (first check `wearer-first-day`); serve the read for an existing store that holds the state, and build a store only where none does, through a `scripts/ui_patient.py` `materialize` keyword whose default leaves every existing store byte-identical; extend piece 2's `_require_low_events` with each state, never redefining it; the card's plain words in `OVERVIEW_LABELS`
- [x] 2.2 Regenerate `frontend/ui/__fixtures__/ui-fixtures.json` and `ui-allowlist.json`; the fixtures' diff is only the added `low_events` blocks; `uv run python scripts/gen_ui_fixtures.py --check` green; every existing `_require_*` guard green without change

## 3. The component

- [x] 3.1 `frontend/ui/overview-model.ts`: one selector for the card (null when not read, 'none' for a null `window`, otherwise a `Sourced` value for every printed number); the change `lows − previous.lows` over the two printed counts, drawn only for a fully recorded previous window; the coverage `observed_days` of `window.data_days`
- [x] 3.2 The card under `frontend/ui/components/<Name>/` (tsx, css, stories), in the library's idiom (InsulinSummaryCard, MealSizeCard), tokens only from `frontend/ui/tokens.css`; if the change takes a direction, its row in `frontend/ui/direction.ts` and §4.2 Delta's table
- [x] 3.3 Stories, each with a play, at 390 and at the desktop width its placement sets, each on the store design.md names: Populated (`wearer-rescue-log`), Not watched (`wearer`), Previous partly recorded, No previous Lows (`wearer-first-days`), No Lows, No data (`wearer-unsynced`), Loading; plays assert each printed number's source, that the carb-logged Lows are printed, that no Pre-empted low is drawn inside the Low count, that no percentage, rate or remainder is printed, and that no change is drawn against a null or partly recorded previous window as like for like
- [x] 3.4 `npm run test:ui` clean for every new story (`UI_STORY=<name>` while iterating)
- [x] 3.5 The ui-craft cold critique: a fresh read-only reviewer given only the lock doc (with this change's amendment) and the rendered stories, reporting violations of the lock, the design-rules bans and a persona walk; its confirmed findings fixed and the prechecks re-run before 4.1 — run by the coordinating session's reviewer; its one blocker, Carbs eaten's population worded as distinct Lows, fixed in 6ff1bcf3, its notes in 03d1ad8d, and the card's stories re-run

## 4. The replay

- [x] 4.1 Render every story at both frames from synthetic fixtures and attach the renders to the pull request, which names every default and open item and asks Connor to replay and say "locked" — the renders were put to Connor through the coordinating session, which replayed them with him
- [x] 4.2 After "locked" (in revise): the header's locked line quoting him, with the commit; any default he changed, applied and re-rendered; piece 3 named as the build on #692 — "lock it and build it" (2026-12-10), at `a3efa3b6`; his votes and "Drop the row" applied and re-rendered; the header names #692's next piece as the build
- [ ] 4.3 The full pull-request gate (AGENTS.md) once, on the commit that will be pushed
