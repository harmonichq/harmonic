# Design — Harmonic signs people in through an identity provider

The provider comparison, the choice of Authelia and what a real sign-in observed
are in `docs/research/sign-in-provider.md`. These records settle what the build
would otherwise decide.

## ADR 534 — Harmonic is an OpenID Connect relying party, in the app, through Authlib

**Context.** Connor, 2026-11-27: "we should ABSOLUTELY NOT try to build our own
auth. We need to consume something proven off the shelf", "potentially SAAS
ready", "self-hosted now", and of the product: "Pick something standard that I can
self-host. i don't care." Piece 1 proved Authlib 1.9.10 against Authelia 4.39.28.

**Decision.** The server speaks standard OpenID Connect to whatever issuer it is
configured with, through Authlib's Starlette client registered from the issuer's
discovery document, with the authorization code flow and PKCE S256. Authelia is the
provider the project documents and tests against. Nothing in Harmonic names
Authelia: no header names, no provider paths.

**The interface.** Three routes, served only when sign-in is configured:
`/auth/sign-in`, `/auth/callback` and `/auth/sign-out`. The sign-in route takes one
optional query parameter, `next`, the place to return to. The callback address a
provider registers is the public address followed by `/auth/callback`. Harmonic
requests the scope `openid` and nothing more: it keeps only the subject. A refused
data request on a server with sign-in answers 401 with the detail
`{"code": "sign_in_required", "message": <a sentence>, "sign_in": "/auth/sign-in"}`.
The sign-in module's own interface is what the app factory needs to mount those
routes and the session, and one question the caller check asks it: does this
request carry a session.

**Alternatives.** Authentication at the proxy (Caddy `forward_auth`) leaves
Harmonic trusting a provider's own header names and its port reachable only through
the proxy; changing provider then means changing the proxy. Tokens held in the
browser are what RFC 10017 advises against.

**Consequences.** A hosted provider replaces Authelia by configuration. Authlib and
itsdangerous join the `api` extra; the core stays stdlib-only.

## ADR 534 — Sign-in is optional and configured by environment

**Decision.** Four settings turn sign-in on, resolved in the one configuration
seam beside the others: `HARMONIC_OIDC_ISSUER`, `HARMONIC_OIDC_CLIENT_ID`,
`HARMONIC_OIDC_CLIENT_SECRET` and `HARMONIC_PUBLIC_URL` (the address people open,
which fixes the callback address and the allowed `Origin`). All four or none: a
partial set refuses to start, naming what is missing. They have no `CIQ_*`
spelling, being new. A private certificate authority is trusted the standard way,
through `SSL_CERT_FILE`, which the HTTP client already honours; Harmonic adds no
setting for it.

**Consequences.** A server with none of the four is byte-for-byte today's server:
no sign-in route, no session middleware, the shell unauthenticated.

## ADR 534 — The session is a signed cookie holding the subject, and its key lives beside the database

**Decision.** Starlette's `SessionMiddleware` signs the session cookie with
itsdangerous. The session holds the provider's subject and the time it was issued,
and no access, ID or refresh token: Harmonic calls no provider API after sign-in,
so it keeps none. The cookie is HttpOnly, SameSite Lax, Secure when the public
address is HTTPS, and expires after 14 days. Its signing key is a file,
`session.key`, beside the credential key in the data directory, created with mode
0600 on first start. A key file that is empty or shorter than 32 bytes is
malformed, and the server refuses to start, naming it. Replacing the file signs
everyone out.

**Alternatives.** A server-side session store would allow revoking one session. It
is a table and a sweep for one user who can replace the key instead.

**Consequences.** A stolen cookie is good until it expires. The accepted-failure
line in the proposal says so.

## ADR 534 — One caller check: a session or the token

**Decision.** The one dependency every data endpoint already takes becomes the
caller check. It passes a valid session when sign-in is configured, and the exact
token when a token is configured. The off-loopback start rule and the
generated-documentation rule read "sign-in or a token" where they read "a token".
The token keeps its constant-time comparison. No endpoint gains a second check.

