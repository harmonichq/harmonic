# Design: Settings' Sign out for a signed-in person (#534)

The decisions below were settled by the coordinating session on 2026-11-28
under the operator's delegation for #534. The lock doc's §2.5 amendment of that
date states them as the screen's rules; these records say why.

## ADR 534 — Sign out takes the Token field's place, as a secondary button

**Decision.** For a signed-in browser, the place under the Settings root list
that holds the Token field and its Save holds one Button of the secondary role
(§4.1: 32 px, outlined neutral), labelled "Sign out", spanning the column as
Save does, 32 px under the root list. Signed in, the root has no primary.

**Why.** The Token field exists for one job, letting a browser that cannot read
anything in; a signed-in browser has no use for it, and the one access action it
has is to leave. Putting Sign out in that place keeps one access control on the
screen and adds no row, group or route. It is not a primary because leaving is
not the screen's main action: a filled control would invite the press the
person least often wants, and §2.3 ban 5 allows at most one primary, not at
least one. The secondary role is the one non-primary role Settings already
draws (Tandem Source's Update), so the screen keeps one size per role.

**Cost.** Sign out is not Save's sibling in size: Save is the primary role (50
px, 17 px type, filled), Sign out the secondary (32 px, 13 px type, outlined).
They share the left edge, the column width, the padding, the weight and the
radius; the top differs because the Token row and its foot gap are gone.

**No confirmation.** Signing out loses nothing stored and is undone by signing
in again; a confirmation would be a sentence (§2.3 ban 1) guarding a reversible
step.

## ADR 534 — The app reads one served boolean and re-derives nothing

**Decision.** `/api/status` serves `signed_in`, true only when a sign-in session
admitted the request. A request that carries a valid session is signed in whether
or not it also carries the token: a browser that kept an old token and then signed
in is a signed-in browser. A request with the token and no valid session is not.
The status route asks the sign-in module the one question the caller check
already asks it, and adds no second check. The settings model reads it (`signedIn`) from the status
answer the screen already reads for the sync state, and only `true` counts:
absent or false draws the Token field.

**Why.** Only the server knows how it admitted a request: the session cookie is
HttpOnly, and a browser holding no token may be signed in or may simply be
refused. Deriving "signed in" in the app from a missing token, a cookie or a
refusal would be a second copy of the caller check (ADR 534, one caller check)
and would be wrong on the edges (a token kept in a signed-in browser). The
status read is the read Settings already waits on, it is per request and not
cached, so it carries a per-caller fact without a shared result holding one.
Absent reads as not signed in, so an engine before the build, or a server
without sign-in, shows Settings exactly as locked.

## ADR 534 — Before the engine answers, the status the app holds decides

**Decision.** In Loading, Unavailable and Stale, Settings reads the status the
app already holds: if it says signed in, Sign out shows; if nothing is held, or
what is held does not say so, the Token field shows. A refused status read is
itself the engine's answer: from then on the held status says not signed in,
and that is remembered across visits until a status read says signed in again.
Any other failure (the server unreachable, a timeout, a 5xx) leaves what is
held as it is.

**Why.** The app keeps its last answers between visits (`memory.js`), so a
signed-in person's held status says so from the first frame. Drawing the Token
field until the status lands would flash it on every visit to a person who
never needs it. With nothing held the app cannot know, and the Token field is
the locked default, the control a refused browser needs. A held answer that has
gone stale because the session lapsed is corrected by the refusal itself: the
one client follows a refusal naming the sign-in route to sign in (ADR 534, the
app follows a refusal to sign in), so a lapsed browser does not sit on Sign out.

**Consequences.** A session that lapses on a sign-in server shows the Token
field for the moment before the client sends the page to sign in, and again on
the first visit after signing back in, until the status read lands.

## ADR 534 — The signed-out answer stays as shipped

**Decision.** Sign out sends the whole page to `/auth/sign-out`. What answers it
is the route as shipped: it ends Harmonic's session, then goes to the provider's
end-session page when the provider lists one, and otherwise answers "Signed
out." in plain text. This change designs no signed-out page.

**Why.** The route is outside the app: after signing out the browser holds no
session, so it can read nothing the app would draw, and a designed page would be
a new surface with its own lock. The plain answer is honest and enough, and
signing in again is a page load away. A whole-page navigation, not a fetch, is
what lets the provider's end-session redirect run in the browser.
