"""Sign-in through an OpenID Connect provider (#534, ADR 534), through the HTTP routes.

A stand-in provider serves discovery, an authorization endpoint, a token endpoint
and its keys over real HTTP on loopback, with an RSA key generated per run, so
Authlib completes a real authorization-code exchange with PKCE inside the test
process. The provider checks the client's secret, the code, the PKCE verifier and
the redirect address itself; Harmonic's own rules are what these tests prove.
Every name and address is synthetic.
"""

from __future__ import annotations

import base64
import hashlib
import io
import json
import logging
import os
import secrets
import stat
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlencode, urlsplit

try:
    import httpx
    from fastapi.testclient import TestClient
    from itsdangerous import TimestampSigner
    from joserfc import jwt
    from joserfc.jwk import RSAKey
    _HAS_SIGN_IN = True
except ImportError:  # pragma: no cover - depends on the optional extra
    _HAS_SIGN_IN = False

from ciq_autotune.config import ConfigurationError

CLIENT_ID = "harmonic-test"
SUBJECT = "4b1f0c3e-subject-of-the-wearer"
SIGN_IN_SETTINGS = ("HARMONIC_OIDC_ISSUER", "HARMONIC_OIDC_CLIENT_ID",
                    "HARMONIC_OIDC_CLIENT_SECRET", "HARMONIC_PUBLIC_URL")
OWN_ENVIRONMENT = (*SIGN_IN_SETTINGS, "HARMONIC_API_TOKEN", "CIQ_API_TOKEN",
                   "HARMONIC_DB", "CIQ_DB", "HARMONIC_SECRET_KEY", "CIQ_SECRET_KEY")
FOURTEEN_DAYS = 14 * 24 * 3600


