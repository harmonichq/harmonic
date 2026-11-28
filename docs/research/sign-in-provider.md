# A self-hosted sign-in provider for Harmonic (#534)

Research date: 2026-11-27. Every page was read that day by one read-only research
worker, from each project's own documentation, repository, release page and
advisory list. Some GitHub release pages show only day and month; a year inferred
from asset timestamps is marked "(yr inferred)". A sentence starting "theory:" is
the worker's inference, not something a source states.

The question came from Connor's decisions on #534: password sign-in with passkeys
possible later, no hand-written authentication, a self-hosted provider now as one
more container, everything configured in files, and standard OpenID Connect so a
hosted provider can replace it later by configuration.

## Recommendation

Use **Authelia** as the provider. Harmonic consumes it **in the app**, through
Authlib's Starlette and FastAPI client, as a backend-for-frontend: the server holds
the tokens and the browser holds only an HttpOnly session cookie. **authentik** is
the runner-up.

Authelia is the only candidate that meets all of these at once: password sign-in,
everything declared in files, one container on SQLite, OpenID Certified,
Apache-2.0, and a quiet advisory record.

Costs to accept with Authelia:

- Its OpenID Connect provider is labelled "open beta" [4].
- It has no standard logout yet: RP-initiated, back-channel and front-channel
  logout are "not started" [5].
- It has no multi-tenancy. That does not matter if a hosted Harmonic swaps to a
  hosted provider.
- A search result titled "The Future of Authelia" (18 May 2025) could not be
  found. A second read of Authelia's blog index and pinned discussions on
  2026-11-27 lists no such post; the only post of that date is "We are now OpenID
  Certified" [3].

authentik lost on footprint and on two Critical advisories published on
25 Nov 2026. Its certification includes logout, it has the most audits, and it has
blueprints and a Terraform provider. It needs three containers including
PostgreSQL and asks for 2 GB of RAM.

Why the rest lost:

- Keycloak: 1250 MB base memory, an external database, a startup import that will
  not update an existing realm, and a Critical advisory in Nov 2026.
- Zitadel: AGPL, PostgreSQL, OIDC apps not shown as declarable in config, and a
  cluster of High login-bypass advisories.
- Pocket ID: passkey-only, so it fails the password requirement.
- Ory: a separate login and consent UI, several services, no SQLite for Hydra, and
  one Kratos release in 2026.
- Dex: a federation broker with no MFA, passkeys or reset.
- Kanidm: no password-only sign-in, and CLI-only provisioning.
- Rauthy, Logto and Casdoor: no OIDC certification found. Logto also needs
  PostgreSQL, and Rauthy's declarative client bootstrap is unverified.

## 1. Provider comparison

