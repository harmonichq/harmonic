"""Drive the sign-in proof (#534) over HTTP and print every hop.

    python -m tests.sign_in.proof OUT/proof.json discovery
    python -m tests.sign_in.proof OUT/proof.json prove --record SUBJECT_FILE
    python -m tests.sign_in.proof OUT/proof.json subject --against SUBJECT_FILE --label TEXT

It starts nothing: Authelia and the relying party are already serving at the
addresses ``proof.json`` names. One HTTP client with one cookie jar plays the
browser: the app's sign-in route, Authelia's authorization endpoint, Authelia's
first-factor sign-in when it asks for one, back to the app's callback, then
"who am I". Each hop prints its method, path, status and Location path; no
query string, so no code or state reaches the log.

* ``discovery`` prints what the discovery document lists. It never fails.
* ``prove`` fails unless the round trip ends with "who am I" naming the
  synthetic user, and unless a callback whose state was tampered with is
  rejected with the library's ``MismatchingStateError``. Its other
  observations — a second sign-in with only the app's cookie gone, Authelia's
  own sign-out, the app's sign-out — are printed and never fail it.
* ``subject`` signs in once more and prints whether the subject matches the
  one ``prove`` recorded. It never fails.
"""

from __future__ import annotations

import argparse
import json
import ssl
import sys
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urljoin, urlsplit, urlunsplit

import httpx

MAX_HOPS = 20


@dataclass
class Outcome:
    response: httpx.Response
    prompted: bool


class Browser:
    def __init__(self, settings: dict):
        self.settings = settings
        self.app = settings["app"]
        self.issuer = settings["issuer"]
        self.password = Path(settings["password_file"]).read_text()
        self.client = httpx.Client(
            verify=ssl.create_default_context(cafile=settings["ca_file"]),
            follow_redirects=False, timeout=30,
        )

    def hop(self, method: str, url: str, **kwargs) -> httpx.Response:
        response = self.client.request(method, url, **kwargs)
        parts = urlsplit(url)
        where = ""
        if location := response.headers.get("location"):
            to = urlsplit(urljoin(url, location))
            where = f" -> {to.netloc}{to.path}"
        print(f"  {method:<4} {parts.netloc}{parts.path}  {response.status_code}{where}", flush=True)
        return response

    def forget_app(self) -> None:
        """Drop the app's cookies only, keeping Authelia's session."""
        app_host = urlsplit(self.app).hostname
        for cookie in list(self.client.cookies.jar):
            if cookie.domain.lstrip(".") == app_host:
                self.client.cookies.jar.clear(cookie.domain, cookie.path, cookie.name)

    def sign_in(self, *, tamper_state: bool = False) -> Outcome:
        """Walk one sign-in from the app's sign-in route to its final answer."""
        issuer_host = urlsplit(self.issuer).netloc
        prompted = False
        response = self.hop("GET", f"{self.app}/sign-in")
        for _ in range(MAX_HOPS):
            if not response.is_redirect:
                return Outcome(response, prompted)
            target = urljoin(str(response.url), response.headers["location"])
            parts = urlsplit(target)
            query = parse_qs(parts.query)
            if parts.netloc == issuer_host and not parts.path.startswith("/api/") and "flow_id" in query:
                prompted = True
                self.hop("GET", target)
                answer = self.hop("POST", f"{self.issuer}/api/firstfactor", json={
                    "username": self.settings["username"],
                    "password": self.password,
                    "keepMeLoggedIn": False,
                    "flow": query.get("flow", [""])[0],
                    "flowID": query["flow_id"][0],
                })
                body = answer.json()
                print(f"       first factor: status {body.get('status')}", flush=True)
                redirect = (body.get("data") or {}).get("redirect")
                if answer.status_code != 200 or not redirect:
                    return Outcome(answer, prompted)
                response = self.hop("GET", redirect)
                continue
            if tamper_state and parts.path == "/callback":
                query["state"] = [query["state"][0][::-1] + "x"]
                target = urlunsplit(parts._replace(query=urlencode(query, doseq=True)))
                print("       state tampered before the callback", flush=True)
            response = self.hop("GET", target)
        raise RuntimeError(f"sign-in did not settle within {MAX_HOPS} hops")


def observe(what: str, step) -> None:
    """Run one observation-only step; one that cannot be made is printed, never raised."""
    try:
        step()
    except Exception as error:
        print(f"  observed: {what} could not be observed: {type(error).__name__}: {error}", flush=True)


def whoami(browser: Browser) -> httpx.Response:
    response = browser.hop("GET", f"{browser.app}/whoami")
    print(f"       who am I: {response.text}", flush=True)
    return response


