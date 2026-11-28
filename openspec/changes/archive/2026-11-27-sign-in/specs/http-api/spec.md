## MODIFIED Requirements

### Requirement: Data endpoints are gated by one optional static bearer token; the app shell is not

Every data endpoint SHALL depend on one caller check. The check SHALL pass a
request that carries a session this server issued, when sign-in is configured, and
SHALL pass a request whose `Authorization` header equals `Bearer <token>` exactly,
compared in constant time, when a token is configured. With either configured, any
other request SHALL be answered 401. **With neither configured the API is open**,
which the server SHALL allow only on a loopback bind: `serve` SHALL refuse to start
on any other address with neither sign-in nor a token, from its flags or the
environment. The liveness endpoint is ungated. The app's built assets load
unauthenticated. The app shell loads unauthenticated unless sign-in is configured.
A server with sign-in or a token SHALL publish no generated API schema or
documentation pages. The token is a single shared secret for scripts; there are no
accounts, roles or scopes.

#### Scenario: Data endpoints are gated by one optional static bearer token; the app shell is not

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

#### Scenario: A non-loopback bind with no token is refused

- **WHEN** `serve` is started on a non-loopback address with no token and no sign-in
- **THEN** it exits with an error naming `HARMONIC_API_TOKEN` and the sign-in
  settings, and never binds

#### Scenario: A loopback bind may run open

- **WHEN** `serve` is started on a loopback address with no token and no sign-in
- **THEN** it binds, and the data endpoints and generated documentation answer
  without a credential

#### Scenario: A token gates the data and removes the generated documentation

- **WHEN** a server with a token and no sign-in receives a data request without
  that exact token
- **THEN** it answers 401, and its schema and documentation paths answer 404

#### Scenario: A session or the token passes the check

- **GIVEN** a server with sign-in and a token configured
- **WHEN** a data request carries a session this server issued, or the exact token
- **THEN** it is answered
- **AND** a request with neither, with an expired session, or with a session
  signed by another key is answered 401

## ADDED Requirements

### Requirement: A configured server signs people in through an OpenID Connect provider

When an issuer, a client id, a client secret and the server's public address are
all configured, the server SHALL sign people in through that issuer by the OpenID
Connect authorization code flow with PKCE, using a maintained library for the
protocol and for the session's signature. It SHALL implement no password check,
token signature check or session signing of its own. It SHALL refuse to start when
only some of the four are configured, naming what is missing. With none configured
it SHALL serve no sign-in route and behave as a server without sign-in.

A sign-in SHALL end with a session cookie that is HttpOnly, SameSite Lax, and
Secure when the public address is HTTPS, holding the signed-in subject and no
token. The session SHALL expire after a fixed lifetime. A callback whose state does
not match the request that started it SHALL be refused without a session.

After signing in, the person SHALL be returned to the place they asked for only
when its path is one of the server's named page paths, its query kept; any other
target SHALL be replaced by `/`. The server SHALL request the scope `openid` and no
other.

Signing out SHALL end the session. It SHALL then send the person to the provider's
end-session endpoint when the provider's discovery document lists one.

#### Scenario: A page load without a session goes to sign in

- **GIVEN** a server with sign-in configured
- **WHEN** a page path is requested without a session
- **THEN** it is redirected to the sign-in route, which redirects to the provider
- **AND** after the provider's sign-in the person lands on the page they asked for

#### Scenario: A tampered callback is refused

- **WHEN** the callback is requested with a state that does not match
- **THEN** it answers an error, sets no session, and a data request still answers 401

#### Scenario: A return address on another site is not followed

- **WHEN** sign-in is started asking to return to an absolute address, to `//x`, to
  `/\x`, or to a path that is not a named page
- **THEN** the person lands on `/` after signing in

#### Scenario: A partial configuration refuses to start

- **WHEN** the server is started with an issuer and no client secret
- **THEN** it exits with an error naming the missing setting

#### Scenario: A server without sign-in is unchanged

- **WHEN** a server with no sign-in configured is asked for the sign-in route
- **THEN** it answers 404, and every other path answers as it did

### Requirement: A cookie-authenticated write from another site is refused

A request that changes state and is authenticated only by the session cookie SHALL
be answered 403 unless its `Origin` header equals the server's configured public
address. A request authenticated by the token SHALL not be subject to this check.

#### Scenario: A write from another site is refused

- **GIVEN** a signed-in session
- **WHEN** a POST arrives carrying the session cookie and another site's `Origin`,
  or no `Origin`
- **THEN** it is answered 403 and writes nothing
- **AND** the same POST with the server's own `Origin` is answered

### Requirement: The sign-in routes are named routes of the closed set

The sign-in, callback and sign-out routes SHALL be `/auth/sign-in`,
`/auth/callback` and `/auth/sign-out`, named routes beside the page paths, served
only when sign-in is configured. Any other non-API path SHALL still answer 404.

#### Scenario: Only the named sign-in routes exist

- **GIVEN** a server with sign-in configured
- **WHEN** a path beneath `/auth/` that is not one of the three is requested
- **THEN** it answers 404

### Requirement: A refusal on a server with sign-in names where to sign in

On a server with sign-in configured, the 401 answer to a data request SHALL carry
a structured detail with the code `sign_in_required`, a sentence, and the path of
the sign-in route as `sign_in`. On
a server without sign-in the 401 answer SHALL be as it was.

#### Scenario: The refusal names the sign-in route

- **GIVEN** a server with sign-in configured
- **WHEN** a data request arrives with no session and no token
- **THEN** the 401 answer's detail carries the sign-in route's path

#### Scenario: A token-only server's refusal is unchanged

- **GIVEN** a server with a token and no sign-in
- **WHEN** a data request arrives without the token
- **THEN** the 401 answer's detail is the sentence it was, with no sign-in path
