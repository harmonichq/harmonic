"""Drive the sign-in proof (#534) over HTTP against Harmonic and print every hop.

    python -m tests.sign_in.proof OUT/proof.json discovery
    python -m tests.sign_in.proof OUT/proof.json prove

It starts nothing: Authelia and Harmonic are already serving at the addresses
``proof.json`` names. One HTTP client with one cookie jar plays the browser: a
page of Harmonic's, its sign-in route, Authelia's authorization endpoint,
Authelia's first-factor sign-in when it asks for one, back to Harmonic's
callback, then a data endpoint. Each hop prints its method, path, status and
Location path; no query string, so no code or state reaches the log, and no
cookie value is printed.

* ``discovery`` prints what the discovery document lists. It never fails.
* ``prove`` fails unless a data endpoint refuses a caller with no session naming
  the sign-in route; a sign-in started from the Day tab lands back on it and the
  data endpoint answers the session, saying ``signed_in`` true; a callback whose
  state was tampered with is refused with the library's state-mismatch error and
  leaves no session; and Harmonic's sign-out ends its session. Whether the next sign-in asks for the
  password again is printed and never fails it.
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
DATA_ENDPOINT = "/api/status"


@dataclass
class Outcome:
    response: httpx.Response
    prompted: bool
    landed: str | None = None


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
        """Drop Harmonic's cookies only, keeping Authelia's session."""
        app_host = urlsplit(self.app).hostname
        for cookie in list(self.client.cookies.jar):
            if cookie.domain.lstrip(".") == app_host:
                self.client.cookies.jar.clear(cookie.domain, cookie.path, cookie.name)

    def sign_in(self, start: str, *, tamper_state: bool = False) -> Outcome:
        """Walk one sign-in from Harmonic's page ``start`` until it lands on a page."""
        issuer_host = urlsplit(self.issuer).netloc
        app_host = urlsplit(self.app).netloc
        prompted = False
        response = self.hop("GET", f"{self.app}{start}")
        for _ in range(MAX_HOPS):
            if not response.is_redirect:
                return Outcome(response, prompted)
            target = urljoin(str(response.url), response.headers["location"])
            parts = urlsplit(target)
            query = parse_qs(parts.query)
            if parts.netloc == app_host and not parts.path.startswith("/auth/"):
                return Outcome(response, prompted, landed=parts.path)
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
            if tamper_state and parts.netloc == app_host and parts.path == "/auth/callback":
                query["state"] = [query["state"][0][::-1] + "x"]
                target = urlunsplit(parts._replace(query=urlencode(query, doseq=True)))
                print("       state tampered before the callback", flush=True)
            response = self.hop("GET", target)
        raise RuntimeError(f"sign-in did not settle within {MAX_HOPS} hops")

    def read_data(self) -> httpx.Response:
        return self.hop("GET", f"{self.app}{DATA_ENDPOINT}")


def detail(response: httpx.Response) -> object:
    if not response.headers.get("content-type", "").startswith("application/json"):
        return None
    return response.json().get("detail")


def observe(what: str, step) -> None:
    """Run one observation-only step; one that cannot be made is printed, never raised."""
    try:
        step()
    except Exception as error:
        print(f"  observed: {what} could not be observed: {type(error).__name__}: {error}", flush=True)


def discovery(settings: dict) -> int:
    url = f"{settings['issuer']}/.well-known/openid-configuration"
    print(f"discovery document ({url}):")

    def read() -> None:
        document = httpx.get(url, verify=ssl.create_default_context(cafile=settings["ca_file"]), timeout=30).json()
        for key in ("issuer", "authorization_endpoint", "token_endpoint", "jwks_uri",
                    "code_challenge_methods_supported", "scopes_supported"):
            print(f"  {key}: {json.dumps(document.get(key))}")
        print(f"  end_session_endpoint listed: {'end_session_endpoint' in document}")

    observe("the discovery document", read)
    return 0


def prove(settings: dict) -> int:
    browser = Browser(settings)
    failures = []

    print("a data endpoint with no session:")
    refused = browser.read_data()
    print(f"       answer: {refused.status_code} {json.dumps(detail(refused))}")
    if refused.status_code == 401 and (detail(refused) or {}).get("sign_in") == "/auth/sign-in":
        print("PASS refused naming the sign-in route")
    else:
        failures.append(f"no session: {refused.status_code}, not 401 naming /auth/sign-in")

    print("sign in to Harmonic from the Day tab:")
    outcome = browser.sign_in("/day")
    print(f"       landed on: {outcome.landed}; asked for the password: {outcome.prompted}")
    answer = browser.read_data()
    if outcome.landed == "/day" and answer.status_code == 200:
        print(f"PASS signed in to Harmonic: landed on /day, and GET {DATA_ENDPOINT} answered "
              f"{answer.status_code} with the session ({', '.join(sorted(answer.json()))})")
    else:
        failures.append(f"sign-in: landed on {outcome.landed}, {DATA_ENDPOINT} answered {answer.status_code}")
    signed_in = answer.json().get("signed_in") if answer.status_code == 200 else None
    if signed_in is True:
        print(f"PASS signed in, as the status read says: GET {DATA_ENDPOINT} answered signed_in true")
    else:
        failures.append(f"signed in: {DATA_ENDPOINT} answered signed_in {json.dumps(signed_in)}, not true")

    print("tampered callback:")
    browser.forget_app()
    tampered = browser.sign_in("/day", tamper_state=True)
    print(f"       answer: {tampered.response.status_code} {tampered.response.text}")
    after = browser.read_data()
    if (tampered.response.status_code == 400 and (detail(tampered.response) or {}).get("error") == "mismatching_state"
            and after.status_code == 401):
        print(f"PASS tamper refused by the library's state check, and {DATA_ENDPOINT} still answered {after.status_code}")
    else:
        failures.append(f"tampered callback: {tampered.response.status_code}, then {after.status_code}")

    print("Harmonic's sign-out:")
    browser.forget_app()
    browser.sign_in("/")
    out = browser.hop("GET", f"{browser.app}/auth/sign-out")
    print(f"       answer: {out.status_code} {out.text if out.status_code == 200 else ''}")
    after = browser.read_data()
    if after.status_code == 401:
        print(f"PASS signed out: {DATA_ENDPOINT} answered {after.status_code}")
    else:
        failures.append(f"sign-out: {DATA_ENDPOINT} answered {after.status_code}")

    def sign_in_again() -> None:
        again = browser.sign_in("/")
        print(f"  observed: after Harmonic's sign-out, the next sign-in asked for the password: {again.prompted}")

    print("a sign-in after Harmonic's sign-out:")
    observe("a sign-in after Harmonic's sign-out", sign_in_again)

    for failure in failures:
        print(f"FAIL {failure}")
    return 1 if failures else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("settings", type=Path, help="proof.json from authelia_config")
    modes = parser.add_subparsers(dest="mode", required=True)
    modes.add_parser("discovery")
    modes.add_parser("prove")
    args = parser.parse_args(argv)
    settings = json.loads(args.settings.read_text())
    if args.mode == "discovery":
        return discovery(settings)
    return prove(settings)


if __name__ == "__main__":
    sys.exit(main())
