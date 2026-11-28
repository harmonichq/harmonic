"""Write a complete Authelia configuration for the sign-in proof (#534).

    python -m tests.sign_in.authelia_config OUT --authelia "docker run --rm IMAGE authelia"

``--authelia`` is the command prefix that runs Authelia's own CLI; the user's
password and the client secret are hashed with its ``crypto hash generate``,
never here. Everything else is generated in Python, fresh per run, into OUT:

* ``config/`` — ``configuration.yml``, the users file, the TLS key and
  certificate (mounted at ``/config``);
* ``secrets/`` — one file per secret Authelia reads through a ``*_FILE``
  environment variable (mounted at ``/secrets``), listed in ``authelia.env``;
* ``data/`` — the SQLite storage and the notifier's file (mounted at ``/data``);
* ``variants/`` — the same configuration over plain HTTP and over localhost,
  for ``authelia config validate`` to accept or refuse;
* ``proof.json`` — what the relying party and the driver read: addresses, the
  client id, the synthetic username, and paths to the files holding the
  plaintext client secret, the user's password, the session key and the CA.

The configuration is written as JSON, which is YAML. It prints the inventory of
what Authelia requires and how each is supplied — names only, never a value.
"""

from __future__ import annotations

import argparse
import datetime
import json
import secrets
import shlex
import string
import subprocess
import sys
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

AUTHELIA_HOST = "auth.example.com"
AUTHELIA_PORT = 9091
APP_BASE = "http://127.0.0.1:8000"
CLIENT_ID = "harmonic-sign-in-proof"
USERNAME = "proof-user"
DISPLAY_NAME = "Proof User"
EMAIL = "proof-user@example.com"

# Each secret Authelia reads from a file named by its environment variable,
# per its secrets documentation (configuration/methods/secrets).
SECRET_FILES = {
    "session_secret": ("session.secret", "AUTHELIA_SESSION_SECRET_FILE"),
    "storage_encryption_key": ("storage.encryption_key", "AUTHELIA_STORAGE_ENCRYPTION_KEY_FILE"),
    "reset_password_jwt_secret": (
        "identity_validation.reset_password.jwt_secret",
        "AUTHELIA_IDENTITY_VALIDATION_RESET_PASSWORD_JWT_SECRET_FILE",
    ),
    "oidc_hmac_secret": (
        "identity_providers.oidc.hmac_secret",
        "AUTHELIA_IDENTITY_PROVIDERS_OIDC_HMAC_SECRET_FILE",
    ),
}


def random_text(length: int) -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


def authelia_digest(authelia: list[str], algorithm: list[str], plaintext: str) -> str:
    """Hash ``plaintext`` with Authelia's own command and return its digest."""
    run = subprocess.run(
        [*authelia, "crypto", "hash", "generate", *algorithm, "--password", plaintext],
        capture_output=True, text=True, check=False,
    )
    for line in run.stdout.splitlines():
        if line.startswith("Digest: "):
            return line.removeprefix("Digest: ").strip()
    shown = "\n".join(
        " ".join("<redacted>" if "$" in word or plaintext in word else word for word in line.split())
        for line in (run.stdout + run.stderr).splitlines()
    )
    raise SystemExit(f"authelia crypto hash generate {' '.join(algorithm)}: no Digest line "
                     f"(exit {run.returncode}):\n{shown}")


def pem_key(key: rsa.RSAPrivateKey) -> bytes:
    return key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    )


def certificates() -> tuple[bytes, bytes, bytes]:
    """A throwaway CA and a server certificate for AUTHELIA_HOST it signed.

    Returns ``(ca_pem, server_cert_pem, server_key_pem)``.
    """
    now = datetime.datetime.now(datetime.timezone.utc)
    ca_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    ca_name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Sign-in proof CA")])
    ca = (
        x509.CertificateBuilder()
        .subject_name(ca_name).issuer_name(ca_name)
        .public_key(ca_key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(minutes=5))
        .not_valid_after(now + datetime.timedelta(days=1))
        .add_extension(x509.BasicConstraints(ca=True, path_length=0), critical=True)
        .add_extension(x509.KeyUsage(
            digital_signature=False, content_commitment=False, key_encipherment=False,
            data_encipherment=False, key_agreement=False, key_cert_sign=True, crl_sign=True,
            encipher_only=False, decipher_only=False), critical=True)
        .add_extension(x509.SubjectKeyIdentifier.from_public_key(ca_key.public_key()), critical=False)
        .sign(ca_key, hashes.SHA256())
    )
    server_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    server = (
        x509.CertificateBuilder()
        .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, AUTHELIA_HOST)]))
        .issuer_name(ca_name)
        .public_key(server_key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(minutes=5))
        .not_valid_after(now + datetime.timedelta(days=1))
        .add_extension(x509.SubjectAlternativeName([x509.DNSName(AUTHELIA_HOST)]), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
        .add_extension(x509.SubjectKeyIdentifier.from_public_key(server_key.public_key()), critical=False)
        .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca_key.public_key()), critical=False)
        .sign(ca_key, hashes.SHA256())
    )
    pem = serialization.Encoding.PEM
    return ca.public_bytes(pem), server.public_bytes(pem), pem_key(server_key)


