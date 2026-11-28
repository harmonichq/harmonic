"""Sign-in through an OpenID Connect provider (#534, ADR 534) — the ``api`` extra.

Harmonic is a relying party: Authlib's Starlette client, registered from the
issuer's discovery document, does every protocol step — the authorization code
flow with PKCE S256, the state and nonce, the token exchange and the ID token's
validation — and Starlette's ``SessionMiddleware`` signs the session cookie with
itsdangerous. Nothing here checks a password, a token's signature or a cookie's.
Harmonic asks for the scope ``openid`` alone and keeps only the subject and when
it signed in; who may sign in is the provider's policy (ADR 534).

:func:`mount` is all the app factory needs: it adds the session and the three
routes, and sends a page load without a session to sign in. The caller check
asks the answer one question, :meth:`SignIn.admits`, and refuses with
:attr:`SignIn.refusal`.

Routes, served only when sign-in is configured:

* ``GET /auth/sign-in?next=PATH`` — to the provider, returning afterwards to
  ``PATH`` only when it is one of the named pages (its query kept) and no longer
  than :data:`MAX_RETURN_TARGET`, else ``/``;
* ``GET /auth/callback`` — completes the sign-in, or answers 400 naming the
  library's error, as for a tampered state, and sets no session;
* ``GET /auth/sign-out`` — always ends Harmonic's session, then goes to the
  provider's end-session endpoint when its discovery document lists one, and
  otherwise, or when the provider cannot be reached, answers "Signed out." in
  plain text.

The session key is a file beside the credential key, created owner-only on the
first start; replacing it signs everyone out.

Only the app factory imports this module, and only with sign-in configured, so
it imports the ``api`` extra at the top.
"""

import json
import logging
import os
import secrets
import time
from base64 import b64decode
from pathlib import Path
from typing import Optional
from urllib.parse import urlencode, urlsplit

from authlib.integrations.starlette_client import OAuth, OAuthError
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse, PlainTextResponse, RedirectResponse
from itsdangerous import BadSignature, TimestampSigner
from starlette.middleware.sessions import SessionMiddleware

from .config import ConfigurationError, SignInConfiguration

SIGN_IN = "/auth/sign-in"
CALLBACK = "/auth/callback"
SIGN_OUT = "/auth/sign-out"
SESSION_COOKIE = "harmonic_session"
SESSION_LIFETIME_SECONDS = 14 * 24 * 3600
# The longest place to return to that is kept, held in the cookie during sign-in:
# the longest page path is nine characters and the app's addresses carry no
# query, so this leaves a generous query and keeps the cookie far under the
# browser's 4 KB.
MAX_RETURN_TARGET = 256
_MIN_KEY_BYTES = 32
_SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
_DEFAULT_PORTS = {"http": 80, "https": 443}

logger = logging.getLogger(__name__)


def _canonical_origin(address: str) -> Optional[str]:
    """``scheme://host[:port]``, lower-cased with a default port dropped, as a browser
    sends ``Origin``; ``None`` for anything that names no HTTP origin, as ``null``."""
    parts = urlsplit(address)
    try:
        port = parts.port
    except ValueError:
        return None
    if parts.scheme not in _DEFAULT_PORTS or not parts.hostname:
        return None
    host = f"[{parts.hostname}]" if ":" in parts.hostname else parts.hostname
    return f"{parts.scheme}://{host}" + ("" if port in (None, _DEFAULT_PORTS[parts.scheme]) else f":{port}")


def _session_key(path: Path) -> str:
    """The session signing key at ``path``, created owner-only when it is missing."""
    try:
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
                file.write(secrets.token_urlsafe(48))
        key = path.read_bytes()
    except OSError as error:
        raise ConfigurationError(f"error: cannot read the session key {path}: {error.strerror}.") from error
    if len(key) < _MIN_KEY_BYTES:
        raise ConfigurationError(
            f"error: the session key {path} holds {len(key)} bytes, fewer than {_MIN_KEY_BYTES}; "
            "delete it to have a new one made (that signs everyone out).")
    return key.decode("latin-1")


class SignIn:
    """What the caller check asks of a server with sign-in configured."""

    refusal = {
        "code": "sign_in_required",
        "message": "Sign in to read or change this.",
        "sign_in": SIGN_IN,
    }

    def __init__(self, origin: str):
        self._origin = origin

    def admits(self, request) -> bool:
        """Whether ``request`` carries a session this server issued, still within its lifetime.

        A session is exactly what the callback writes: a JSON object holding a string
        ``subject`` and a number ``issued`` no later than now and less than the
        lifetime ago. Any other signed payload is no session and never an error: one
        that is not a JSON object is dropped as the cookie is read
        (:class:`_ObjectSigner`), and here other keys, other types, NaN, or a time
        outside the lifetime however large answer False. A request that changes state
        on the session alone must carry an ``Origin`` equal to the public address's;
        one with none, ``null``, a malformed one or another site's is answered 403.
        """
        session = request.session
        now = time.time()
        # A chained comparison, never a subtraction: an int too large for a float
        # compares exactly and cannot overflow.
        if not (set(session) == {"subject", "issued"} and isinstance(session["subject"], str)
                and type(session["issued"]) in (int, float)
                and now - SESSION_LIFETIME_SECONDS < session["issued"] <= now):
            return False
        if request.method not in _SAFE_METHODS:
            origin = _canonical_origin(request.headers.get("origin", ""))
            if origin is None or origin != self._origin:
                raise HTTPException(status_code=403, detail="a change must come from Harmonic's own address")
        return True


