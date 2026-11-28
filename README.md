# Harmonic

Local, **advisory** tuning from your own pump data. No Tidepool, no Nightscout,
no central service — a self-hostable pipeline that pulls your pump history into a
local SQLite file, tunes **basal and I:C**, and surfaces **behavioral
coaching** from it. It never queues, stages or ranks a correction-factor change.

**Current compatibility:** Harmonic imports data from Tandem Source™ for Tandem
pumps using Control-IQ® technology. Harmonic may support other pump systems in
the future.

Harmonic is an independent project. It is not affiliated with, endorsed by,
sponsored by, or supported by Tandem Diabetes Care, Inc. Control-IQ® and Tandem
Source™ are trademarks of Tandem Diabetes Care, Inc.

> ⚠️ **Not medical advice.** This is a personal analysis tool. It only ever
> *suggests* numbers and never changes anything on your pump. Every estimate is
> shown with its uncertainty and the evidence behind it, gated by nothing but
> your and your clinician's judgment. Talk to your clinician before changing any
> pump setting. The responsibility for any change is yours.

Design decisions and planning live in [GitHub issues](https://github.com/harmonichq/harmonic/issues), not a static roadmap doc.

## How it works

Control-IQ already adjusts your basal every 5 minutes. The trick this tool uses
is to **read off what it actually delivered** during *clean windows* — stretches
where no meal/correction bolus is still acting, glucose is in range and flat,
basal isn't suspended, and you're clear of site changes, suspensions, and
exercise. Over enough clean windows, the **median** delivered basal by
time-of-day approximates your true basal need. (Median, not mean: its clean
delivery is right-skewed — it adds corrective basal when glucose runs
high-but-in-range, a tail from its activity, not baseline need.) Each half-hour
slot is confidence-gated: thin slots get no suggestion rather than a guess.

"No bolus still acting" needs insulin-on-board, but Tandem Source has no dense
IOB feed — so the tool reconstructs **bolus** IOB from the bolus log with a
standard exponential insulin-activity curve (tunable peak / DIA).

Tandem Source tags every basal record with its source (`Profile` vs `Algorithm`
vs `Temp` vs `Suspended`), which is what makes it possible to separate Control-IQ's
algorithm activity from your programmed profile.

**The wider model (v0.1).** Every analyzer funnels into one versioned
`AnalysisResult`; the CLI prints it and the HTTP API serves it as JSON (same
contract, two renderers). On top of basal:

- **The correction factor (ISF)** is neither estimated nor tuned: no passive
  method identifies it under Control-IQ (ADR 564). Harmonic reads your programmed
  and dose-stamped ISF, and follows a pump edit to it as a Trial that shows what
  followed and advises nothing.
- **I:C + carb counting** is one engine over post-meal correction burden: a
  *systematic* excess implies a tighter ratio, while a *high-variance* burden
  flags inconsistent carb counting instead.
- **Behavioral detectors** flag not-pre-bolusing, correction-stacking, and
  unannounced meals — an extensible registry contributors can add to.

Nothing is blanked: thin data shows a **wide confidence interval and its `n`**,
not a gap. I:C measurements use the full requested analysis window; the I:C setting
epoch drives caveats and settling, while basal setting epochs keep
per-slot basal measurement cuts so a basal edit does not starve unrelated slots. Settings
history is reconstructed forward-only by snapshotting and diffing pump settings
each fetch (Tandem emits no settings-change event).

## Install

Uses [uv](https://docs.astral.sh/uv/). The core (store + model + CLI) is
stdlib-only; live `fetch` needs the optional `sync` extra and the HTTP API needs
the `api` extra.

```sh
uv sync --extra sync --extra api
npm ci && npm run build
```

## Configure

Live fetch authenticates against Tandem Source. Copy the example env file and
fill in your credentials:

```sh
cp .env.example .env
$EDITOR .env   # TCONNECT_EMAIL, TCONNECT_PASSWORD, TCONNECT_REGION, TIMEZONE_NAME
```

`.env` is gitignored — credentials never get committed. `TIMEZONE_NAME` must
match the timezone your **pump** is set to; it defines the wall clock every
record is bucketed by (a basal profile is a wall-clock schedule).

## Workflow

```sh
# 1. Pull pump history into the local store (also snapshots current settings).
uv run harmonic fetch --days 120

# 2. Run the full model — basal, I:C, and behavioral — over one result.
uv run harmonic analyze                 # human-readable text
uv run harmonic analyze --json          # the AnalysisResult as JSON

# 3. Serve the same result over HTTP and the web UI. A token is optional on
#    localhost and required anywhere else (HARMONIC_API_TOKEN or --token); the UI
#    then expects it pasted into its Settings page. Starts an hourly background
#    fetch loop too.
uv run harmonic serve                   # web UI at http://127.0.0.1:8765/
uv run harmonic serve --host 0.0.0.0 --port 8765 --token secret

# Basal-only views are still here:
uv run harmonic basal                   # just the basal suggestion table
uv run harmonic backtest                # score basal on held-out days
uv run harmonic report --plot           # markdown advisory + why-plot
```

The most-used routes are GET `/api/analyze`, GET/POST
`/api/credentials`, GET `/api/status`, GET `/api/pump-settings`, GET
`/api/report`, and GET `/api/health`, plus the UI at `/` and its tabs'
paths (`/changes`, `/overview`, `/day`, `/settings`).
They are a small sample. The server registers roughly seventy routes, about half
of them data endpoints — the Diagnose findings queue, event comparisons,
scenarios, the Plan draft and its history, the Trial roster
(`/api/verify/trials`), outcomes, the watched change, the carb log, prompts, focus, the timeline, the model view and more — and the rest the static files the UI loads. The complete list is
browsable at `/api/docs` (FastAPI's Swagger UI) on a server running without a
token; a server with a token does not publish it.

`fetch` is idempotent: re-pulling an overlapping window merges rather than
duplicates, so you can run it repeatedly. Windows longer than 31 days are split
into 31-day requests automatically (t:connect rejects longer ones). Each fetch
also appends a settings snapshot, which is how ISF/I:C history accumulates over
time.

The database defaults to `tconnect-data/ciq.db`, inside the gitignored data
folder. The pump serial number in the raw CGM feed is intentionally **not**
stored.

## Deployment (Docker)

Run the server (API + web UI on one port) as a container, for single-user
self-hosting. The image is a pinned `python:3.12-slim-bookworm` (not Alpine —
musl makes `cryptography` painful to build) and carries no Node: a Node 22 build
stage compiles the SPA, then the runtime copies only `frontend/dist`. One volume at `/app/tconnect-data/` holds the SQLite database
and the Fernet key together, and the entrypoint refuses to start without
`TIMEZONE_NAME`.

```sh
# Set your pump's timezone in docker-compose.yml (TIMEZONE_NAME), put
# HARMONIC_API_TOKEN=<any long random string> in a .env beside it, then:
docker compose up -d            # pull the published image + start in background
docker compose logs -f          # watch startup / the hourly fetch loop
```

The web UI is then at `http://localhost:8765/#token=<token>`, which the browser
remembers after the first visit. By default compose runs the
image CI publishes to `ghcr.io/harmonichq/harmonic:latest` on every merge
to `main`, so updating is just `docker compose pull && docker compose up -d`. To
build from a local checkout instead, uncomment `build: .` in the compose file.

**`TIMEZONE_NAME` is required** and must match your pump's timezone — it sets
the wall clock every record is bucketed by. The container exits immediately if
it is unset (fail-fast beats a silent "data won't update").

**Credentials.** Two ways to seed your Tandem login:

- Set `TCONNECT_EMAIL` / `TCONNECT_PASSWORD` / `TCONNECT_REGION` in the compose
  file. On first run they seed the encrypted credentials table; after that,
  editing them has no effect (credentials resolve DB-first).
- Or leave them unset and POST to `/api/credentials` once the server is up. The
  fetch loop records an error to `/api/status` and keeps serving until credentials
  exist — no restart needed.

**Sign-in or a token is required anywhere but localhost.** One check gates all
three dozen or so data endpoints — not just the handful listed above, but
everything the UI reads: your glucose history, your insulin delivery, your pump
settings and every suggestion derived from them. It passes a signed-in session
or `HARMONIC_API_TOKEN`. The server refuses to start on a non-loopback address
with neither, and a container always binds one, so an existing install that has
neither must add one before updating. The token stays for scripts either way.

**Signing in through an identity provider.** Harmonic can sign you in through
any OpenID Connect provider, so a browser needs no token: opening Harmonic
without a session sends you to the provider's sign-in page and back to the tab
you asked for. Harmonic never sees your password, and keeps only who signed in
and when, in a cookie that lasts 14 days. Set all four, or none:

| Setting | What it is |
| --- | --- |
| `HARMONIC_OIDC_ISSUER` | the provider's issuer address, e.g. `https://auth.example.com` |
| `HARMONIC_OIDC_CLIENT_ID` | the client id you register for Harmonic at the provider |
| `HARMONIC_OIDC_CLIENT_SECRET` | that client's secret |
| `HARMONIC_PUBLIC_URL` | the address you open Harmonic at, alone, e.g. `https://harmonic.example.com`: no path, query or fragment |

Register the client with the redirect address `HARMONIC_PUBLIC_URL` followed by
`/auth/callback`, the authorization code grant with PKCE (`S256`), the
`client_secret_basic` client authentication, and the scope `openid`. A server
with only some of the four, or a public address with a path or that is not
`http` or `https`, refuses to start,
naming the setting. Sign-in needs Python 3.11 or newer and the `api` extra (the
published image has both); without them a server with sign-in configured refuses
to start, saying so. The session
is signed with `session.key`, made on first start beside `secret.key` on the
volume; replacing it signs everyone out. If the provider's certificate comes
from your own certificate authority, point `SSL_CERT_FILE` at a bundle holding
it (it replaces the default bundle, so include the public roots if anything else
needs them).

[Authelia](https://www.authelia.com) is the provider this project documents
and tests against. It needs HTTPS and a real dotted name (not `localhost`), so
put both behind your reverse proxy with a certificate. In its
`identity_providers.oidc.clients`, give Harmonic a client like this, with the
secret's digest from `authelia crypto hash generate pbkdf2 --variant sha512`:

```yaml
- client_id: harmonic
  client_name: Harmonic
  client_secret: '$pbkdf2-sha512$...'   # the digest, never the plain secret
  authorization_policy: harmonic-wearer  # a policy that admits the wearer alone
  require_pkce: true
  pkce_challenge_method: S256
  redirect_uris: ['https://harmonic.example.com/auth/callback']
  scopes: ['openid']
  grant_types: ['authorization_code']
  response_types: ['code']
  token_endpoint_auth_method: client_secret_basic
```

**Who may sign in is the provider's decision.** Harmonic admits anyone the
provider signs in for this client, so restrict the client to the wearer. In
Authelia, that is the policy the client above names, beside `clients`:

```yaml
authorization_policies:
  harmonic-wearer:
    default_policy: deny
    rules:
      - policy: two_factor
        subject: 'user:wearer'   # the wearer's Authelia username
```

Anyone else the provider lets through can read the wearer's record. One
Harmonic serves one wearer.

**Signing out.** A signed-in browser's Settings shows Sign out in place of the
Token field. `/auth/sign-out` always ends Harmonic's session, even while the
provider cannot be reached. Authelia lists no
end-session endpoint, so its own session stays alive: opening Harmonic again
signs you straight back in, without the password, until Authelia's session ends.
Sign out of Authelia itself to require the password again. With a provider that
lists an end-session endpoint, Harmonic sends you there after ending its own
session. A session cannot be ended early on its own: replacing `session.key`
ends every session. While the provider is unreachable, nobody can sign in;
requests carrying the token still answer.

**One volume holds the DB and the encryption key together.**
`tconnect-data/` (mounted as the `harmonic-data` named volume) contains both
`ciq.db` and `secret.key`, the Fernet key that decrypts your stored password.
**Losing `secret.key` means re-entering credentials** (not losing data), so it
must live on the volume — never bake it into an image.

**One-time migration for existing Compose installs.** The service and named
volume were renamed for Harmonic. Before the first start after upgrading, stop
the old container and copy both files into the new volume (including
`secret.key`):

```sh
# Compose lowercases the project name and removes characters outside
# [a-z0-9_-]. If COMPOSE_PROJECT_NAME is set in .env, export it in this shell
# too; Compose reads .env, but this shell expansion does not.
PROJECT="${COMPOSE_PROJECT_NAME:-$(basename "$PWD")}"
PROJECT="$(printf '%s' "$PROJECT" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9_-')"
SOURCE_VOLUME="${PROJECT}_ciq-autotune-data"
TARGET_VOLUME="${PROJECT}_harmonic-data"
docker compose down --remove-orphans
docker volume inspect "$SOURCE_VOLUME" >/dev/null 2>&1 || {
  echo "source volume not found — run: docker volume ls | grep ciq-autotune-data, then use that exact name" >&2
  exit 1
}
docker volume create "$TARGET_VOLUME" >/dev/null
docker run --rm \
  -v "$SOURCE_VOLUME:/from:ro" \
  -v "$TARGET_VOLUME:/to" \
  alpine sh -c '[ -z "$(ls -A /to)" ] || { echo "harmonic-data not empty — already migrated" >&2; exit 1; }; cp -a /from/. /to/'
docker compose up -d --remove-orphans
```

Compose names each volume `<project>_<volume-key>`; the commands above use the
configured project name (or this directory's name), matching the old
`ciq-autotune-data` and new `harmonic-data` keys in `docker-compose.yml`. This
guard refuses a missing source volume and refuses to overwrite a populated
destination. A raw `docker run` install may instead have the unprefixed
`ciq-autotune-data` volume; stop that container manually and use its exact
volume name. This is a one-time migration; subsequent updates can use `docker
compose pull && docker compose up -d` normally.

**First run / smoke-test without a live login.** Set `HARMONIC_NO_FETCH=1` to skip
the startup Tandem login (OAuth PKCE, may prompt 2FA). Useful to bring the
server up against an empty DB before credentials exist. Leave it unset for
normal operation.

## Status

**v0.1**: the full model (basal hardened, I:C + carb counting, behavioral
detectors) over one `AnalysisResult`, rendered by both the CLI and a localhost
HTTP API. First real fetch run validates the Tandem Source login on your account.

**Web UI**: built. Five tabs, a bottom tab bar on a phone and a rail on a
tablet or desktop:

- **Queue** — the ranked recommendations: the Patterns the engine detected and
  the settings it would change, each opened beside its evidence. Start a Focus
  on a Pattern's habit (a Pattern with several causes opens one card per cause,
  each with its own Focus), or Snooze an item for 14 days.
- **Changes** — the one change you are watching, a Trial (a pump setting change
  it detected) or a Focus, against its before period, and the last one you
  ended.
- **Overview** — the standard glucose metrics over 14, 30 and 90 days, time in
  ranges, and the 30-day glucose profile.
- **Day** — one day's glucose, insulin and carbs; log carbs, and answer the
  lows the engine asks about.
- **Settings** — Tandem Source (sync and your credentials, stored encrypted),
  the pump profile, and the Glossary.

A server started with an API token is opened once as `http://<host>:8765/#token=<token>`:
the browser keeps the token and drops it from the address. Harmonic still only
**advises** — it never writes to your pump.

Still future work: scheduled auto-fetch beyond the hourly loop, change-triggered
notifications, and mmol/L display — tracked as [GitHub issues](https://github.com/harmonichq/harmonic/issues).

## Licence

Harmonic is **source-available**, licensed under [PolyForm Noncommercial
1.0.0](LICENSE). You may read, run, modify, and share it for any noncommercial
purpose — self-hosting your own instance included. Commercial use, including
running Harmonic as a service for paying users or using it inside a for-profit
practice, needs a separate licence from the author. Code contributions are not
solicited; bug reports are, on the issue tracker.
