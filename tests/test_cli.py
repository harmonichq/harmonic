import os
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path

from ciq_autotune.cli import _load_env, main


class LoadEnvTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.env_path = Path(self.tmp.name) / ".env"
        self._saved = {k: os.environ.get(k) for k in
                       ("TIMEZONE_NAME", "CIQ_DB", "_LOAD_ENV_PRESET")}
        for k in self._saved:
            os.environ.pop(k, None)

    def tearDown(self):
        for k, v in self._saved.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.tmp.cleanup()

    def _write(self, text: str) -> str:
        self.env_path.write_text(text)
        return str(self.env_path)

    def test_populates_environ(self):
        path = self._write("TIMEZONE_NAME=America/Phoenix\nCIQ_DB=/tmp/x.db\n")
        _load_env(path)
        self.assertEqual(os.environ["TIMEZONE_NAME"], "America/Phoenix")
        self.assertEqual(os.environ["CIQ_DB"], "/tmp/x.db")

    def test_does_not_override_existing(self):
        os.environ["_LOAD_ENV_PRESET"] = "shell-wins"
        path = self._write("_LOAD_ENV_PRESET=file-loses\n")
        _load_env(path)
        self.assertEqual(os.environ["_LOAD_ENV_PRESET"], "shell-wins")

    def test_skips_comments_blanks_and_quotes(self):
        path = self._write('# comment\n\nTIMEZONE_NAME="Europe/London"\n')
        _load_env(path)
        self.assertEqual(os.environ["TIMEZONE_NAME"], "Europe/London")

    def test_missing_file_is_noop(self):
        _load_env(str(Path(self.tmp.name) / "nope.env"))
        self.assertIsNone(os.environ.get("TIMEZONE_NAME"))


class _Opened(Exception):
    """Carries the path a subcommand tried to open, without touching a DB."""

    def __init__(self, path):
        super().__init__(path)
        self.path = path


def _raise_opened(path):
    raise _Opened(path)


