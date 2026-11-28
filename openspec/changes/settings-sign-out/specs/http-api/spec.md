## ADDED Requirements

### Requirement: The status read says whether a sign-in session admitted the request

The status read (`GET /api/status`) SHALL serve `signed_in`, a boolean that is
true only when the request carries a session this server issued, whether or not
it also carries the token, and false when it carries only the token or the server
has no sign-in configured. It SHALL be
computed for each request and SHALL NOT be held in any result shared between
callers. Every other field of the status read SHALL be served as before.

#### Scenario: A session's request is signed in

- **GIVEN** a server with sign-in configured and a signed-in session
- **WHEN** the status read is requested with that session and no token
- **THEN** it answers `signed_in` true

#### Scenario: A session beside a token is signed in

- **GIVEN** a server with sign-in and a token configured, and a signed-in session
- **WHEN** the status read is requested with that session and the token
- **THEN** it answers `signed_in` true

#### Scenario: A token's request is not signed in

- **GIVEN** a server started with a token
- **WHEN** the status read is requested with the token and no session
- **THEN** it answers `signed_in` false

#### Scenario: A server without sign-in serves false

- **GIVEN** a server with no sign-in configured
- **WHEN** the status read is answered
- **THEN** it answers `signed_in` false and every other field as before
