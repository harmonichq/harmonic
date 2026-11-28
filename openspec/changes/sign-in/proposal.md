# Harmonic signs people in through an identity provider

## Why

Opening Harmonic off the home network means pasting one shared token into
Settings. Connor, 2026-10-14: "I'm not a fan of just having to paste in a shared
token. We need some kind of authentication." On 2026-11-27 he settled how:
password sign-in, "we should ABSOLUTELY NOT try to build our own auth. We need to
consume something proven off the shelf", "potentially SAAS ready", self-hosted
now. Piece 1 of #534 proved in CI that the Authlib library completes a real
password sign-in against Authelia (`docs/research/sign-in-provider.md`, "Observed
in CI").

## What changes

- A server configured with an identity provider signs a person in through it over
  OpenID Connect and keeps them signed in with a session cookie. Harmonic never
  sees, stores or checks a password.
- With sign-in configured, a page load without a session goes to the provider, and
  a data request without a session or the token is refused, naming where to sign
  in.
- A server reachable from elsewhere must have sign-in or a token. The shared token
  stays as an optional credential for scripts.
- A server with no provider configured behaves exactly as it does today.
- When a session lapses while the app is open, the app sends the person to sign in
  and brings them back to the tab they were on.
- The README and the compose file say how to turn sign-in on, with Authelia as the
  worked example.
- The CI check from piece 1 signs in to Harmonic itself, and its throwaway app is
  deleted.

Not in this change: the home lab's Authelia (piece 3 of #534); a Sign out control
in Settings, and removing the token field for a signed-in person (piece 4). No
screen gains or loses anything here.

## Risk contract

- **Must prevent:** a data endpoint answering a caller with neither a valid
  session nor the token while sign-in or a token is configured; a server starting
  off loopback with neither; a session accepted that this server did not issue; a
  cookie-authenticated write accepted from another site; a redirect after sign-in
  to another site; a password, token, client secret or session key in a log, a
  response or the repository; any hand-written password hashing, token signature
  check or session signing.
- **Must recover:** a session key file that is missing is created; one that is
  unreadable, empty or shorter than 32 bytes stops the server from starting, naming
  the file.
- **Accepted failure:** the identity provider is unreachable, so nobody can sign in
  until it returns; requests carrying the token still answer. Signing out ends
  Harmonic's session and not the provider's when the provider lists no
  end-session endpoint, so the next sign-in may not ask for the password. A
  session cannot be revoked before it expires except by replacing the session
  key, which signs everyone out.
- **Unsupported:** a provider that authenticates people other than the wearer for
  this client (who may sign in is the provider's policy, not Harmonic's); more
  than one Harmonic account; sign-in on a server whose public address is plain
  HTTP off loopback.
- **Evidence owed:** tests through the HTTP routes for each must-prevent line the
  server can produce; the CI check completing a real sign-in to Harmonic through
  Authelia and reading a data endpoint with the session, and the tampered callback
  refused; a test that an unconfigured server answers as before; a test of the
  app's client that a refusal naming sign-in navigates there with the current path,
  and that a refusal without it does not.

## Impact

- `ciq_autotune/api.py`, `ciq_autotune/config.py`, a new sign-in module, the `api`
  extra's dependencies, the `sign-in` CI job and `tests/sign_in/`.
- The app's one client (`frontend/data.js`), `README.md`, `docker-compose.yml`.
- The `http-api` and `surfaces` capabilities.
