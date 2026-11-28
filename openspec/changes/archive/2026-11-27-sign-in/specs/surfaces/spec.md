## ADDED Requirements

### Requirement: The app sends the person to sign in when the server asks

When any read or write is refused with an answer naming a sign-in route, the app's
one client SHALL navigate the browser to that route, asking to return to the path
and query the person was on. It SHALL do so at most once per page load, and SHALL
navigate only when the served path is exactly `/auth/sign-in`. A refusal that names no sign-in
route SHALL be handled as it was. No screen SHALL gain or lose an element.

#### Scenario: A lapsed session returns the person to their tab

- **GIVEN** the app open on the Day tab, on a server with sign-in, whose session
  has expired
- **WHEN** the app's next read is refused naming the sign-in route
- **THEN** the browser goes to that route asking to return to the Day tab's path

#### Scenario: A refusal without a sign-in route does not navigate

- **GIVEN** a server with a token and no sign-in
- **WHEN** a read is refused
- **THEN** the app shows what it showed before this change, and does not navigate
