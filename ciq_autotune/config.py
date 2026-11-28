"""Runtime configuration with canonical Harmonic names and legacy aliases."""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass, field
from typing import Optional
from urllib.parse import urlsplit, urlunsplit

logger = logging.getLogger(__name__)

# Each legacy spelling remains only so an existing deployment can upgrade without
# changing its environment all at once. New operator-facing documentation names
# only the Harmonic variable.
_ENVIRONMENT_NAMES = {
    "db_path": ("HARMONIC_DB", "CIQ_DB"),
    "api_token": ("HARMONIC_API_TOKEN", "CIQ_API_TOKEN"),
    "secret_key_path": ("HARMONIC_SECRET_KEY", "CIQ_SECRET_KEY"),
    "no_fetch": ("HARMONIC_NO_FETCH", "CIQ_NO_FETCH"),
}

# Sign-in through an OpenID Connect provider (ADR 534): all four or none. They
# are new, so they have no legacy spelling.
SIGN_IN_SETTINGS = ("HARMONIC_OIDC_ISSUER", "HARMONIC_OIDC_CLIENT_ID",
                    "HARMONIC_OIDC_CLIENT_SECRET", "HARMONIC_PUBLIC_URL")


class ConfigurationError(RuntimeError):
    """The server cannot start with this configuration; the message names why."""


@dataclass(frozen=True)
class SignInConfiguration:
    issuer: str
    client_id: str
    client_secret: str = field(repr=False)
    public_url: str


@dataclass(frozen=True)
class RuntimeConfiguration:
    db_path: str
    api_token: Optional[str]
    secret_key_path: str
    no_fetch: bool
    sign_in: Optional[SignInConfiguration]


def _sign_in_configuration() -> Optional[SignInConfiguration]:
    """The sign-in settings when all four are set, ``None`` when none is.

    An empty value is unset. Raises :class:`ConfigurationError` naming each
    missing setting when only some are set.
    """
    values = [os.environ.get(name, "") for name in SIGN_IN_SETTINGS]
    if not any(values):
        return None
    missing = [name for name, value in zip(SIGN_IN_SETTINGS, values) if not value]
    if missing:
        raise ConfigurationError(
            f"error: sign-in is partly configured; set {', '.join(missing)} as well, "
            "or unset the other sign-in settings.")
    # The callback and the allowed Origin are this address's root: one with a
    # path, a query or a fragment can never be called back.
    public = urlsplit(values[-1])
    if public.scheme not in ("http", "https"):
        raise ConfigurationError(f"error: {SIGN_IN_SETTINGS[-1]} must be an http or https address.")
    if values[-1].rstrip("/").lower() != urlunsplit((public.scheme, public.netloc, "", "", "")).lower():
        raise ConfigurationError(
            f"error: {SIGN_IN_SETTINGS[-1]} must be the address alone (scheme, host and any port), "
            "with no path, query or fragment.")
    return SignInConfiguration(*values)


def _environment_value(name: str, default: Optional[str] = None) -> Optional[str]:
    canonical, legacy = _ENVIRONMENT_NAMES[name]
    if canonical in os.environ:
        return os.environ[canonical]
    if legacy in os.environ:
        logger.warning("%s is deprecated; use %s instead", legacy, canonical)
        return os.environ[legacy]
    return default


def resolve_db_path(flag_value: Optional[str], default_db: str) -> str:
    """Resolve the database path for the command line.

    An explicitly typed ``--db`` wins; otherwise the environment
    (``HARMONIC_DB``, with the deprecated ``CIQ_DB`` alias); otherwise the
    built-in default. Decided on whether the flag was given, not truthiness,
    so a deliberately empty canonical value stays meaningful — the same rule
    the app factory applies.
    """
    if flag_value is not None:
        return flag_value
    db_path = _environment_value("db_path", default_db)
    assert db_path is not None
    return db_path


def resolve_runtime_configuration(default_db: str, default_secret_key: str) -> RuntimeConfiguration:
    """Resolve process configuration once for CLI, Docker, and direct ASGI use.

    Canonical ``HARMONIC_*`` values win even when intentionally empty; the
    ``CIQ_*`` aliases are read only when their canonical counterpart is absent.
    """
    db_path = _environment_value("db_path", default_db)
    secret_key_path = _environment_value("secret_key_path", default_secret_key)
    assert db_path is not None
    assert secret_key_path is not None
    no_fetch = _environment_value("no_fetch", "")
    return RuntimeConfiguration(
        db_path=db_path,
        api_token=_environment_value("api_token"),
        secret_key_path=secret_key_path,
        no_fetch=no_fetch.lower() in {"1", "true", "yes"},
        sign_in=_sign_in_configuration(),
    )