| | Password sign-in | Passkeys | OIDC certified / conformance | Declarative setup | Footprint | Licence / paid tier | Latest release | Security record | Orgs / multi-tenant |
|---|---|---|---|---|---|---|---|---|---|
| **Authelia** | Yes. Users in a YAML/TOML/JSON file, argon2id by default [1] | Passwordless login since v4.39.0; by default still asks for a password to meet `two_factor` [2] | Certified 18 May 2025: Basic, Implicit, Hybrid, Form Post, Config OP [3]. OIDC provider still "open beta" [4]. PKCE since v4.34 [5]. Refresh-token lifespan configurable [4]. RP-initiated, back-channel and front-channel logout "not started" [5] | Everything in YAML: clients under `identity_providers.oidc.clients` [6], users in the file backend [1], settings in the config. No console step needed | One container. SQLite storage [7], sessions in memory by default with Redis optional [8]. SQLite rules out multiple instances [7]. No memory figure stated | Apache-2.0, no paid edition [9] | v4.39.28, 17 Sep 2026 (yr inferred); roughly weekly patch releases in Sep [10] | 7 advisories in total. One High (GHSA-68wm-pfjf-wqp6, May 2021); the 2024–26 ones are Low or Moderate [11]. No third-party audit found on the README [9] | None. "Multi-Issuer Configuration" in progress for v4.40.0 [5] |
| **authentik** | Yes | Passkey passwordless login and autofill, or as MFA [12] | Certified for 2026.8.0, including RP-Initiated, Back-Channel and Front-Channel OP [13] | Blueprints: YAML in `/blueprints`, auto-discovered and watched [14]. Can set a user password (`password` / `password_hash`) [15]. Admin bootstrap via `AUTHENTIK_BOOTSTRAP_PASSWORD[_HASH]`, `_TOKEN`, `_EMAIL`, first start only [16]. Terraform provider under the goauthentik org [17]. Blueprint creation of an OAuth2 provider: a community example only, not verified in official docs | Server, worker and PostgreSQL [18]. Redis removed in 2025.10 [19]. Asks for 2 CPU / 2 GB RAM [20] | MIT core plus a separate EE licence for `authentik/enterprise` [21]. Password, OIDC and passkeys are not in the Enterprise list [22] | 2026.8.7, 25 Nov 2026 (yr inferred) [23] | On 25 Nov 2026: 2 Critical (flow stages skipped on errors; request smuggling) and several High [24]. Audits: Cure53 2023, Cobalt 2024, IncludeSec 2025 [25] | Not verified |
| **Keycloak** | Yes | Full passkey support since 26.4 (Sep 2025) [26] | Logout profiles certified (v18); FAPI certified (v15.0.2) [13] | `--import-realm` JSON at startup, but an existing realm is skipped, not updated [27]. Official Terraform provider under the keycloak org [28] | Needs an external SQL database; `dev-file` "not suitable for production" [29]. 1250 MB base memory per pod [30] | Not verified on a primary page | 26.8.2, 5 Nov 2026 [31] | Critical account takeover via the password reset flow (GHSA-6qm4-x97f-55fh, 19 Nov 2026), plus 7 High since Jun 2026 [32] | Realms, and an Organizations feature (version not verified) [33] |
| **Zitadel** | Yes [34] | Yes (FIDO2/WebAuthn) [34] | Repo says "OpenID Connect certified" [34] | First instance, admin human and machine user in YAML (`--steps`) or env vars [35]. Declaring OIDC apps in config: not shown [35] | PostgreSQL 14 or later [34] | AGPL-3.0 with some Apache/MIT directories [34] | v4.20.6, 25 Nov 2026 [36] | 7 High among the 10 most recent (Oct–Nov 2026), including login authentication bypasses [37] | Yes: organisations and projects [34] |
| **Pocket ID** | No. Passkey-only [38] | First factor (the only one) | Certified v2.10.0 (Basic, Config, Form Post) [13] | Env config; `STATIC_API_KEY` "for declarative setups", that is, via the API [39] | SQLite by default, Postgres optional [39] | BSD-2-Clause [38] | v2.19.3, 15 Nov 2026 (yr inferred) [40] | Critical (Jul 2026), High (Aug and Nov 2026) [41] | Not verified |
| **Ory Kratos + Hydra** | Yes (Kratos) | Passkeys as first factor [42] | Hydra certified (Basic, Implicit, Hybrid, Dynamic, Discovery) [43] | Not verified | Hydra needs a separate login/consent app [43]. Hydra databases: Postgres, MySQL, CockroachDB, no SQLite mentioned [43]. So Kratos, Hydra, a UI and a database | Apache-2.0; an Enterprise licence adds CVE-patch releases with SLAs and multi-tenancy [43] | Kratos v26.2.0, 20 Mar 2026, the only 2026 release [44] | Not checked | Enterprise only [43] |
| **Dex** | Static users with bcrypt hashes in config, or via the gRPC API [45] | None mentioned [45] | Not stated [46] | Config file [45] | SQLite, Postgres, MySQL, etcd, Kubernetes or memory [46] | Not verified | v2.46.1, 21 Oct (yr not shown) [47] | Not checked | No. It is a federation broker [46] |
| **Kanidm** | Password only together with TOTP; no password-only option [48] | Preferred first factor [48] | Not verified. PKCE S256 enforced [49] | CLI only (`kanidm system oauth2 create` …); no declarative file found [49] | Own built-in database, no external SQL [50] | MPL-2.0 [50] | v1.12.2, 26 Nov 2026 [51] | Not checked | Not verified |
| **Rauthy** | Yes, plus a security key; passkey-only accounts possible [52] | Yes [52] | No certification claimed [52] | Bootstrap docs page returned 404; not verified | Embedded Hiqlite or Postgres; about 40 MB claimed [52] | Apache-2.0 [52] | v0.37.2, 19 Oct (yr not shown) [53] | Independent audit by Radically Open Security, fixes in v0.32.1 [52] | Not mentioned [52] |
| **Logto** | Password and passwordless [54] | Not stated [54] | Not stated [54] | Not stated [54] | PostgreSQL [54] | MPL-2.0 [54] | Not verified | Not checked | Organisations with RBAC [54] |
| **Casdoor** | Yes | WebAuthn passkeys [55] | Not stated [55] | `init_data` JSON/YAML loaded at start, optionally merged and watched [55] | SQLite, MySQL, Postgres and others [55] | Apache-2.0 plus an `ee` licence [55] | Not verified | GitHub advisories page empty [56]; CVE record elsewhere not verified | Not verified |