**Consequences.** The shared token stays for scripts and for installs without a
provider. With sign-in on, a browser needs no token.

## ADR 534 — Who may sign in is the provider's decision

**Context.** A sign-in returned a subject that is a random identifier minted in the
provider's storage: the same after a restart, different after its storage was
wiped. The username is not in the ID token.

**Decision.** Harmonic accepts any subject its configured issuer authenticates for
its client. It keeps no list of allowed people. Restricting the client to the
wearer is the provider's policy, and the deployment guidance says so.

**Alternatives.** Pinning the subject in Harmonic's configuration locks the wearer
out whenever the provider's storage is rebuilt.

**Consequences.** A provider that lets other people use this client lets them read
the wearer's record. The proposal names that as unsupported.

## ADR 534 — Writes from another site are refused by their Origin

**Decision.** A state-changing request authenticated only by the cookie must carry
an `Origin` equal to the configured public address, or it is answered 403. A
request carrying the token is exempt: another site cannot attach that header.
SameSite Lax already keeps the cookie off cross-site POSTs in current browsers;
the Origin check is the server's own.

**Alternatives.** A double-submit token needs the app to fetch and echo a value on
every write, for the same protection.

## ADR 534 — After sign-in the person returns only to a named page

**Context.** The risk contract forbids a redirect after sign-in to another site.
A check that a target merely starts with `/` passes `//host` and `/\host`, which
browsers read as another site.

**Decision.** The `next` value is honoured only when its path is exactly one of
the server's named page paths, the same closed set the shell is served at; its
query is kept. Anything else, an absolute address, `//host`, `/\host`, an API
path, an unknown path, becomes `/`. The rule is membership in that set, never a
test of the string's shape.

**Consequences.** The route tests name three refused targets: an absolute URL,
`//x` and `/\x`.

## ADR 534 — The app follows a refusal to sign in

**Context.** A page load without a session is redirected by the server. A session
that lapses while the app is open is met by the app's next read instead, which a
redirect cannot help: a fetch cannot follow a redirect to another origin's login
page.

**Decision.** The server's 401 on a server with sign-in carries the sign-in
route's path in its structured detail. The app's one client, on such an answer,
navigates the whole page to that path with the current path and query as the
place to return to. It reads the path from the answer and never builds it, and
navigates at most once per page load, and only when the served path is exactly
`/auth/sign-in`. A 401 with no sign-in path
is handled as today, so a token-only server still shows its token message.

**Consequences.** One place in the one client; no screen changes. A write that was
refused is not replayed after sign-in.

## ADR 534 — Signing out ends Harmonic's session, and the provider's where it offers a way

**Context.** Authelia lists no end-session endpoint. Its own sign-out is a POST to
a path of its own.

**Decision.** The sign-out route clears the session. It then redirects to the
issuer's end-session endpoint when discovery lists one, and otherwise answers a
plain "Signed out." in text, as the missing-build answer is plain text. It calls
no provider-specific path.

**Consequences.** With Authelia, signing out of Harmonic leaves Authelia's own
session alive, so opening Harmonic again signs in without a password until
Authelia's session ends. A designed signed-out page and a Sign out control belong
to the Settings piece.

## ADR 534 — The sign-in check in CI signs in to Harmonic, and the throwaway app goes

**Decision.** The `sign-in` job from piece 1 starts Harmonic over the synthetic QA
store with `--no-fetch`, configured against the job's Authelia, in place of the
throwaway relying party, which is deleted. It fails unless a sign-in ends with a
data endpoint answering the session, and unless the tampered callback is refused.
Harmonic trusts the job's certificate authority through `SSL_CERT_FILE` alone, so
that claim is run, whichever HTTP client the library uses.
It runs when the sign-in module, the caller check's file, the configuration seam, the command line, the dependency manifest or its lock, its own files or the workflow change, and on pushes to main.

**Consequences.** This is the one place a real provider meets the real server
before a deployment. The unit tests use a stub provider and prove the server's own
rules.
