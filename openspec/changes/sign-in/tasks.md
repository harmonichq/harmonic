# Tasks — Harmonic signs people in through an identity provider

- [ ] 1. Resolve the sign-in configuration in the one configuration seam, and refuse to start with a partial one (ADR 534 "configured by environment").
- [ ] 2. Sign in, call back and sign out through Authlib, with the session in a signed cookie and its key beside the database (ADR 534 "the session").
- [ ] 3. One caller check gates every data endpoint: a valid session or the token (ADR 534 "one caller check").
- [ ] 4. Refuse a cookie-authenticated write from another site (ADR 534 "writes from another site").
- [ ] 5. With sign-in configured, send a page load without a session to sign in, and return there afterwards, only ever to a named page (ADR 534 "returns only to a named page").
- [ ] 6. Start off loopback only with sign-in or a token, and publish generated API documentation only with neither.
- [ ] 7. Tests through the HTTP routes for every must-prevent line, and one that an unconfigured server answers as before.
- [ ] 8. Point the `sign-in` CI job at Harmonic itself: a real sign-in through Authelia, a data endpoint read with the session, the tampered callback refused; delete the throwaway relying party.
- [ ] 9. Update `AGENTS.md` (layout, the gate, the dependency note) and the module docstring that says there is no login.
- [ ] 10. A refused data request on a server with sign-in names the sign-in route in its answer, and the app's one client follows it, keeping the current path (ADR 534 "the app follows a refusal to sign in").
- [ ] 11. The README's Deployment section and the compose file's comments say how to turn sign-in on, with Authelia as the worked example and what it requires (HTTPS, a real name, a client restricted to the wearer).