def names_user(response: httpx.Response, username: str) -> bool:
    return response.status_code == 200 and response.json().get("username") == username


def discovery(settings: dict) -> int:
    url = f"{settings['issuer']}/.well-known/openid-configuration"
    print(f"discovery document ({url}):")

    def read() -> None:
        document = httpx.get(url, verify=ssl.create_default_context(cafile=settings["ca_file"]), timeout=30).json()
        for key in ("issuer", "authorization_endpoint", "token_endpoint", "userinfo_endpoint", "jwks_uri",
                    "grant_types_supported", "code_challenge_methods_supported",
                    "id_token_signing_alg_values_supported", "token_endpoint_auth_methods_supported",
                    "scopes_supported", "claims_supported"):
            print(f"  {key}: {json.dumps(document.get(key))}")
        print(f"  end_session_endpoint listed: {'end_session_endpoint' in document}"
              f" ({json.dumps(document.get('end_session_endpoint'))})")
        print(f"  other endpoints: {json.dumps(sorted(k for k in document if k.endswith('_endpoint')))}")

    observe("the discovery document", read)
    return 0


def prove(settings: dict, record: Path) -> int:
    username = settings["username"]
    browser = Browser(settings)
    failures = []

    print("who am I before signing in:")
    observe("who am I before signing in",
            lambda: print(f"  observed: {whoami(browser).status_code} (expected 401)"))

    print("round trip:")
    outcome = browser.sign_in()
    print(f"       final answer: {outcome.response.status_code}; asked for the password: {outcome.prompted}")
    answer = whoami(browser)
    if names_user(answer, username):
        subject = answer.json()["sub"]
        record.write_text(subject)
        print(f"PASS round trip: who am I names {username}, subject {subject}")
    else:
        failures.append(f"round trip: who am I did not name {username}")

    print("tampered callback:")
    browser.forget_app()
    tampered = browser.sign_in(tamper_state=True)
    body = tampered.response.json() if tampered.response.headers.get("content-type", "").startswith(
        "application/json") else {}
    if tampered.response.status_code == 400 and body.get("error") == "MismatchingStateError":
        print(f"PASS tamper rejected: {tampered.response.status_code} {json.dumps(body)}")
    else:
        failures.append(f"tampered callback: {tampered.response.status_code} {tampered.response.text[:200]}")

    def sign_in_again() -> None:
        browser.forget_app()
        again = browser.sign_in()
        print(f"  observed: asked for the password again: {again.prompted}; "
              f"who am I names the user: {names_user(whoami(browser), username)}")

    def authelia_sign_out() -> None:
        logout = browser.hop("POST", f"{browser.issuer}/api/logout", json={})
        print(f"       Authelia logout answered: {logout.text[:200]}")
        sign_in_again()

    def app_sign_out() -> None:
        browser.hop("POST", f"{browser.app}/sign-out")
        print(f"  observed: who am I after it: {whoami(browser).status_code} (expected 401)")

    print("second sign-in with only the app's cookie gone:")
    observe("a second sign-in with only the app's cookie gone", sign_in_again)
    print("Authelia's own sign-out, then the app's cookie gone:")
    observe("a sign-in after Authelia's own sign-out", authelia_sign_out)
    print("the app's own sign-out:")
    observe("the app's own sign-out", app_sign_out)

    for failure in failures:
        print(f"FAIL {failure}")
    return 1 if failures else 0


def subject(settings: dict, against: Path, label: str) -> int:
    print(f"sign-in {label}:")

    def compare() -> None:
        browser = Browser(settings)
        browser.sign_in()
        answer = whoami(browser)
        if not names_user(answer, settings["username"]):
            print(f"  observed: the sign-in {label} did not complete")
            return
        before, now = against.read_text(), answer.json()["sub"]
        print(f"  observed: subject {label}: {'the same' if now == before else 'different'} ({before} then {now})")

    observe(f"the subject {label}", compare)
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("settings", type=Path, help="proof.json from authelia_config")
    modes = parser.add_subparsers(dest="mode", required=True)
    modes.add_parser("discovery")
    prove_mode = modes.add_parser("prove")
    prove_mode.add_argument("--record", type=Path, required=True, help="file to record the subject in")
    subject_mode = modes.add_parser("subject")
    subject_mode.add_argument("--against", type=Path, required=True)
    subject_mode.add_argument("--label", required=True)
    args = parser.parse_args(argv)
    settings = json.loads(args.settings.read_text())
    if args.mode == "discovery":
        return discovery(settings)
    if args.mode == "prove":
        return prove(settings, args.record)
    return subject(settings, args.against, args.label)


if __name__ == "__main__":
    sys.exit(main())