def configuration(*, authelia_url: str, cookie_domain: str, tls: bool,
                  client_secret_digest: str, jwk_pem: str) -> dict:
    config = {
        "server": {"address": f"tcp://0.0.0.0:{AUTHELIA_PORT}/"},
        "log": {"level": "debug"},
        "authentication_backend": {"file": {"path": "/config/users.yml"}},
        "access_control": {"default_policy": "one_factor"},
        "session": {"cookies": [{"domain": cookie_domain, "authelia_url": authelia_url}]},
        "storage": {"local": {"path": "/data/db.sqlite3"}},
        "notifier": {"filesystem": {"filename": "/data/notification.txt"}},
        "identity_providers": {"oidc": {
            "jwks": [{"algorithm": "RS256", "use": "sig", "key": jwk_pem}],
            "clients": [{
                "client_id": CLIENT_ID,
                "client_name": "Sign-in proof",
                "client_secret": client_secret_digest,
                "public": False,
                "authorization_policy": "one_factor",
                "consent_mode": "implicit",
                "require_pkce": True,
                "pkce_challenge_method": "S256",
                "redirect_uris": [f"{APP_BASE}/callback"],
                "scopes": ["openid", "profile", "email"],
                "grant_types": ["authorization_code"],
                "response_types": ["code"],
                "token_endpoint_auth_method": "client_secret_basic",
            }],
        }},
    }
    if tls:
        config["server"]["tls"] = {"key": "/config/tls.key", "certificate": "/config/tls.crt"}
    return config


def write(path: Path, data: bytes | str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data.encode() if isinstance(data, str) else data)
    path.chmod(0o644)


def generate(out: Path, authelia: list[str]) -> None:
    password = random_text(32)
    client_secret = random_text(72)
    password_digest = authelia_digest(authelia, ["argon2"], password)
    client_secret_digest = authelia_digest(authelia, ["pbkdf2", "--variant", "sha512"], client_secret)

    ca_pem, server_pem, server_key_pem = certificates()
    jwk_pem = pem_key(rsa.generate_private_key(public_exponent=65537, key_size=2048)).decode()

    authelia_url = f"https://{AUTHELIA_HOST}:{AUTHELIA_PORT}"
    main = configuration(authelia_url=authelia_url, cookie_domain=AUTHELIA_HOST, tls=True,
                         client_secret_digest=client_secret_digest, jwk_pem=jwk_pem)
    write(out / "config" / "configuration.yml", json.dumps(main, indent=2))
    write(out / "config" / "users.yml", json.dumps({"users": {USERNAME: {
        "disabled": False, "displayname": DISPLAY_NAME, "email": EMAIL,
        "groups": [], "password": password_digest,
    }}}, indent=2))
    write(out / "config" / "tls.crt", server_pem)
    write(out / "config" / "tls.key", server_key_pem)

    variants = {
        "plain-http": configuration(
            authelia_url=f"http://{AUTHELIA_HOST}:{AUTHELIA_PORT}", cookie_domain=AUTHELIA_HOST,
            tls=False, client_secret_digest=client_secret_digest, jwk_pem=jwk_pem),
        "localhost": configuration(
            authelia_url=f"https://localhost:{AUTHELIA_PORT}", cookie_domain="localhost",
            tls=True, client_secret_digest=client_secret_digest, jwk_pem=jwk_pem),
    }
    for name, variant in variants.items():
        write(out / "variants" / name / "configuration.yml", json.dumps(variant, indent=2))

    env_lines = []
    for name, (_key, variable) in SECRET_FILES.items():
        write(out / "secrets" / name, random_text(64))
        env_lines.append(f"{variable}=/secrets/{name}")
    write(out / "authelia.env", "\n".join(env_lines) + "\n")
    (out / "data").mkdir(parents=True, exist_ok=True)
    (out / "data").chmod(0o777)

    write(out / "relying-party" / "client_secret", client_secret)
    write(out / "relying-party" / "session_key", random_text(64))
    write(out / "user_password", password)
    write(out / "ca.crt", ca_pem)
    write(out / "proof.json", json.dumps({
        "issuer": authelia_url,
        "app": APP_BASE,
        "client_id": CLIENT_ID,
        "username": USERNAME,
        "client_secret_file": str(out / "relying-party" / "client_secret"),
        "session_key_file": str(out / "relying-party" / "session_key"),
        "password_file": str(out / "user_password"),
        "ca_file": str(out / "ca.crt"),
    }, indent=2))

    print("What Authelia is given, and how (names only):")
    print("  user password            argon2 digest from `authelia crypto hash generate argon2`, "
          "in the users file (authentication_backend.file.path)")
    print("  client secret            pbkdf2-sha512 digest from `authelia crypto hash generate pbkdf2`, "
          "at identity_providers.oidc.clients[].client_secret")
    for name, (key, variable) in SECRET_FILES.items():
        print(f"  {name:<24} {key}, through {variable}")
    print("  oidc signing key         RSA 2048 PEM inline at identity_providers.oidc.jwks[].key "
          "(no *_FILE variable is documented for it)")
    print("  tls key and certificate  server.tls.key and server.tls.certificate, file paths")
    print(f"Wrote the configuration for {authelia_url}, client {CLIENT_ID}, user {USERNAME}, to {out}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("out", type=Path, help="directory to write into")
    parser.add_argument("--authelia", required=True,
                        help='command prefix running Authelia\'s CLI, e.g. "docker run --rm IMAGE authelia"')
    args = parser.parse_args(argv)
    generate(args.out.resolve(), shlex.split(args.authelia))
    return 0


if __name__ == "__main__":
    sys.exit(main())