class _ObjectSigner(TimestampSigner):
    """The session cookie's signer, for which a signed payload that is not a JSON object
    is a bad signature, so Starlette reads it as no session instead of failing on it."""

    def unsign(self, signed_value, max_age=None):
        value = super().unsign(signed_value, max_age=max_age)
        try:
            is_object = isinstance(json.loads(b64decode(value)), dict)
        except ValueError:
            is_object = False
        if not is_object:
            raise BadSignature("the session is not a JSON object")
        return value


class _SessionMiddleware(SessionMiddleware):
    """Starlette's session middleware, reading the cookie through :class:`_ObjectSigner`."""

    def __init__(self, app, *, secret_key: str, **options):
        super().__init__(app, secret_key=secret_key, **options)
        self.signer = _ObjectSigner(secret_key)


def mount(app, configuration: SignInConfiguration, *, session_key_path: Path, pages) -> SignIn:
    """Serve sign-in on ``app``: its session, its three routes and the page redirect.

    ``pages`` is the closed set of page paths: a page load without a session goes
    to sign in, and only these are returned to afterwards. Raises
    :class:`ConfigurationError` naming the session key file when it is unreadable
    or too short.
    """
    public = urlsplit(configuration.public_url)
    origin = _canonical_origin(configuration.public_url)
    redirect_uri = configuration.public_url.rstrip("/") + CALLBACK
    oauth = OAuth()
    provider = oauth.register(
        "provider",
        client_id=configuration.client_id,
        client_secret=configuration.client_secret,
        server_metadata_url=configuration.issuer.rstrip("/") + "/.well-known/openid-configuration",
        client_kwargs={"scope": "openid", "code_challenge_method": "S256"},
    )

    def return_target(asked: str) -> str:
        # Membership in the named pages, never a test of the string's shape: an
        # absolute address, `//host` and `/\host` all name no page here.
        parts = urlsplit(asked)
        if len(asked) > MAX_RETURN_TARGET or parts.scheme or parts.netloc or parts.path not in pages:
            return "/"
        return parts.path + (f"?{parts.query}" if parts.query else "")

    async def sign_in(request: Request, next: str = "/"):
        request.session["next"] = return_target(next)
        return await provider.authorize_redirect(request, redirect_uri)

    async def callback(request: Request):
        try:
            token = await provider.authorize_access_token(request)
        except OAuthError as error:
            return JSONResponse({"detail": {
                "code": "sign_in_refused", "error": error.error, "message": error.description,
            }}, status_code=400)
        target = request.session.get("next", "/")
        request.session.clear()
        request.session.update({"subject": token["userinfo"]["sub"], "issued": time.time()})
        return RedirectResponse(target, status_code=303)

    async def sign_out(request: Request):
        request.session.clear()
        # Harmonic's session is over whatever the provider answers: one that cannot
        # be reached leaves the plain answer, never an error that keeps the cookie.
        try:
            metadata = await provider.load_server_metadata()
            if metadata.get("end_session_endpoint"):
                return await provider.logout_redirect(request, client_id=configuration.client_id)
        except Exception as error:
            logger.warning("Signed out without the provider's end-session endpoint: %s",
                           type(error).__name__)
        return PlainTextResponse("Signed out.")

    signed_in = SignIn(origin)

    async def pages_need_a_session(request, call_next):
        if request.url.path in pages and request.method in ("GET", "HEAD") \
                and not signed_in.admits(request):
            here = request.url.path + (f"?{request.url.query}" if request.url.query else "")
            return RedirectResponse(f"{SIGN_IN}?{urlencode({'next': here})}", status_code=302)
        return await call_next(request)

    app.add_api_route(SIGN_IN, sign_in, methods=["GET"], include_in_schema=False)
    app.add_api_route(CALLBACK, callback, methods=["GET"], include_in_schema=False)
    app.add_api_route(SIGN_OUT, sign_out, methods=["GET"], include_in_schema=False)
    # Added before the session, so the session wraps it and it can read one.
    app.middleware("http")(pages_need_a_session)
    app.add_middleware(
        _SessionMiddleware,
        secret_key=_session_key(session_key_path),
        session_cookie=SESSION_COOKIE,
        max_age=SESSION_LIFETIME_SECONDS,
        same_site="lax",
        https_only=public.scheme == "https",
    )
    return signed_in
