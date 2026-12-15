## 0. Before the session

- [x] 0.1 The structure step: three structures drawn from the shipped cards (throwaway, not merged); Connor chose A, "I don't care. Maybe A." (2026-12-10)
- [ ] 0.2 Embodiment: the Overview is shipped, so the build piece runs `revise`; its before renders come from the permitted offline QA serve only (AGENTS.md) — not taken here: this piece changes no shipped screen and starts no serve; the build piece takes them

## 1. The lock entry

- [x] 1.1 `docs/design/recommendations-redesign.md`: a dated §2.5 amendment "2026-12-10 — the Overview restructured to read at a glance on a laptop (#694)": the request in #694's words, Connor's words choosing A, the rules of ADR 694, the desktop, 768–1119 px and phone structures, the states, what was measured, what it cannot fit, the votes, the must-survive list restated with each amended item marked and its old wording kept, and what the build piece must do. §1.1, §1.3 and §4.2 are not edited here
- [x] 1.2 Quote only words Connor wrote on #694 or the coordinating session relays as his

## 2. The mock

- [x] 2.1 `frontend/ui/screens/Overview/OverviewRestructure.stories.tsx` and `OverviewRestructure.css`: the shipped components composed in structure A, framed as the app frames the Overview, at 1440 × 900, 1280 × 720, 1120 × 720, 1024 × 768, 768 × 1024 and 390 × 844
- [x] 2.2 Stories with plays for 14, 30 and 90 d, choosing 30 d, No data, a window not yet read, Loading and Stale, and each vote's options until the lock; plays assert, after `document.fonts.ready`, the first screen at 1280 × 720, 1440 × 900 and 1120 × 720 (both columns end inside it), nothing wrapping, the document no taller than the frame, and the order at each band
- [x] 2.3 `npx tsc -p frontend/ui`, `npm run build-storybook` and `UI_STORY=screens-overview node scripts/ui-stories.mjs check` clean
- [x] 2.4 The slack table in `design.md`, measured on the built Storybook

## 3. The replay

- [ ] 3.1 The ui-craft cold critique: a fresh read-only reviewer given only the lock entry and the renders, reporting violations of the lock, the design-rules bans and a persona walk; its confirmed findings fixed and the plays re-run — dispatched by the coordinating session
- [x] 3.2 The renders to Connor with the two votes; his answers echoed back and applied, the options not chosen and their stories deleted, the renders re-taken — he locked layout A "as drawn" ("go for it", 2026-12-12), so the drawn defaults stand: own height and across; `Vote1Even`, `Vote2Left` and `Vote2Left768` deleted, and `Vote1Own` and `Vote2Across`, which drew the same as `A1280Window90` and `A1024`
- [x] 3.3 After "locked": the header's locked line quoting him, with the commit; the build named as #694's next piece — the header's line "Overview restructure locked 2026-12-12" at `a9de56bb`, and the entry's build-piece duties written to stand as a separate build order
- [x] 3.4 The full pull-request gate (AGENTS.md) once, on the commit that will be pushed