class Provider:
    """A stand-in OpenID Connect provider on a loopback port, for one test."""

    def __init__(self, *, end_session: bool = False):
        self.key = RSAKey.generate_key(2048, parameters={"kid": "test-key", "use": "sig"})
        self.secret = secrets.token_urlsafe(32)
        self.end_session = end_session
        self.codes: dict[str, dict] = {}
        self.authorizations: list[dict] = []
        provider = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def answer(self, status, body=None, headers=()):
                data = json.dumps(body).encode() if body is not None else b""
                self.send_response(status)
                for name, value in headers:
                    self.send_header(name, value)
                if body is not None:
                    self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def do_GET(self):
                parts = urlsplit(self.path)
                if parts.path == "/.well-known/openid-configuration":
                    self.answer(200, provider.discovery())
                elif parts.path == "/jwks":
                    self.answer(200, {"keys": [provider.key.as_dict(private=False)]})
                elif parts.path == "/authorize":
                    query = {k: v[0] for k, v in parse_qs(parts.query).items()}
                    provider.authorizations.append(query)
                    code = secrets.token_urlsafe(16)
                    provider.codes[code] = query
                    target = f"{query['redirect_uri']}?{urlencode({'code': code, 'state': query['state']})}"
                    self.answer(302, headers=[("Location", target)])
                else:
                    self.answer(404, {"error": "not_found"})

            def do_POST(self):
                if urlsplit(self.path).path != "/token":
                    return self.answer(404, {"error": "not_found"})
                form = {k: v[0] for k, v in parse_qs(
                    self.rfile.read(int(self.headers["Content-Length"])).decode()).items()}
                expected = "Basic " + base64.b64encode(f"{CLIENT_ID}:{provider.secret}".encode()).decode()
                if self.headers.get("Authorization") != expected:
                    return self.answer(401, {"error": "invalid_client"})
                asked = provider.codes.pop(form.get("code", ""), None)
                verifier = form.get("code_verifier", "")
                challenge = base64.urlsafe_b64encode(
                    hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
                if (asked is None or asked.get("code_challenge_method") != "S256"
                        or asked.get("code_challenge") != challenge
                        or form.get("redirect_uri") != asked["redirect_uri"]):
                    return self.answer(400, {"error": "invalid_grant"})
                now = int(time.time())
                id_token = jwt.encode({"alg": "RS256", "kid": "test-key"}, {
                    "iss": provider.issuer, "sub": SUBJECT, "aud": CLIENT_ID,
                    "iat": now, "exp": now + 300, "nonce": asked["nonce"],
                }, provider.key)
                self.answer(200, {"access_token": secrets.token_urlsafe(16), "token_type": "Bearer",
                                  "expires_in": 300, "id_token": id_token})

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.issuer = f"http://127.0.0.1:{self.server.server_port}"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def discovery(self) -> dict:
        document = {
            "issuer": self.issuer,
            "authorization_endpoint": f"{self.issuer}/authorize",
            "token_endpoint": f"{self.issuer}/token",
            "jwks_uri": f"{self.issuer}/jwks",
            "response_types_supported": ["code"],
            "subject_types_supported": ["public"],
            "id_token_signing_alg_values_supported": ["RS256"],
            "code_challenge_methods_supported": ["S256"],
        }
        if self.end_session:
            document["end_session_endpoint"] = f"{self.issuer}/end-session"
        return document

    def close(self):
        self.server.shutdown()
        self.server.server_close()


def isolate_environment(test: unittest.TestCase) -> None:
    """Clear this module's settings for one test, and restore them after it."""
    saved = {name: os.environ.pop(name) for name in OWN_ENVIRONMENT if name in os.environ}

    def restore():
        for name in OWN_ENVIRONMENT:
            os.environ.pop(name, None)
        os.environ.update(saved)
    test.addCleanup(restore)


def session_cookie(key: bytes, data: dict, *, at: float | None = None) -> str:
    """A session cookie as Starlette's SessionMiddleware signs one, with ``key``."""
    payload = base64.b64encode(json.dumps(data).encode())
    signer = TimestampSigner(key.decode("latin-1"))
    if at is None:
        return signer.sign(payload).decode()
    with patch("time.time", return_value=at):
        return signer.sign(payload).decode()


class SignInCase(unittest.TestCase):
    """A store, a session key's directory and a stand-in provider, per test."""

    public_url = "http://testserver"

    def setUp(self):
        isolate_environment(self)
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        self.db = str(Path(self.dir.name) / "harmonic.sqlite")
        self.key_path = str(Path(self.dir.name) / "secret.key")
        self.session_key = Path(self.dir.name) / "session.key"
        self.provider = self.start_provider()

    def start_provider(self, **options) -> Provider:
        provider = Provider(**options)
        self.addCleanup(provider.close)
        return provider

    def configure(self, provider: Provider | None = None, **overrides):
        provider = provider or self.provider
        os.environ.update({
            "HARMONIC_OIDC_ISSUER": provider.issuer,
            "HARMONIC_OIDC_CLIENT_ID": CLIENT_ID,
            "HARMONIC_OIDC_CLIENT_SECRET": provider.secret,
            "HARMONIC_PUBLIC_URL": self.public_url,
            **overrides,
        })

    def app(self, token=None):
        from ciq_autotune.api import create_app
        return create_app(db_path=self.db, token=token, key_path=self.key_path,
                          enable_fetch_loop=False)

    def client(self, token=None, *, base_url=None) -> "TestClient":
        self.configure()
        return TestClient(self.app(token=token), base_url=base_url or self.public_url)

    def sign_in(self, client, start="/day", *, tamper=False):
        """Walk a sign-in from ``start``; return the callback's answer."""
        answer = client.get(start, follow_redirects=False)
        while answer.is_redirect and not urlsplit(answer.headers["location"]).netloc:
            answer = client.get(answer.headers["location"], follow_redirects=False)
        authorization = answer.headers["location"]
        self.assertTrue(authorization.startswith(f"{self.provider.issuer}/authorize?"), authorization)
        callback = httpx.get(authorization, follow_redirects=False).headers["location"]
        if tamper:
            parts = urlsplit(callback)
            query = {k: v[0] for k, v in parse_qs(parts.query).items()}
            query["state"] = query["state"][::-1] + "x"
            callback = f"{parts.scheme}://{parts.netloc}{parts.path}?{urlencode(query)}"
        return client.get(callback, follow_redirects=False)


@unittest.skipUnless(_HAS_SIGN_IN, "api extra not installed")
class SignInTest(SignInCase):

    # --- a sign-in ------------------------------------------------------------

    def test_a_page_load_without_a_session_signs_in_and_lands_on_that_page(self):
        client = self.client()
        page = client.get("/day", follow_redirects=False)
        self.assertEqual(page.status_code, 302)
        self.assertEqual(page.headers["location"], "/auth/sign-in?next=%2Fday")
        self.assertEqual(client.get("/api/status").status_code, 401)

        landed = self.sign_in(client, "/day")
        self.assertEqual(landed.status_code, 303)
        self.assertEqual(landed.headers["location"], "/day")
        self.assertEqual(client.get("/api/status").status_code, 200)
        self.assertEqual(client.get("/day").status_code, 200)

    def test_it_asks_for_openid_alone_with_pkce_s256(self):
        self.sign_in(self.client())
        asked = self.provider.authorizations[-1]
        self.assertEqual(asked["scope"], "openid")
        self.assertEqual(asked["code_challenge_method"], "S256")
        self.assertEqual(asked["redirect_uri"], f"{self.public_url}/auth/callback")
        self.assertEqual(asked["client_id"], CLIENT_ID)

    def test_the_session_cookie_holds_the_subject_and_no_token(self):
        landed = self.sign_in(self.client())
        cookie = landed.headers["set-cookie"]
        flags = {part.strip().split("=")[0].lower() for part in cookie.split(";")}
        self.assertIn("httponly", flags)
        self.assertIn("samesite=lax", cookie.lower())
        self.assertNotIn("secure", flags)  # the public address here is plain HTTP on a test host
        self.assertIn(f"max-age={FOURTEEN_DAYS}", cookie.lower())
        value = cookie.split(";")[0].split("=", 1)[1]
        held = json.loads(base64.b64decode(value.split(".")[0]))
        self.assertEqual(set(held), {"subject", "issued"})
        self.assertEqual(held["subject"], SUBJECT)

    def test_a_tampered_callback_is_refused_with_no_session(self):
        client = self.client()
        refused = self.sign_in(client, tamper=True)
        self.assertEqual(refused.status_code, 400)
        self.assertEqual(refused.json()["detail"]["error"], "mismatching_state")
        self.assertEqual(client.get("/api/status").status_code, 401)

    def test_a_return_address_off_the_named_pages_lands_on_the_root(self):
        for target in ("https://elsewhere.example.com/day", "//x", "/\\x", "/api/status",
                       "/not-a-page", "/auth/sign-out", "day"):
            with self.subTest(target=target):
                client = self.client()
                landed = self.sign_in(client, "/auth/sign-in?" + urlencode({"next": target}))
                self.assertEqual(landed.headers["location"], "/", target)

    def test_a_named_page_keeps_its_query(self):
        landed = self.sign_in(self.client(), "/auth/sign-in?" + urlencode({"next": "/day?date=2026-06-03"}))
        self.assertEqual(landed.headers["location"], "/day?date=2026-06-03")
        page = self.client().get("/overview?window=30", follow_redirects=False)
        self.assertEqual(page.headers["location"], "/auth/sign-in?next=%2Foverview%3Fwindow%3D30")

    def test_a_return_address_past_the_bound_lands_on_the_root(self):
        from ciq_autotune.sign_in import MAX_RETURN_TARGET
        longest = "/day?q=" + "a" * (MAX_RETURN_TARGET - len("/day?q="))
        self.assertEqual(len(longest), MAX_RETURN_TARGET)
        landed = self.sign_in(self.client(), "/auth/sign-in?" + urlencode({"next": longest}))
        self.assertEqual(landed.headers["location"], longest)
        landed = self.sign_in(self.client(), "/auth/sign-in?" + urlencode({"next": longest + "a"}))
        self.assertEqual(landed.headers["location"], "/")

    # --- the caller check -----------------------------------------------------

    def test_a_refusal_names_the_sign_in_route(self):
        refused = self.client().get("/api/status")
        self.assertEqual(refused.status_code, 401)
        detail = refused.json()["detail"]
        self.assertEqual(detail["code"], "sign_in_required")
        self.assertEqual(detail["sign_in"], "/auth/sign-in")
        self.assertIsInstance(detail["message"], str)

    def test_a_session_or_the_token_passes_and_nothing_else_does(self):
        client = self.client(token="t0ken-for-scripts")
        self.assertEqual(client.get("/api/status").status_code, 401)
        self.assertEqual(client.get("/api/status", headers={"Authorization": "Bearer nope"}).status_code, 401)
        self.assertEqual(client.get(
            "/api/status", headers={"Authorization": "Bearer t0ken-for-scripts"}).status_code, 200)
        self.sign_in(client)
        self.assertEqual(client.get("/api/status").status_code, 200)

    # --- the status read's signed_in (ADR 534) ------------------------------

    def test_the_status_read_says_a_session_is_signed_in(self):
        client = self.client()
        self.sign_in(client)
        self.assertIs(client.get("/api/status").json()["signed_in"], True)

    def test_a_session_beside_the_token_is_signed_in(self):
        client = self.client(token="t0ken-for-scripts")
        self.sign_in(client)
        answer = client.get("/api/status", headers={"Authorization": "Bearer t0ken-for-scripts"})
        self.assertIs(answer.json()["signed_in"], True)

    def test_the_token_alone_is_not_signed_in_while_a_session_on_the_same_server_is(self):
        self.configure()
        app = self.app(token="t0ken-for-scripts")
        session = TestClient(app, base_url=self.public_url)
        self.sign_in(session)
        scripted = TestClient(app, base_url=self.public_url)
        bearer = {"Authorization": "Bearer t0ken-for-scripts"}
        # Each in turn on one server: the answer is the caller's own, never one held for another.
        self.assertIs(scripted.get("/api/status", headers=bearer).json()["signed_in"], False)
        self.assertIs(session.get("/api/status").json()["signed_in"], True)
        self.assertIs(scripted.get("/api/status", headers=bearer).json()["signed_in"], False)

    def test_a_forged_cookie_is_refused(self):
        client = self.client()
        key = self.session_key.read_bytes()
        forged = {
            "unsigned": base64.b64encode(json.dumps({"subject": SUBJECT, "issued": time.time()}).encode()).decode(),
            "another key": session_cookie(secrets.token_bytes(48),
                                          {"subject": SUBJECT, "issued": time.time()}),
            "re-signed payload": session_cookie(key, {"subject": SUBJECT, "issued": time.time()})[:-3] + "AAA",
        }
        for name, value in forged.items():
            with self.subTest(name):
                client.cookies.clear()
                client.cookies.set("harmonic_session", value)
                self.assertEqual(client.get("/api/status").status_code, 401)
        client.cookies.clear()
        client.cookies.set("harmonic_session", session_cookie(key, {"subject": SUBJECT, "issued": time.time()}))
        self.assertEqual(client.get("/api/status").status_code, 200)

    def test_an_expired_session_is_refused(self):
        client = self.client()
        key = self.session_key.read_bytes()
        long_ago = time.time() - FOURTEEN_DAYS - 60
        client.cookies.set("harmonic_session",
                           session_cookie(key, {"subject": SUBJECT, "issued": long_ago}))
        self.assertEqual(client.get("/api/status").status_code, 401)
        # Re-signed today, the session is still as old as its sign-in.
        client.cookies.set("harmonic_session",
                           session_cookie(key, {"subject": SUBJECT, "issued": long_ago}, at=time.time()))
        self.assertEqual(client.get("/api/status").status_code, 401)
        client.cookies.set("harmonic_session", session_cookie(
            key, {"subject": SUBJECT, "issued": time.time()}, at=long_ago))
        self.assertEqual(client.get("/api/status").status_code, 401)

    def test_a_session_this_server_does_not_write_is_no_session(self):
        client = self.client()
        key = self.session_key.read_bytes()
        now = time.time()
        for payload in ({"subject": SUBJECT}, {"subject": SUBJECT, "issued": "yesterday"},
                        {"subject": SUBJECT, "issued": None}, {"subject": SUBJECT, "issued": True},
                        {"subject": SUBJECT, "issued": float("nan")},
                        {"subject": SUBJECT, "issued": now + FOURTEEN_DAYS},
                        {"subject": 7, "issued": now}, {"issued": now},
                        {"subject": SUBJECT, "issued": now, "next": "/"},
                        {"subject": SUBJECT, "issued": 10**400}):
            with self.subTest(payload=payload):
                client.cookies.clear()
                client.cookies.set("harmonic_session", session_cookie(key, payload))
                self.assertEqual(client.get("/api/status").status_code, 401)
                page = client.get("/day", follow_redirects=False)
                self.assertEqual(page.status_code, 302)
                self.assertEqual(page.headers["location"], "/auth/sign-in?next=%2Fday")

    # --- writes from another site -----------------------------------------------

    def test_a_cookie_write_from_another_site_is_refused(self):
        client = self.client(token="t0ken-for-scripts")
        self.sign_in(client)
        carb = {"t": "2026-06-03 10:05:00", "grams": 8, "certainty": "exact"}
        for headers in ({"Origin": "https://elsewhere.example.com"}, {},
                        {"Origin": "http://testserver.example.com"}, {"Origin": "null"}):
            with self.subTest(headers=headers):
                self.assertEqual(client.post("/api/carbs", json=carb, headers=headers).status_code, 403)
        self.assertEqual(client.get("/api/carbs").json()["carb_entries"], [])
        self.assertEqual(client.post("/api/carbs", json=carb, headers={"Origin": self.public_url}).status_code, 200)
        self.assertEqual(client.post("/api/carbs", json=carb, headers={
            "Origin": "https://elsewhere.example.com",
            "Authorization": "Bearer t0ken-for-scripts"}).status_code, 200)
        self.assertEqual(len(client.get("/api/carbs").json()["carb_entries"]), 2)

    # --- signing out ------------------------------------------------------------

    def test_signing_out_ends_the_session(self):
        client = self.client()
        self.sign_in(client)
        out = client.get("/auth/sign-out", follow_redirects=False)
        self.assertEqual(out.status_code, 200)
        self.assertEqual(out.text, "Signed out.")
        self.assertTrue(out.headers["content-type"].startswith("text/plain"))
        self.assertEqual(client.get("/api/status").status_code, 401)

    def test_signing_out_goes_to_the_providers_end_session_endpoint_when_it_lists_one(self):
        self.provider = self.start_provider(end_session=True)
        client = self.client()
        self.sign_in(client)
        out = client.get("/auth/sign-out", follow_redirects=False)
        self.assertEqual(out.status_code, 302)
        self.assertEqual(out.headers["location"], f"{self.provider.issuer}/end-session?client_id={CLIENT_ID}")
        self.assertEqual(client.get("/api/status").status_code, 401)

    def test_signing_out_ends_the_session_while_the_provider_is_unreachable(self):
        signed_in = self.client()
        self.sign_in(signed_in)
        # A restarted server, which has not read the provider's discovery document,
        # and a provider that cannot be reached.
        client = self.client()
        client.cookies = signed_in.cookies
        self.assertEqual(client.get("/api/status").status_code, 200)
        self.provider.close()
        out = client.get("/auth/sign-out", follow_redirects=False)
        self.assertEqual(out.status_code, 200)
        self.assertEqual(out.text, "Signed out.")
        self.assertIn("harmonic_session=null", out.headers["set-cookie"])
        self.assertEqual(client.get("/api/status").status_code, 401)

    # --- the route set and the generated interface --------------------------------

    def test_only_the_three_sign_in_routes_exist(self):
        client = self.client()
        for path in ("/auth", "/auth/", "/auth/login", "/auth/sign-in/x", "/auth/whoami"):
            self.assertEqual(client.get(path, follow_redirects=False).status_code, 404, path)
        routes = {route.path for route in client.app.routes if route.path.startswith("/auth/")}
        self.assertEqual(routes, {"/auth/sign-in", "/auth/callback", "/auth/sign-out"})

    def test_a_server_with_sign_in_publishes_no_generated_interface(self):
        client = self.client()
        for path in ("/api/openapi.json", "/api/docs", "/api/redoc"):
            self.assertEqual(client.get(path).status_code, 404, path)

    def test_assets_and_liveness_need_no_session(self):
        client = self.client()
        self.assertEqual(client.get("/api/health").status_code, 200)
        self.assertNotEqual(client.get("/assets/no-such.js", follow_redirects=False).status_code, 302)

    # --- configuration and the session key ---------------------------------------

    def test_a_partial_configuration_refuses_to_start_naming_what_is_missing(self):
        self.configure()
        del os.environ["HARMONIC_OIDC_CLIENT_SECRET"]
        with self.assertRaises(ConfigurationError) as refused:
            self.app()
        self.assertIn("HARMONIC_OIDC_CLIENT_SECRET", str(refused.exception))
        self.assertNotIn("HARMONIC_OIDC_ISSUER", str(refused.exception))
        os.environ["HARMONIC_OIDC_CLIENT_SECRET"] = ""
        with self.assertRaises(ConfigurationError):
            self.app()

    def test_a_public_address_with_a_path_query_or_fragment_refuses_to_start(self):
        for address in ("https://harmonic.example.com/harmonic", "https://harmonic.example.com/?x=1",
                        "https://harmonic.example.com/#top", "https://harmonic.example.com?"):
            with self.subTest(address=address):
                self.configure(HARMONIC_PUBLIC_URL=address)
                with self.assertRaises(ConfigurationError) as refused:
                    self.app()
                self.assertIn("HARMONIC_PUBLIC_URL", str(refused.exception))
        self.configure(HARMONIC_PUBLIC_URL="https://harmonic.example.com/")
        self.app()

    def test_a_public_address_that_is_not_http_or_https_refuses_to_start(self):
        for address in ("ftp://harmonic.example.com", "harmonic.example.com", "ws://harmonic.example.com"):
            with self.subTest(address=address):
                self.configure(HARMONIC_PUBLIC_URL=address)
                with self.assertRaises(ConfigurationError) as refused:
                    self.app()
                self.assertIn("HARMONIC_PUBLIC_URL", str(refused.exception))
                self.assertIn("http or https", str(refused.exception))

    def test_sign_in_without_its_libraries_refuses_to_start_naming_what_it_needs(self):
        self.configure()
        hidden = {name: None for name in ("authlib", "authlib.integrations.starlette_client",
                                          "ciq_autotune.sign_in")}
        with patch.dict("sys.modules", hidden):
            with self.assertRaises(ConfigurationError) as refused:
                self.app()
        self.assertIn("Python 3.11", str(refused.exception))
        self.assertIn("api", str(refused.exception))

    def test_a_missing_session_key_is_created_owner_only(self):
        self.client()
        self.assertGreaterEqual(len(self.session_key.read_bytes()), 32)
        self.assertEqual(stat.S_IMODE(self.session_key.stat().st_mode), 0o600)
        kept = self.session_key.read_bytes()
        self.client()
        self.assertEqual(self.session_key.read_bytes(), kept)

    def test_a_malformed_session_key_refuses_to_start_naming_the_file(self):
        for content in (b"", b"k" * 31):
            with self.subTest(length=len(content)):
                self.session_key.write_bytes(content)
                self.configure()
                with self.assertRaises(ConfigurationError) as refused:
                    self.app()
                self.assertIn(str(self.session_key), str(refused.exception))
        self.session_key.write_bytes(b"k" * 32)
        self.client()

    @unittest.skipIf(hasattr(os, "geteuid") and os.geteuid() == 0, "root reads any file")
    def test_an_unreadable_session_key_refuses_to_start_naming_the_file(self):
        self.session_key.write_bytes(secrets.token_bytes(48))
        self.session_key.chmod(0)
        self.addCleanup(self.session_key.chmod, 0o600)
        self.configure()
        with self.assertRaises(ConfigurationError) as refused:
            self.app()
        self.assertIn(str(self.session_key), str(refused.exception))

    def test_no_secret_reaches_a_log_or_an_answer(self):
        stream = io.StringIO()
        handler = logging.StreamHandler(stream)
        root = logging.getLogger()
        root.addHandler(handler)
        previous = root.level
        root.setLevel(logging.DEBUG)
        self.addCleanup(root.removeHandler, handler)
        self.addCleanup(root.setLevel, previous)
        client = self.client()
        answers = [client.get("/day", follow_redirects=False), self.sign_in(client),
                   client.get("/api/status"), client.get("/auth/sign-out")]
        from ciq_autotune.config import resolve_runtime_configuration
        configuration = repr(resolve_runtime_configuration("x.db", "secret.key"))
        session_key = self.session_key.read_text()
        for secret in (self.provider.secret, session_key):
            self.assertNotIn(secret, stream.getvalue())
            self.assertNotIn(secret, configuration)
            for answer in answers:
                self.assertNotIn(secret, answer.text)
                self.assertNotIn(secret, str(answer.headers))


@unittest.skipUnless(_HAS_SIGN_IN, "api extra not installed")
class SecureSignInTest(SignInCase):
    """Behind an HTTPS public address the cookie is Secure, and its Origin is the one admitted."""

    public_url = "https://testserver"

    def test_the_session_cookie_is_secure_and_carries_the_session(self):
        client = self.client()
        cookie = self.sign_in(client).headers["set-cookie"]
        self.assertIn("secure", {part.strip().lower() for part in cookie.split(";")})
        self.assertEqual(client.get("/api/status").status_code, 200)

    def test_only_the_https_origin_may_write(self):
        client = self.client()
        self.sign_in(client)
        carb = {"t": "2026-06-03 10:05:00", "grams": 8, "certainty": "exact"}
        self.assertEqual(client.post("/api/carbs", json=carb,
                                     headers={"Origin": "http://testserver"}).status_code, 403)
        self.assertEqual(client.post("/api/carbs", json=carb,
                                     headers={"Origin": "https://testserver"}).status_code, 200)


# Each public address as an operator might write it, the address a browser opens,
# and the Origin that browser sends: scheme and host lower-cased, a default port
# dropped.
PUBLIC_ADDRESS_FORMS = (
    ("https://harmonic.example:443", "https://harmonic.example", "https://harmonic.example"),
    ("https://Harmonic.Example", "https://harmonic.example", "https://harmonic.example"),
    ("HTTPS://harmonic.example/", "https://harmonic.example", "https://harmonic.example"),
    ("http://harmonic.example:80", "http://harmonic.example", "http://harmonic.example"),
    ("https://harmonic.example:8443", "https://harmonic.example:8443", "https://harmonic.example:8443"),
)
# The last four have no canonical form, and are refused whatever the public address.
REFUSED_ORIGINS = ("https://elsewhere.example.com", "https://harmonic.example.evil.example",
                   "http://harmonic.example:8080", "null", None, "https://harmonic.example:bad", "")


@unittest.skipUnless(_HAS_SIGN_IN, "api extra not installed")
class PublicAddressFormsTest(SignInCase):
    """A public address written any equivalent way admits its own Origin, and no other."""

    def test_each_form_admits_its_own_origin_and_refuses_every_other(self):
        carb = {"t": "2026-06-03 10:05:00", "grams": 8, "certainty": "exact"}
        for public, opened, origin in PUBLIC_ADDRESS_FORMS:
            with self.subTest(public=public):
                self.public_url = public
                client = self.client(base_url=opened)
                self.sign_in(client)
                self.assertEqual(client.get("/api/status").status_code, 200)
                others = [o for o in (*REFUSED_ORIGINS, "https://harmonic.example", "http://harmonic.example")
                          if o != origin]
                for other in others:
                    headers = {} if other is None else {"Origin": other}
                    self.assertEqual(client.post("/api/carbs", json=carb, headers=headers).status_code,
                                     403, (public, other))
                self.assertEqual(client.post("/api/carbs", json=carb, headers={"Origin": origin}).status_code,
                                 200, (public, origin))


@unittest.skipUnless(_HAS_SIGN_IN, "api extra not installed")
class WithoutSignInTest(unittest.TestCase):
    """A server with none of the four settings answers as before."""

    def setUp(self):
        isolate_environment(self)
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)

    def test_no_sign_in_route_no_session_and_the_shell_open(self):
        from ciq_autotune.api import create_app
        client = TestClient(create_app(db_path=str(Path(self.dir.name) / "h.sqlite"), token=None,
                                       key_path=str(Path(self.dir.name) / "secret.key"),
                                       enable_fetch_loop=False))
        for path in ("/auth/sign-in", "/auth/callback", "/auth/sign-out"):
            self.assertEqual(client.get(path, follow_redirects=False).status_code, 404, path)
        for path in ("/", "/day", "/api/status", "/api/openapi.json"):
            answer = client.get(path, follow_redirects=False)
            self.assertEqual(answer.status_code, 200, path)
            self.assertNotIn("set-cookie", answer.headers, path)
        self.assertFalse((Path(self.dir.name) / "session.key").exists())
        self.assertNotIn("SessionMiddleware", {m.cls.__name__ for m in client.app.user_middleware})

    def test_the_status_read_is_not_signed_in_and_otherwise_as_before(self):
        from ciq_autotune.api import create_app
        client = TestClient(create_app(db_path=str(Path(self.dir.name) / "h.sqlite"), token=None,
                                       key_path=str(Path(self.dir.name) / "secret.key"),
                                       enable_fetch_loop=False))
        self.assertEqual(client.get("/api/status").json(), {
            "last_attempt_at": None, "last_success_at": None, "last_error": None,
            "last_error_label": None, "last_written": None, "earliest_data_day": None,
            "latest_data_day": None, "data_day_count": 0, "input_revision": 0, "signed_in": False,
        })


if __name__ == "__main__":
    unittest.main()
