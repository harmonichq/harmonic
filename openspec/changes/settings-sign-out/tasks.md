## 1. The lock (this change)

- [x] 1.1 `docs/design/recommendations-redesign.md`: the §2.5 amendment "2026-11-28 — Sign out for a signed-in browser (#534)", headed as a draft awaiting the lock, with the must-survive list mapped to stories; §1.1's and §1.3's Settings rows, §4.2's Button item and the ListRow item's Token paragraph citing it. No header status line until the lock is recorded
- [x] 1.2 `frontend/ui/settings-model.ts`: `signedIn(sync)`, true only for a served `signed_in: true`
- [x] 1.3 `frontend/ui/screens/Settings/SettingsScreen.tsx` and `.css`: Sign out, a secondary Button, in the Token field's place on the root and in Loading, Unavailable and Stale when `signedIn`; `go`, the navigation hook, the browser's own navigation when absent
- [x] 1.4 `frontend/ui/served-variants.ts`: the `synced-signed-in` status store; `scripts/ui-stories.mjs` joins status variants to the fixtures it checks against
- [x] 1.5 Stories `SignedInPhone` and `SignedInDesktop` (play: Tab to Sign out, Enter and Space each send the page to exactly `/auth/sign-out`; no Token field, no primary), `SignedInLoadingPhone`, `SignedInUnavailableDesktop`, `SignedInStalePhone`; every `Token*` story unchanged and passing
- [x] 1.6 `scripts/gen_ui_fixtures.py`: "Sign out" in the Settings labels; `ui-allowlist.json` regenerated, `ui-fixtures.json` unchanged; `--check` green
- [x] 1.7 Sign out's and Save's computed styles read in the browser; renders of the signed-in, Token and held-answer stories for the cold critique
- [x] 1.8 The cold critique's confirmed findings fixed; the lock recorded in the words the coordinating session gives: the amendment's draft line replaced, the header's Settings line extended, `mockups/INDEX.md` if it lists Settings (the repository has none)

## 2. The build (piece 4's second half)

- [x] 2.1 `/api/status` serves `signed_in`: true when the request carries a valid session, with or without the token, false for a token-only request and on a server without sign-in; computed per request, never held in a shared cached result
- [x] 2.2 A server test of 2.1 for each of the four callers (a session, a session beside the token, the token alone, a server without sign-in)
- [x] 2.3 The one client (`frontend/data.js`) and the live adapter (`frontend/ui/app/live.js`) carry `signed_in` into `answers.status.ok`, and the app passes the navigation the screen uses; the held status in memory carries it across visits
- [x] 2.4 The screen's live state: a signed-in browser sees Sign out, on the root and before its status lands when one is held
- [x] 2.5 The contract test (`frontend/ui/app/live.contract.test.mjs`) asserts the Settings model reads the served fact
- [x] 2.6 §1.5 gains **Sign out** — "End this browser's sign-in to Harmonic." — and the fixtures are regenerated, so Settings · Glossary lists it
- [x] 2.7 `README.md`'s sign-in subsection: one sentence that Settings shows Sign out to a signed-in browser
- [ ] 2.8 The adapter drops a held signed-in answer when the status read is refused, and remembers that; any other failure leaves it