## 2. Integration approaches

### In-app OpenID Connect relying party (Authlib)

- The app registers the provider with `server_metadata_url` (discovery), then calls
  `authorize_redirect` and `authorize_access_token`. Authlib parses the ID token
  into `userinfo` [57].
- PKCE is `code_challenge_method` in `client_kwargs`, S256 only [58].
- Where a refresh token is present, Authlib renews the access token through an
  `update_token` hook [58].
- For logout the app keeps the `id_token` and calls `logout_redirect` and
  `validate_logout_response` [57].
- Authlib is BSD-3-Clause, with a commercial licence also offered [59]. Its latest
  release is v1.9.10, 20 Nov (yr not shown) [60].
- The app still owns the session cookie (theory: Starlette `SessionMiddleware`,
  which the logout example implies but the page does not state [57]), CSRF on its
  cookie-authenticated writes, a 401 from the API when the session is gone, and the
  logout route.
- Explicit `iss`, `aud` and `nonce` checks are not verified in the docs, which say
  only that framework integrations handle it "if configurations are correct" [58].
- Authelia has no `end_session_endpoint` [5]. Logout would be local, then a
  redirect to Authelia's own logout, which is provider-specific.

### Authentication at the proxy

- Caddy `forward_auth` sends a clone of each request to the gateway. On 2xx it
  copies the listed headers onto the request. On any other status the gateway's
  response goes back to the client, typically a login redirect [61].
- Authelia's endpoint is `/api/authz/forward-auth`, with headers
  `Remote-User/Groups/Name/Email` [61]. Its cookie strategy redirects; its
  `Authorization`-header strategy returns 401 with `WWW-Authenticate` [62]. Which
  one wins when neither credential is present is not documented [62], so an expired
  session on the app's API call may come back as a redirect a fetch cannot follow.
- authentik's endpoint is `/outpost.goauthentik.io/auth/caddy`, with twelve
  `X-Authentik-*` headers including `X-Authentik-Jwt` [63].
- oauth2-proxy's `--api-route` returns 401 instead of redirecting [64]. It passes
  `X-Forwarded-User/Email/Groups`, keeps sessions in a cookie or Redis, and speaks
  generic OIDC (`--oidc-issuer-url`) [64].
- In every proxy case the app trusts identity headers. theory: the container must
  then be reachable only through Caddy, or anyone who can reach its port can forge
  them.

### Best-practice guidance for browser apps

The IETF draft is now RFC 10017 / BCP 212 (August 2026) [65]. It "strongly
recommends" a backend-for-frontend for business apps and apps handling personal
data. A token-mediating backend is for when a proxying backend is not possible, and
tokens held in the browser are "vulnerable to all attack scenarios discussed
earlier" [65]. The in-app Authlib design with an HttpOnly cookie is that
backend-for-frontend pattern.

### Non-browser clients (scripts)

- In-app. theory: keep a separate app-issued bearer credential (today's token
  becomes a script key), or validate provider access tokens against the provider's
  JWKS. Whether Authelia supports the client-credentials grant was not verified.