class DbResolutionTest(unittest.TestCase):
    """#14: --db wins when typed, else HARMONIC_DB (then CIQ_DB), else the default."""

    def setUp(self):
        self._saved = {k: os.environ.get(k) for k in ("HARMONIC_DB", "CIQ_DB")}
        for k in self._saved:
            os.environ.pop(k, None)

    def tearDown(self):
        for k, v in self._saved.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v

    def _opened_by(self, argv):
        from unittest.mock import patch

        with patch("ciq_autotune.cli.Store") as store:
            store.open.side_effect = _raise_opened
            with self.assertRaises(_Opened) as caught:
                main(argv)
        return caught.exception.path

    def test_analyze_honours_environment_variable(self):
        os.environ["HARMONIC_DB"] = "/somewhere/else/mine.db"
        self.assertEqual(self._opened_by(["analyze"]), "/somewhere/else/mine.db")

    def test_typed_flag_beats_environment_variable(self):
        os.environ["HARMONIC_DB"] = "/somewhere/else/mine.db"
        self.assertEqual(self._opened_by(["analyze", "--db", "/explicit/path.db"]),
                         "/explicit/path.db")

    def test_default_unchanged_when_nothing_set(self):
        self.assertEqual(self._opened_by(["analyze"]), "tconnect-data/ciq.db")

    def test_legacy_alias_still_works_and_loses_to_canonical(self):
        os.environ["CIQ_DB"] = "/legacy/spelling.db"
        with self.assertLogs("ciq_autotune.config", level="WARNING") as logs:
            self.assertEqual(self._opened_by(["backtest"]), "/legacy/spelling.db")
        self.assertTrue(any("deprecated" in line for line in logs.output))
        os.environ["HARMONIC_DB"] = "/canonical/wins.db"
        self.assertEqual(self._opened_by(["backtest"]), "/canonical/wins.db")

    def test_serve_passes_resolved_path_to_app_factory(self):
        from unittest.mock import MagicMock, patch

        os.environ["HARMONIC_DB"] = "/somewhere/else/mine.db"
        with patch("ciq_autotune.api.create_app") as create_app, \
             patch("uvicorn.run"), redirect_stdout(StringIO()) as banner:
            create_app.return_value = MagicMock()
            main(["serve", "--no-fetch"])
            _, kwargs = create_app.call_args
        self.assertEqual(kwargs.get("db_path"), "/somewhere/else/mine.db")
        self.assertIn("/somewhere/else/mine.db", banner.getvalue())

    def _serve(self, *flags):
        """What ``serve`` answers with these flags, and whether it ever bound."""
        from unittest.mock import patch

        with patch("ciq_autotune.api.create_app"), patch("uvicorn.run") as run, \
             redirect_stdout(StringIO()), redirect_stderr(StringIO()) as errors:
            code = main(["serve", "--no-fetch", *flags])
        return code, run.called, errors.getvalue()

    def test_serve_refuses_to_bind_beyond_loopback_with_no_token(self):
        for flags in (["--host", "0.0.0.0"], ["--host", "0.0.0.0", "--token", ""],
                      ["--host", "::"], ["--host", "myhost.example"]):
            code, bound, errors = self._serve(*flags)
            self.assertEqual(code, 1, flags)
            self.assertFalse(bound, flags)
            self.assertIn("HARMONIC_API_TOKEN", errors, flags)

    def test_serve_binds_beyond_loopback_with_a_token(self):
        self.assertEqual(self._serve("--host", "0.0.0.0", "--token", "t")[:2], (0, True))
        os.environ["HARMONIC_API_TOKEN"] = "from-the-environment"
        self.addCleanup(os.environ.pop, "HARMONIC_API_TOKEN", None)
        self.assertEqual(self._serve("--host", "0.0.0.0")[:2], (0, True))

    def test_serve_binds_loopback_with_no_token(self):
        for host in ("127.0.0.1", "::1", "localhost"):
            self.assertEqual(self._serve("--host", host, "--token", "")[:2], (0, True), host)

    def _with_sign_in(self, **settings):
        settings = {"HARMONIC_OIDC_ISSUER": "https://auth.example.com",
                    "HARMONIC_OIDC_CLIENT_ID": "harmonic",
                    "HARMONIC_OIDC_CLIENT_SECRET": "client-secret-for-a-test",
                    "HARMONIC_PUBLIC_URL": "https://harmonic.example.com", **settings}
        for name, value in settings.items():
            os.environ[name] = value
            self.addCleanup(os.environ.pop, name, None)

    def test_serve_refusal_names_the_sign_in_settings(self):
        errors = self._serve("--host", "0.0.0.0")[2]
        self.assertIn("HARMONIC_API_TOKEN", errors)
        self.assertIn("HARMONIC_OIDC_ISSUER", errors)

    def test_serve_binds_beyond_loopback_with_sign_in_and_no_token(self):
        from unittest.mock import patch

        self._with_sign_in()
        with patch("ciq_autotune.api.create_app"), patch("uvicorn.run") as run, \
             redirect_stdout(StringIO()):
            self.assertEqual(main(["serve", "--no-fetch", "--host", "0.0.0.0"]), 0)
        # A callback's query string carries an authorization code: no access log.
        self.assertIs(run.call_args.kwargs["access_log"], False)

    def test_serve_refuses_sign_in_without_its_libraries_before_it_serves(self):
        import tempfile
        from unittest.mock import patch

        self._with_sign_in()
        hidden = {name: None for name in ("authlib", "authlib.integrations.starlette_client",
                                          "ciq_autotune.sign_in")}
        with tempfile.TemporaryDirectory() as data, patch.dict("sys.modules", hidden), \
                patch("uvicorn.run") as run, redirect_stdout(StringIO()) as printed, \
                redirect_stderr(StringIO()) as errors:
            os.environ["HARMONIC_SECRET_KEY"] = os.path.join(data, "secret.key")
            self.addCleanup(os.environ.pop, "HARMONIC_SECRET_KEY", None)
            code = main(["serve", "--no-fetch", "--token", "t", "--db", os.path.join(data, "h.sqlite")])
        self.assertEqual(code, 1)
        self.assertFalse(run.called)
        self.assertNotIn("Serving", printed.getvalue())
        self.assertEqual(errors.getvalue().strip().splitlines(), [
            "error: sign-in needs Python 3.11 or newer and the 'api' extra (`uv sync --extra api`)."])

    def test_serve_refuses_a_partial_sign_in_naming_what_is_missing(self):
        self._with_sign_in(HARMONIC_OIDC_CLIENT_SECRET="")
        code, bound, errors = self._serve("--token", "t")
        self.assertEqual((code, bound), (1, False))
        self.assertIn("HARMONIC_OIDC_CLIENT_SECRET", errors)
        self.assertNotIn("client-secret-for-a-test", errors)


class FetchWindowTest(unittest.TestCase):
    """ADR 443: ``fetch --days`` ends its window on the pump's day or UTC's,
    whichever is later, with the process a day behind the pump."""

    def test_days_window_ends_no_earlier_than_the_pump_day(self):
        from datetime import timedelta
        from unittest.mock import patch

        from tests.test_wall_clock import (
            PROCESS_ZONE, PUMP_ZONE, assert_window_end, pin_process_zone, pin_pump_zone,
        )
        pin_process_zone(self, PUMP_ZONE)
        pin_pump_zone(self, PROCESS_ZONE)
        with tempfile.NamedTemporaryFile(suffix=".db") as db, \
                patch("ciq_autotune.cli._load_env"), \
                patch("ciq_autotune.sync.pull_from_tconnect", return_value={}) as pull, \
                redirect_stdout(StringIO()):
            self.assertEqual(main(["fetch", "--days", "3", "--db", db.name]), 0)
        end = pull.call_args.kwargs["end"]
        assert_window_end(self, end, PROCESS_ZONE)
        self.assertEqual(pull.call_args.kwargs["start"], end - timedelta(days=3))


class CliIdentityTest(unittest.TestCase):
    def test_help_names_harmonic_as_the_program(self):
        output = StringIO()
        with redirect_stdout(output), self.assertRaises(SystemExit) as exit_:
            main(["--help"])
        self.assertEqual(exit_.exception.code, 0)
        self.assertIn("usage: harmonic", output.getvalue())


if __name__ == "__main__":
    unittest.main()
