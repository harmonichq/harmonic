# Lock Settings' Sign out for a signed-in person (#534)

## Why

Harmonic can now sign a person in through an identity provider (#534, ADR 534).
A browser signed in that way needs no API token, yet the locked Settings screen
still shows it the Token field and its Save, and nothing on screen signs it out:
the only way is to type the sign-out address. Settings is a locked screen
(`docs/design/recommendations-redesign.md`, "Settings screen locked
2026-10-13"), and a new state on it reopens the lock (ui-craft: a new state
amends the structure first). So this change writes the state into the lock doc
as a draft amendment and mocks it in the component library on a served variant.
The coordinating session, holding the operator's delegation for #534, records
the lock once its cold critique and the renders pass. The build, the second half
of piece 4, then serves the fact and puts the state on the running app.

## What changes

- **The structure, in the lock doc.** A dated §2.5 amendment, "2026-11-28 —
  Sign out for a signed-in browser (#534)", headed as a draft awaiting the lock.
  It states the signed-in state, the control and where it sits, what it does,
  what shows before the engine answers, the one served fact, the word, and the
  Settings must-survive list mapped to stories. §1.1's and §1.3's Settings rows
  and §4.2's Button and ListRow items cite it. §1.5 gains its **Sign out** row
  with the build, not here: the shipped Glossary page is generated from §1.5 and
  lists only the terms the app prints, so the word is admitted to the stories
  ahead of its row, as the 2026-10-25 amendment did for the insulin cards.
- **The mock, in the component library.** `SettingsScreen` reads one new fact
  through the settings model (`signedIn`), the way it reads the sync status, and
  draws Sign out in the Token field's place when it is true: on the root, and in
  Loading, Unavailable and Stale from the status already held. Sign out sends the
  page to `/auth/sign-out` through a navigation hook (`go`), the browser's own
  navigation when absent.
- **One served variant.** The synced status with `signed_in: true`, added in
  `frontend/ui/served-variants.ts` under its own store name, and joined to the
  story check's fixtures so its served paths resolve.
- **The allowlist.** "Sign out" joins the generator's Settings labels; the
  regenerated allowlist gains "sign" and "out". `ui-fixtures.json` is unchanged:
  the served Glossary does not move.
- **No shipped behaviour moves.** The engine serves no `signed_in` yet, so the
  running app reads it as absent and shows the Token field as before.

## Not in this change

- Serving `signed_in` on `/api/status`, reading it through the one client and
  the live adapter, the screen's live state, the contract test, the server
  test, §1.5's row, and the README sentence (the build, `tasks.md` §2).
- A designed signed-out page: the sign-out route's answer stays as shipped.
- Any change to sign-in itself (ADR 534, `2026-11-27-sign-in`).

## Risk contract

- **Must prevent:** the Token field shown to a signed-in person; Sign out shown
  to a person who is not signed in; a primary on the signed-in root; Sign out
  sending the page anywhere but `/auth/sign-out`; the app deciding "signed in"
  from anything but the served boolean (a cookie, a missing token, a refusal);
  the Token field flashing on a visit of a browser whose held status says signed
  in; a change to the served Glossary before the build prints the word; any
  existing Settings story or play changed or failing.
- **Evidence owed, this change:** `Screens/Settings` `SignedInPhone` and
  `SignedInDesktop`, whose play Tabs to Sign out, presses it with Enter and with
  Space, and asserts each sends the page to exactly `/auth/sign-out`, with no
  Token field and no primary; `SignedInLoadingPhone`,
  `SignedInUnavailableDesktop` and `SignedInStalePhone` for the held answer;
  every `Token*` story unchanged and passing; `npm run test:ui` green; the
  computed styles of Sign out beside Save, read in the browser; renders of the
  signed-in, Token and held-answer stories for the cold critique.
- **Evidence owed, the build:** a server test that `/api/status` serves
  `signed_in` true for a request a session admitted and false for one the token
  admitted and on a server without sign-in; a contract test that the live
  adapter carries it to the screen model; a test that a refused status read
  drops a held signed-in answer and that the drop is remembered, and that an
  unreachable server leaves it; the browser smoke unchanged.