- oauth2-proxy: `--skip-jwt-bearer-tokens` accepts a verified JWT bearer whose
  `aud` matches [64].
- Authelia at the proxy: the `HeaderAuthorization` strategy reads the
  `Authorization` header [62]. Which schemes it accepts was not verified.

## 3. Swappability

theory, from the facts above:

- **Proxy auth (Authelia or authentik).** The app depends on that provider's header
  names (`Remote-*` or `X-Authentik-*`), its Caddy endpoint path, and its session
  cookie and expiry behaviour. Moving to Auth0, Clerk, WorkOS or Cognito means
  swapping the proxy layer for oauth2-proxy (headers become `X-Forwarded-*`) or
  moving auth into the app.
- **In-app OIDC.** The app depends only on the issuer URL, client id and secret,
  redirect URI and standard claims. A swap is a configuration change, plus:
  - remapping the one user's `sub`, which differs per provider;
  - for Authelia, replacing local-only logout with the hosted provider's
    `end_session_endpoint`;
  - for authentik, nothing more, since it has certified RP-initiated logout [13].

## Not verified

- Whether a post titled "Important Announcement: The Future of Authelia" exists.
  The blog index (https://www.authelia.com/blog/) and the first page of the
  project's discussions do not list it.
- Authelia: which Authorization header schemes the proxy strategy accepts, and
  its default 302-versus-401 choice. (Its memory footprint, the
  `client_credentials` grant and the missing end-session endpoint were settled
  in CI; see "Observed in CI".)
- authentik: the official blueprint schema for the OAuth2 provider model, the
  Terraform resource list, and organisations support.
- Keycloak's licence and the version that introduced Organizations. Zitadel
  declarative OIDC apps and Terraform. Ory declarative setup and advisories.
- Kanidm OIDC certification, refresh tokens and advisories. Rauthy bootstrap and
  maintainers. Logto and Casdoor releases. Casdoor CVEs outside GitHub. Dex licence,
  certification and advisories.
- Whether Authlib explicitly validates `iss`, `aud` and `nonce`.
- Years on releases marked "yr not shown".

## Sources

1. https://www.authelia.com/configuration/first-factor/file/
2. https://www.authelia.com/overview/authentication/security-key/
3. https://www.authelia.com/blog/we-are-now-openid-certified/
4. https://www.authelia.com/configuration/identity-providers/openid-connect/provider/
5. https://www.authelia.com/roadmap/active/openid-connect-1.0-provider/
6. https://www.authelia.com/configuration/identity-providers/openid-connect/clients/
7. https://www.authelia.com/configuration/storage/sqlite/
8. https://www.authelia.com/configuration/session/introduction/
9. https://github.com/authelia/authelia
10. https://github.com/authelia/authelia/releases
11. https://github.com/authelia/authelia/security/advisories
12. https://docs.goauthentik.io/add-secure-apps/flows-stages/stages/authenticator_webauthn/
13. https://openid.net/developers/certified-openid-connect-implementations/
14. https://docs.goauthentik.io/customize/blueprints/
15. https://docs.goauthentik.io/customize/blueprints/v1/models/
16. https://docs.goauthentik.io/install-config/automated-install/
17. https://github.com/goauthentik/terraform-provider-authentik
18. https://docs.goauthentik.io/core/architecture/
19. https://goauthentik.io/blog/2025-11-13-we-removed-redis/ and https://docs.goauthentik.io/releases/2025.10/
20. https://docs.goauthentik.io/install-config/install/docker-compose/
21. https://github.com/goauthentik/authentik
22. https://goauthentik.io/pricing/
23. https://github.com/goauthentik/authentik/releases
24. https://github.com/goauthentik/authentik/security/advisories
25. https://docs.goauthentik.io/security/audits-and-certs/ (also https://docs.goauthentik.io/security/audits-and-certs/2024-11-cobalt/ and https://docs.goauthentik.io/security/audits-and-certs/2025-09-includesec/)
26. https://www.keycloak.org/2025/09/passkeys-support-26-4
27. https://www.keycloak.org/server/importExport
28. https://github.com/keycloak/terraform-provider-keycloak
29. https://www.keycloak.org/server/db
30. https://www.keycloak.org/high-availability/single-cluster/concepts-memory-and-cpu-sizing
31. https://github.com/keycloak/keycloak/releases
32. https://github.com/keycloak/keycloak/security/advisories
33. https://www.keycloak.org/docs/latest/server_admin/index.html
34. https://github.com/zitadel/zitadel
35. https://zitadel.com/docs/self-hosting/manage/configure/configure
36. https://github.com/zitadel/zitadel/releases
37. https://github.com/zitadel/zitadel/security/advisories
38. https://github.com/pocket-id/pocket-id
39. https://pocket-id.org/docs/configuration/environment-variables
40. https://github.com/pocket-id/pocket-id/releases
41. https://github.com/pocket-id/pocket-id/security/advisories
42. https://www.ory.com/docs/kratos/passwordless/passkeys
43. https://github.com/ory/hydra
44. https://github.com/ory/kratos/releases
45. https://dexidp.io/docs/connectors/local/
46. https://dexidp.io/docs/
47. https://github.com/dexidp/dex/releases
48. https://kanidm.github.io/kanidm/stable/accounts/authentication_and_credentials.html
49. https://kanidm.github.io/kanidm/stable/integrations/oauth2.html
50. https://github.com/kanidm/kanidm
51. https://github.com/kanidm/kanidm/releases
52. https://github.com/sebadob/rauthy
53. https://github.com/sebadob/rauthy/releases
54. https://github.com/logto-io/logto
55. https://github.com/casdoor/casdoor
56. https://github.com/casdoor/casdoor/security/advisories
57. https://docs.authlib.org/en/1.7.1/oauth2/client/web/starlette.html
58. https://docs.authlib.org/en/1.7.1/oauth2/client/web/index.html
59. https://github.com/authlib/authlib
60. https://github.com/authlib/authlib/releases
61. https://caddyserver.com/docs/caddyfile/directives/forward_auth
62. https://www.authelia.com/reference/guides/proxy-authorization/
63. https://docs.goauthentik.io/add-secure-apps/providers/proxy/server_caddy/
64. https://oauth2-proxy.github.io/oauth2-proxy/configuration/overview
65. https://datatracker.ietf.org/doc/draft-ietf-oauth-browser-based-apps/

## Observed in CI

Observed 2026-11-28 by the `sign-in` job on pull request #684, run
https://github.com/harmonichq/harmonic/actions/runs/46103487140 (job 140851020100),
commit 2d7d9484. The first run, 46102885070 on bc036b55, observed the same in
every bullet; only its post-job cache cleanup failed. Everything below is from
the green run's log unless it says "theory:".

- **Image and libraries.** `ghcr.io/authelia/authelia:4.39.28@sha256:bd97cff4fcbf715b5ff1f9ae286afbe6033afce385302520b0368122d43a6f54`
  (v4.39.28, the latest release on 2026-11-27). Authlib 1.9.10, itsdangerous
  2.2.0, httpx 0.28.1, FastAPI 0.138.2, Starlette 1.3.1, Python 3.14.4. Authlib
  warns at import that its httpx support is deprecated in favour of `httpx2`.
- **Discovery document.** Issuer `https://auth.example.com:9091`. Endpoints:
  authorization `/api/oidc/authorization`, token `/api/oidc/token`, userinfo
  `/api/oidc/userinfo`, JWKS `/jwks.json`, plus device authorization,
  introspection, pushed authorization request and revocation. Grant types:
  `authorization_code`, `implicit`, `client_credentials`, `refresh_token` and
  the device code grant. PKCE methods: `S256` only. ID token signing algorithms:
  the HS, RS, ES and PS families, Ed25519/EdDSA and ML-DSA-44/65/87. **No
  `end_session_endpoint` is listed.**
- **What Authelia requires, and how each is supplied.** Four random secrets,
  each read from a file named by an environment variable:
  `session.secret` (`AUTHELIA_SESSION_SECRET_FILE`), `storage.encryption_key`
  (`AUTHELIA_STORAGE_ENCRYPTION_KEY_FILE`),
  `identity_validation.reset_password.jwt_secret`
  (`AUTHELIA_IDENTITY_VALIDATION_RESET_PASSWORD_JWT_SECRET_FILE`) and
  `identity_providers.oidc.hmac_secret`
  (`AUTHELIA_IDENTITY_PROVIDERS_OIDC_HMAC_SECRET_FILE`). An RSA signing key
  inline at `identity_providers.oidc.jwks[].key` (no file variable is
  documented for it). A TLS key and certificate at `server.tls.key` and
  `server.tls.certificate`. The user's password as an argon2 digest in the
  users file, and the client secret as a pbkdf2-sha512 digest at
  `identity_providers.oidc.clients[].client_secret`, both made by the image's
  own `authelia crypto hash generate`. `authelia config validate` passed this
  configuration with one warning: with no access-control rules, the
  `default_policy` of `one_factor` applies to all requests.
- **Plain HTTP and localhost.** Both refused by `authelia config validate`
  (exit 1). For an `http://` address: "option 'authelia_url' does not have a
  secure scheme". For `localhost` as the cookie domain: "option 'domain' is not
  a valid cookie domain: must have at least a single period or be an ip
  address". So the job serves Authelia over TLS on `auth.example.com:9091`,
  mapped to 127.0.0.1 in the runner's hosts file, with a certificate from a CA
  generated per run. The relying party itself runs on plain
  `http://127.0.0.1:8000`, and Authelia accepted that redirect URI.
- **The round trip.** App sign-in 302 → authorization 303 to Authelia's portal
  → `POST /api/firstfactor` 200 with the username, password and the portal's
  `flow`/`flow_id` → authorization again 303 to the app's callback → callback
  303 → "who am I" 200 naming `proof-user`. With `consent_mode: implicit` no
  consent step appeared. The client's `authorization_policy: one_factor` was
  enough; no second factor was asked for.
- **Claims and subject.** The ID token carries `amr` (`pwd`, `kba`), `at_hash`,
  `aud`, `auth_time`, `azp`, `exp`, `iat`, `iss`, `jti`, `nonce` and `sub`, and
  **no** `preferred_username`, `name` or `email`. The userinfo endpoint returns
  `email`, `email_verified`, `name`, `preferred_username`, `rat`, `sub` and
  `updated_at`, so the username comes from userinfo. The subject is a UUID
  (`5cc741f4-…` in this run). It stayed the same after Authelia restarted on
  the same storage, and was **different** (`c3f2b9a1-…`) after the storage was
  wiped. theory: the subject is minted in the storage, not derived from the
  username, so losing the SQLite file re-identifies every user.
- **Tampered state.** A callback with a tampered `state` was refused 400 by the
  library before any token exchange: `MismatchingStateError`, error
  `mismatching_state`, "CSRF Warning! State not equal in request and response."
- **Trusting Authelia's certificate.** Authlib takes a CA bundle through
  `client_kwargs={"verify": ssl.create_default_context(cafile=…)}`. It passes
  `client_kwargs` to every HTTP client it builds, and discovery, JWKS, token and
  userinfo calls all verified against the generated CA.
- **Second sign-in, only the app's cookie gone.** Completed with no password
  prompt: authorization went straight back to the callback on Authelia's own
  session.
- **Authelia's sign-out.** `POST /api/logout` answered
  `{"status":"OK","data":{"safeTargetURL":false}}`. The next sign-in prompted
  for the password again, so it ends Authelia's session. The app's own
  sign-out ended only the app's session: "who am I" answered 401.
- **Memory.** 65.45 MiB idle right after start; 194.3 MiB after the four
  sign-ins of the prove step (`docker stats`).

Settled here, and moved out of "Not verified": Authelia's memory footprint, and
that it supports the `client_credentials` grant and lists no end-session
endpoint. Still not verified: whether Authlib checks `iss` and `aud` itself.
This run did not present a token with a wrong issuer, audience or nonce.
