"""A throwaway relying party for the sign-in proof (#534): Authlib over Authelia.

    uv run --extra api --with authlib --with itsdangerous \\
        python -m tests.sign_in.relying_party OUT/proof.json [--port 8000]

A minimal FastAPI app. Starlette's SessionMiddleware holds the browser's only
state, a signed session cookie; Authlib's OAuth client, registered from the
provider's discovery document, does every protocol step: PKCE S256, the state
and nonce, the token exchange and the ID token's validation. The session keeps
only the subject and the username.

* ``GET /sign-in`` redirects to the provider's authorization endpoint;
* ``GET /callback`` completes the sign-in, or answers 400 naming the library's
  error, as for a callback whose state was tampered with;
* ``GET /whoami`` answers the subject and username, or 401 without a session;
* ``POST /sign-out`` ends this app's session only.

It prints the claims each sign-in returns: a synthetic user's, in a public log.
"""

from __future__ import annotations

import argparse
import json
import ssl
import sys
from pathlib import Path

import uvicorn
from authlib.integrations.starlette_client import OAuth, OAuthError
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, RedirectResponse
from starlette.middleware.sessions import SessionMiddleware


def create_app(settings: dict) -> FastAPI:
    app = FastAPI()
    app.add_middleware(
        SessionMiddleware,
        secret_key=Path(settings["session_key_file"]).read_text(),
        same_site="lax",
        https_only=False,
    )
    oauth = OAuth()
    oauth.register(
        "authelia",
        client_id=settings["client_id"],
        client_secret=Path(settings["client_secret_file"]).read_text(),
        server_metadata_url=f"{settings['issuer']}/.well-known/openid-configuration",
        client_kwargs={
            "scope": "openid profile email",
            "code_challenge_method": "S256",
            "verify": ssl.create_default_context(cafile=settings["ca_file"]),
        },
    )
    redirect_uri = f"{settings['app']}/callback"

    @app.get("/sign-in")
    async def sign_in(request: Request):
        return await oauth.authelia.authorize_redirect(request, redirect_uri)

    @app.get("/callback")
    async def callback(request: Request):
        try:
            token = await oauth.authelia.authorize_access_token(request)
        except OAuthError as error:
            print(f"rp: callback rejected: {type(error).__name__}: {error}", flush=True)
            return JSONResponse(
                {"error": type(error).__name__, "oauth_error": error.error,
                 "description": error.description},
                status_code=400,
            )
        id_claims = dict(token["userinfo"])
        userinfo = dict(await oauth.authelia.userinfo(token=token))
        print(f"rp: id token claims: {json.dumps(id_claims, sort_keys=True)}", flush=True)
        print(f"rp: userinfo claims: {json.dumps(userinfo, sort_keys=True)}", flush=True)
        request.session.clear()
        request.session["user"] = {
            "sub": id_claims["sub"],
            "username": id_claims.get("preferred_username") or userinfo.get("preferred_username"),
        }
        return RedirectResponse("/whoami", status_code=303)

    @app.get("/whoami")
    async def whoami(request: Request):
        user = request.session.get("user")
        if user is None:
            return JSONResponse({"error": "not signed in"}, status_code=401)
        return user

    @app.post("/sign-out")
    async def sign_out(request: Request):
        request.session.clear()
        return JSONResponse({"signed_out": True})

    return app


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("settings", type=Path, help="proof.json from authelia_config")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args(argv)
    settings = json.loads(args.settings.read_text())
    # No access log: a callback's query string carries the authorization code.
    uvicorn.run(create_app(settings), host="127.0.0.1", port=args.port, access_log=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
