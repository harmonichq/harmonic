import contextlib
import tempfile
import unittest
from datetime import datetime, timedelta
from unittest.mock import patch

try:
    from fastapi.testclient import TestClient
except ImportError:  # pragma: no cover
    TestClient = None

from tests.test_api import _seed, _token
from ciq_autotune.store import Store
from scripts.qa_e2e_cases import QA_CASES, materialize_case


WHOLE_DAY_OUTCOME_WINDOW = {"start_min": 0, "end_min": 1440}


@unittest.skipIf(TestClient is None, "api extra not installed")
class GuidanceApiTest(unittest.TestCase):
    def _case_client(self, name):
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        with Store.open(tmp.name) as store:
            materialize_case(store, next(case for case in QA_CASES if case.name == name))
        app = create_app(db_path=tmp.name, token="", enable_fetch_loop=False)
        return tmp, app, TestClient(app)

    def test_focus_read_preserves_levers_and_adds_ready_patterns(self):
        from ciq_autotune.watched_change import pinnable_levers
        _tmp, _app, client = self._case_client("showcase")
        payload = client.get("/api/focus").json()
        self.assertEqual(payload["pinnable"], sorted(pinnable_levers()))
        self.assertEqual(set(payload), {
            "focuses", "pinnable", "pinnable_patterns", "input_revision", "admission",
        })
        self.assertTrue(all(row["readiness"]["verdict"] == "ready"
                            for row in payload["pinnable_patterns"]))

    def test_pattern_focus_pin_publishes_pattern_identity(self):
        from ciq_autotune.analyzers.scenario import outcome_patterns
        with patch.dict(outcome_patterns._GATES, {"highs_after_meals": 6}):
            _tmp, app, client = self._case_client("behavioral-carb-undercount")
            token = _token(client.get("/api/guidance").json(), "pattern:highs_after_meals")
            before = app.state.result_cache.version
            response = client.post(
                "/api/focus", json={"pattern_key": "highs_after_meals",
                                     "outcome_window": WHOLE_DAY_OUTCOME_WINDOW, "state_token": token},
            )
            active = client.get("/api/guidance").json()["active_watch"]
            listed = client.get("/api/focus").json()["focuses"][0]
            resolved = client.post(f"/api/focus/{response.json()['id']}/resolve")
        self.assertEqual(response.status_code, 200, response.text)
        record = response.json()["record"]
        self.assertEqual(record["subject"], "pattern:highs_after_meals")
        self.assertEqual(record["pattern_key"], "highs_after_meals")
        self.assertEqual(active["subject"], "pattern:highs_after_meals")
        self.assertEqual(active["pattern_key"], "highs_after_meals")
        self.assertEqual(active["title"], "Carb undercount")
        self.assertEqual(active["target_metric"], "arc")
        self.assertEqual(listed["subject"], "pattern:highs_after_meals")
        self.assertEqual(resolved.status_code, 200, resolved.text)
        self.assertEqual(app.state.result_cache.version - before, 2)

    def test_a_standalone_habit_is_queued_with_its_case_file_and_trace_chart(self):
        """#528: a habit no Pattern owns is its own Queue candidate, and its case
        file serves the card's count and its trace chart (ADR 528)."""
        _tmp, _app, client = self._case_client("behavioral-missed-meal")
        candidate = next(row for row in client.get("/api/guidance").json()["candidates"]
                         if row["subject"] == "habit:missed_meal")
        self.assertEqual((candidate["kind"], candidate["admitted"], candidate["lever"]),
                         ("habit", True, "missed_meal"))
        preparation = client.get("/api/diagnose/finding-case-file-preparation").json()
        response = client.get("/api/diagnose/finding-case-file", params={
            "projection_id": preparation["projection_id"], "finding_id": "finding:missed_meal",
            "alignment": "event"})
        self.assertEqual(response.status_code, 200, response.text)
        case = response.json()
        self.assertEqual(case["summary"], {"claimed": 2, "denominator": 6, "noun": "highs"})
        traces = case["traces"]
        self.assertEqual((traces["anchor"], traces["window_min"]), ("meal_start", [-60, 300]))
        self.assertEqual(len(traces["pattern"]["episodes"]), case["summary"]["claimed"])
        self.assertEqual(traces["typical"]["anchors"], ["2024-05-26 12:00:00", "2024-05-29 10:00:00"])

    def test_pinning_a_standalone_habit_creates_a_focus_under_the_habits_own_key(self):
        """#528: Pin on a habit's card starts a Focus on that habit, never through a
        Pattern, and the Focus is served and followed up under ``habit:<lever>``."""
        _tmp, app, client = self._case_client("behavioral-missed-meal")
        roster = client.get("/api/focus").json()
        guidance = client.get("/api/guidance").json()
        before = app.state.result_cache.version
        response = client.post("/api/focus", json={
            "lever": "missed_meal", "subject": "habit:missed_meal",
            "request_id": "00000000-0000-4000-8000-000000000528",
            "input_revision": roster["input_revision"], "analysis_generation": guidance["analysis_generation"],
            "state_token": _token(guidance, "habit:missed_meal"),
        })
        self.assertEqual(response.status_code, 200, response.text)
        record = response.json()["record"]
        self.assertEqual((record["lever"], record["subject"]), ("missed_meal", "habit:missed_meal"))
        self.assertNotIn("pattern_key", record)
        self.assertEqual(record["decision_context"]["subjects"], ["habit:missed_meal"])
        self.assertNotIn("outcome_window", record["decision_context"])
        listed = client.get("/api/focus").json()["focuses"]
        self.assertEqual([(f["subject"], f["status"]) for f in listed], [("habit:missed_meal", "active")])
        active = client.get("/api/guidance").json()["active_watch"]
        self.assertEqual((active["subject"], active["title"]), ("habit:missed_meal", "Missed / unannounced meal"))
        self.assertNotIn("pattern_key", active)
        # The Changes screen follows it up as it does a Pattern's Focus: the roster
        # names it by its own key, its title is the habit's name, and before any
        # data after the pin its retained comparison waits for that data.
        changes = client.get("/api/verify/trials", params={
            "kind": "focus", "selected": str(record["id"]), "assessment": "retained"}).json()
        self.assertEqual([(f["subject"], f.get("pattern_key")) for f in changes["focuses"]],
                         [("habit:missed_meal", None)])
        detail = changes["selected"]
        self.assertEqual((detail["title"], detail["lever_title"]),
                         ("Missed / unannounced meal", "Missed / unannounced meal"))
        self.assertEqual(detail["reassessment"]["comparison"]["availability"],
                         {"state": "unavailable", "reason": "data_not_yet_arrived"})
        # Pinned again with the same request, the receipt is the same Focus.
        retried = client.post("/api/focus", json={
            "lever": "missed_meal", "subject": "habit:missed_meal",
            "request_id": "00000000-0000-4000-8000-000000000528",
            "input_revision": roster["input_revision"], "analysis_generation": guidance["analysis_generation"],
            "state_token": _token(guidance, "habit:missed_meal"),
        })
        self.assertEqual(retried.json()["record"]["id"], record["id"])
        resolved = client.post(f"/api/focus/{record['id']}/resolve")
        self.assertEqual(resolved.status_code, 200, resolved.text)
        self.assertEqual(app.state.result_cache.version - before, 2)

    def test_a_focus_recorded_before_habits_had_a_key_is_served_as_its_habit(self):
        """ADR 528: a lever Focus stored with no subject (as every one was before
        habits had a key) is listed under ``habit:<lever>``."""
        tmp, _app, client = self._case_client("behavioral-missed-meal")
        token = _token(client.get("/api/guidance").json(), "habit:missed_meal")
        self.assertEqual(client.post("/api/focus", json={"lever": "missed_meal", "state_token": token}).status_code, 200)
        with Store.open(tmp.name) as store, store.conn:
            store.conn.execute("UPDATE follow_up_records SET record_json = json_remove(record_json, '$.subject') "
                               "WHERE kind = 'focus'")
        with Store.open_readonly(tmp.name) as store:
            self.assertNotIn("subject", store.follow_up_records("focus")[0])
        listed = client.get("/api/focus").json()["focuses"]
        self.assertEqual([f["subject"] for f in listed], ["habit:missed_meal"])
        self.assertEqual(client.get("/api/guidance").json()["active_watch"]["subject"], "habit:missed_meal")

    def test_pattern_focus_accepts_a_ready_scoped_pattern_that_collapses_to_its_member(self):
        _tmp, _app, client = self._case_client("c3-pin")
        roster = client.get("/api/focus").json()
        offered = roster["pinnable_patterns"][0]
        guidance = client.get("/api/guidance").json()
        # In this window the Pattern collapses to its served child; that is not
        # permission to lose the Pattern's producer-owned admission on the write path.
        scope = {"start_min": 720, "end_min": 1080}
        response = client.post("/api/focus", json={
            "pattern_key": offered["key"], "subject": offered["subject"], "outcome_window": scope,
            "request_id": "00000000-0000-4000-8000-000000000404",
            "input_revision": roster["input_revision"], "analysis_generation": guidance["analysis_generation"],
            "state_token": _token(guidance, offered["subject"]),
        })
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["record"]["decision_context"]["outcome_window"], scope)

    def test_post_refuses_every_pattern_absent_from_get_pinnable_patterns(self):
        _tmp, _app, client = self._case_client("showcase")
        listed = {row["key"] for row in client.get(
            "/api/focus",
        ).json()["pinnable_patterns"]}
        guidance = client.get("/api/guidance").json()
        patterns = [row for row in guidance["candidates"] if row["kind"] == "pattern"]
        for pattern in patterns:
            response = client.post("/api/focus", json={
                "pattern_key": pattern["pattern_key"],
                "outcome_window": WHOLE_DAY_OUTCOME_WINDOW,
                "state_token": pattern["state_token"],
            })
            self.assertEqual(response.status_code == 200,
                             pattern["pattern_key"] in listed,
                             (pattern["pattern_key"], response.text))
            if response.status_code == 200:
                client.post(f"/api/focus/{response.json()['id']}/resolve")

    def test_post_admits_a_cause_exactly_when_get_serves_it_on_its_pattern(self):
        """ADR 666: the Focus list serves each admitted Pattern with the causes a
        Focus from it may watch, so a withheld Pattern's causes are offered nowhere."""
        for case in ("pattern-meal-two-causes", "pattern-correction-collapse"):
            _tmp, _app, client = self._case_client(case)
            listed = {row["key"]: row["levers"] for row in client.get(
                "/api/focus").json()["pinnable_patterns"]}
            findings = client.get("/api/diagnose/findings").json()
            guidance = client.get("/api/guidance").json()
            # A Pattern's causes, on its row or on the habit row it is served as.
            counters = {row["served_as"]["subject"] if row.get("served_as") else row["id"]:
                        (row.get("served_as") or row).get("cause_counts") or []
                        for row in findings["rows"]}
            tried = 0
            for pattern in findings["outcome_patterns"]:
                causes = counters.get(f"pattern:{pattern['key']}", [])
                for cause in causes:
                    lever = cause["subject"].removeprefix("habit:")
                    response = client.post("/api/focus", json={
                        "pattern_key": pattern["key"], "lever": lever,
                        "outcome_window": WHOLE_DAY_OUTCOME_WINDOW,
                        "state_token": _token(guidance, f"pattern:{pattern['key']}"),
                    })
                    tried += 1
                    self.assertEqual(response.status_code == 200,
                                     lever in listed.get(pattern["key"], []),
                                     (case, pattern["key"], lever, response.text))
                    if response.status_code == 200:
                        client.post(f"/api/focus/{response.json()['id']}/resolve")
            self.assertGreaterEqual(tried, 2, case)
        self.assertEqual(listed, {})

    def test_follow_up_writes_over_a_reconciled_frontier_read_no_history(self):
        """ADR 667: a snooze, a restore, a Focus and its End, and a Trial's End
        each read none of the history when the frontier is already reconciled,
        so each returns in the same time whatever the history's length, and each
        leaves the frontier reconciled and its own write served."""
        from unittest.mock import patch
        from ciq_autotune import watched_change

        def current(tmp):
            with Store.open_readonly(tmp.name) as store:
                return store.follow_up_frontier()["reconciled_input_revision"] == store.input_data_revision()

        def no_history(*args, **kwargs):
            raise AssertionError("the history was read")

        def reconciled(name):
            # As a sync leaves a store: its frontier reconciled at its revision.
            tmp, app, client = self._case_client(name)
            with Store.open(tmp.name) as store:
                watched_change.reconcile_ingested_follow_up(store)
            return tmp, app, client

        tmp, _app, client = reconciled("pattern-meal-two-causes")
        guidance = client.get("/api/guidance").json()
        self.assertTrue(current(tmp))
        subject = "pattern:highs_after_meals"
        with patch.object(watched_change, "_reviewable_trials", no_history):
            snoozed = client.put(f"/api/guidance/preferences/{subject}",
                                 json={"generation": guidance["analysis_generation"],
                                       "state_token": _token(guidance, subject)})
            self.assertEqual(snoozed.status_code, 200, snoozed.text)
            self.assertTrue(current(tmp))
            restored = client.delete(f"/api/guidance/preferences/{subject}")
            self.assertEqual(restored.status_code, 200, restored.text)
            self.assertTrue(current(tmp))
            pinned = client.post("/api/focus", json={
                "pattern_key": "highs_after_meals", "outcome_window": WHOLE_DAY_OUTCOME_WINDOW,
                "state_token": _token(guidance, subject)})
            self.assertEqual(pinned.status_code, 200, pinned.text)
            self.assertTrue(current(tmp))
            ended = client.post(f"/api/focus/{pinned.json()['id']}/resolve")
            self.assertEqual(ended.status_code, 200, ended.text)
            self.assertTrue(current(tmp))
        focuses = client.get("/api/focus").json()
        self.assertEqual([f["status"] for f in focuses["focuses"]], ["resolved"])
        self.assertTrue(focuses["admission"]["focus_pin"]["available"])
        self.assertFalse(client.get("/api/guidance").json()["candidates"][0]
                         .get("preference", {}).get("set_aside", False))

        tmp, _app, client = reconciled("c3-trial")
        trials = client.get("/api/verify/trials").json()
        self.assertTrue(current(tmp))
        self.assertTrue(trials["admission"]["can_finish_trial"])
        trial = trials["admission"]["active_id"]
        with patch.object(watched_change, "_reviewable_trials", no_history):
            finished = client.post(f"/api/verify/trials/{trial}/finish", json={
                "request_id": "00000000-0000-4000-8000-000000000667",
                "input_revision": trials["input_revision"]})
        self.assertEqual(finished.status_code, 200, finished.text)
        self.assertTrue(current(tmp))
        self.assertIsNone(client.get("/api/verify/trials").json()["admission"]["active_kind"])

    def test_a_build_whose_reconcile_differs_reconciles_a_current_frontier_at_start(self):
        """ADR 667: a frontier current at its revision but reconciled by an earlier
        build is reconciled again at start, before any write can take the fast
        path, so a Trial the new build finds reverted is never ended by the user."""
        from ciq_autotune import watched_change
        from ciq_autotune.api import create_app

        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        with Store.open(tmp.name) as store:
            materialize_case(store, next(case for case in QA_CASES if case.name == "c3-trial"))
        with Store.open(tmp.name) as store:  # the earlier build's reconcile, as a sync leaves it
            watched_change.reconcile_ingested_follow_up(store)
            self.assertTrue(watched_change.frontier_current(store))
            trial = store.follow_up_frontier()["trial_id"]
            self.assertIsNone(store.follow_up_record("trial", trial)["ending"].get("kind"))
            revision = store.input_data_revision()

        def reverted_a_day_in(store, record, history=None):  # the new build's detector
            return datetime.fromisoformat(record["changed_at"]) + timedelta(days=1)

        with patch.object(watched_change, "_reversal_at", reverted_a_day_in):
            with TestClient(create_app(db_path=tmp.name, token="", enable_fetch_loop=False)) as client:
                roster = client.get("/api/verify/trials").json()
                self.assertIsNone(roster["admission"]["active_kind"])
                finished = client.post(f"/api/verify/trials/{trial}/finish", json={
                    "request_id": "00000000-0000-4000-8000-000000000668",
                    "input_revision": revision})
        if finished.status_code == 200:  # write-once: the End answers the ending already stored
            self.assertEqual(finished.json()["record"]["ending"]["kind"], "reverted")
        with Store.open_readonly(tmp.name) as store:
            self.assertEqual(store.follow_up_record("trial", trial)["ending"]["kind"], "reverted")

    def test_reconciling_after_a_follow_up_write_over_a_reconciled_frontier_changes_nothing(self):
        """ADR 667: after a snooze, a restore, a Done, its Undo, a Focus, its End and
        a Trial's End over a reconciled frontier, reconciling again changes no
        record, not the frontier and not the revision, and admits the same."""
        import json
        import sqlite3
        from ciq_autotune import watched_change
        from ciq_autotune.store import wall_clock_now

        tables = ("follow_up_records", "follow_up_frontier", "focus", "plan_history",
                  "input_data_revision", "guidance_preferences")

        def reconcile_changes_nothing(tmp, step):
            copy = tempfile.NamedTemporaryFile(suffix=".sqlite")
            self.addCleanup(copy.close)
            with contextlib.closing(sqlite3.connect(tmp.name)) as src, \
                    contextlib.closing(sqlite3.connect(copy.name)) as dst:
                src.backup(dst)

            def dump():
                with contextlib.closing(sqlite3.connect(copy.name)) as conn:
                    return {t: sorted(conn.execute(f"SELECT * FROM {t}").fetchall()) for t in tables}

            with Store.open(copy.name) as store:
                self.assertTrue(watched_change.frontier_current(store), step)
                served = watched_change.follow_up_admission(store, now=store.latest_data_instant())
            before = dump()
            with Store.open(copy.name) as store:
                with store.follow_up_transaction():
                    admission = watched_change.reconcile_follow_up(
                        store, now=store.latest_data_instant(),
                        recorded_at=wall_clock_now(after=store.latest_server_stamp()))
            self.assertEqual(dump(), before, step)
            self.assertEqual(json.dumps(admission, sort_keys=True, default=str),
                             json.dumps(served, sort_keys=True, default=str), step)

        def reconciled(name):
            tmp, _app, client = self._case_client(name)
            with Store.open(tmp.name) as store:
                watched_change.reconcile_ingested_follow_up(store)
            reconcile_changes_nothing(tmp, f"{name}: reconciled")
            return tmp, client

        def ok(response, tmp, step):
            self.assertEqual(response.status_code, 200, f"{step}: {response.text}")
            reconcile_changes_nothing(tmp, step)
            return response.json()

        tmp, client = reconciled("basal-and-carb-ratio-lower")
        guidance = client.get("/api/guidance").json()
        subject = "setting:basal_rate"
        ok(client.put(f"/api/guidance/preferences/{subject}",
                      json={"generation": guidance["analysis_generation"],
                            "state_token": _token(guidance, subject)}), tmp, "snooze")
        ok(client.delete(f"/api/guidance/preferences/{subject}"), tmp, "restore")
        guidance = client.get("/api/guidance").json()
        done = ok(client.post("/api/plan/apply", json={
            "request_id": "00000000-0000-4000-8000-000000000669",
            "input_revision": guidance["input_revision"], "subject": subject,
            "analysis_generation": guidance["analysis_generation"],
            "state_token": _token(guidance, subject)}), tmp, "Done")
        ok(client.post("/api/plan/history/withdraw", json={
            "request_id": "00000000-0000-4000-8000-000000000670",
            "input_revision": client.get("/api/focus").json()["input_revision"],
            "applied_at": done["applied_at"]}), tmp, "Undo")

        tmp, client = reconciled("pattern-meal-two-causes")
        pinned = ok(client.post("/api/focus", json={
            "pattern_key": "highs_after_meals", "outcome_window": WHOLE_DAY_OUTCOME_WINDOW,
            "state_token": _token(client.get("/api/guidance").json(), "pattern:highs_after_meals")}),
            tmp, "Focus")
        ok(client.post(f"/api/focus/{pinned['id']}/resolve"), tmp, "Focus End")

        tmp, client = reconciled("c3-trial")
        trials = client.get("/api/verify/trials").json()
        ok(client.post(f"/api/verify/trials/{trials['admission']['active_id']}/finish", json={
            "request_id": "00000000-0000-4000-8000-000000000671",
            "input_revision": trials["input_revision"]}), tmp, "Trial End")

    def test_a_roster_read_during_an_end_answers_the_ended_trial(self):
        """#665: a reload while a Trial's End computes its ending assessment, before
        the End commits, waits for it and never shows the Trial as active again."""
        import threading
        from unittest.mock import patch
        from ciq_autotune import follow_up_comparison, watched_change

        tmp, _app, client = self._case_client("c3-trial")
        with Store.open(tmp.name) as store:
            watched_change.reconcile_ingested_follow_up(store)
        trials = client.get("/api/verify/trials").json()
        trial = trials["admission"]["active_id"]
        self.assertEqual(trials["admission"]["active_kind"], "trial")
        real_compare = follow_up_comparison.compare_follow_up
        assessing, reloaded = threading.Event(), threading.Event()

        def slow_compare(*args, **kwargs):
            assessing.set()
            reloaded.wait(1.0)  # the reload is sent while the End is still assessing
            return real_compare(*args, **kwargs)

        finished = {}

        def end():
            finished["response"] = client.post(f"/api/verify/trials/{trial}/finish", json={
                "request_id": "00000000-0000-4000-8000-000000000665",
                "input_revision": trials["input_revision"]})

        with patch.object(follow_up_comparison, "compare_follow_up", slow_compare):
            ending = threading.Thread(target=end)
            ending.start()
            self.assertTrue(assessing.wait(30.0), "the End never assessed")
            reading = threading.Thread(target=lambda: finished.setdefault(
                "reload", client.get("/api/verify/trials")))
            reading.start()
            reading.join(0.5)
            reloaded.set()
            ending.join(60.0)
            reading.join(60.0)
        self.assertEqual(finished["response"].status_code, 200, finished["response"].text)
        reload = finished["reload"].json()
        self.assertIsNone(reload["admission"]["active_kind"])
        self.assertEqual(next(t for t in reload["trials"] if t["id"] == trial)["ending"]["kind"],
                         "user_finished")

    def test_a_roster_read_is_not_held_behind_an_ends_history_read(self):
        """#665: an End over a frontier left behind (a sync's write, its reconcile
        still to come) reads the history first; a reload meanwhile answers
        without waiting for that read, and the End still ends the Trial."""
        import threading
        import time
        from unittest.mock import patch
        from ciq_autotune import watched_change

        tmp, _app, client = self._case_client("c3-trial")
        with Store.open(tmp.name) as store:
            watched_change.reconcile_ingested_follow_up(store)
        trials = client.get("/api/verify/trials").json()
        trial = trials["admission"]["active_id"]
        with Store.open(tmp.name) as store:  # a write whose reconcile is still to come
            store.save_guidance_preference(
                "setting:isf", decided_at="2026-01-01 00:00:00", reason=None,
                comparison_version="383:1", state={"kind": "setting"})
            self.assertFalse(watched_change.frontier_current(store))
            revision = store.input_data_revision()
        real_read = watched_change.read_follow_up_history
        reading, reloaded = threading.Event(), threading.Event()

        def slow_read(*args, **kwargs):
            reading.set()
            reloaded.wait(5.0)  # the history read lasts until the reload has answered
            return real_read(*args, **kwargs)

        finished = {}

        def end():
            finished["response"] = client.post(f"/api/verify/trials/{trial}/finish", json={
                "request_id": "00000000-0000-4000-8000-000000000672",
                "input_revision": revision})

        with patch.object(watched_change, "read_follow_up_history", slow_read):
            ending = threading.Thread(target=end)
            ending.start()
            self.assertTrue(reading.wait(30.0), "the End never read the history")
            started = time.monotonic()
            reload = client.get("/api/verify/trials")
            waited = time.monotonic() - started
            reloaded.set()
            ending.join(60.0)
        self.assertEqual(reload.status_code, 200, reload.text)
        self.assertLess(waited, 4.0, "the reload waited for the End's history read")
        self.assertEqual(finished["response"].status_code, 200, finished["response"].text)
        with Store.open_readonly(tmp.name) as store:
            self.assertEqual(store.follow_up_record("trial", trial)["ending"]["kind"], "user_finished")

    def test_pattern_pin_rechecks_readiness_on_the_write_source(self):
        import ciq_autotune.guidance as guidance_module
        from ciq_autotune.analyzers.scenario import outcome_patterns
        real_build = guidance_module.build_outcome_patterns
        calls = 0

        def crossing_build(*args, **kwargs):
            nonlocal calls
            calls += 1
            roster = real_build(*args, **kwargs)
            # Ready for the card's read and the pin's own check; withheld for its write.
            if calls > 2:
                row = next(item for item in roster
                           if item["key"] == "highs_after_meals")
                row["readiness"] = {**row["readiness"], "verdict": "withheld"}
            return roster

        with patch.dict(outcome_patterns._GATES, {"highs_after_meals": 6}), \
             patch.object(guidance_module, "build_outcome_patterns", crossing_build):
            tmp, _app, client = self._case_client("behavioral-carb-undercount")
            token = _token(client.get("/api/guidance").json(), "pattern:highs_after_meals")
            response = client.post(
                "/api/focus", json={"pattern_key": "highs_after_meals",
                                     "outcome_window": WHOLE_DAY_OUTCOME_WINDOW, "state_token": token},
            )
        self.assertEqual((response.status_code, response.json()["detail"]), (409, "ineligible_source"))
        with Store.open(tmp.name) as store:
            self.assertIsNone(store.active_focus())

    def test_preference_and_restore_writes_each_invalidate_cache(self):
        _tmp, app, client = self._case_client("behavioral-carb-undercount")
        current = client.get("/api/guidance").json()
        subject = "pattern:highs_after_meals"
        before = app.state.result_cache.version
        saved = client.put(
            f"/api/guidance/preferences/{subject}",
            json={"generation": current["analysis_generation"], "state_token": _token(current, subject)},
        )
        self.assertEqual(saved.status_code, 200, saved.text)
        self.assertEqual(app.state.result_cache.version - before, 1)
        before = app.state.result_cache.version
        restored = client.delete(f"/api/guidance/preferences/{subject}")
        self.assertEqual(restored.status_code, 200, restored.text)
        self.assertEqual(app.state.result_cache.version - before, 1)

    def test_preference_write_keeps_every_recorded_data_result(self):
        """#522, #538: a snooze writes follow-up state only, so the Overview's and
        the Day screen's results survive it, and so does the default analysis.
        #501: the Meal size card's among them, #632 the insulin figures', and #692
        the low events'."""
        import ciq_autotune.api as api_mod
        import ciq_autotune.analyzers.scenario as scenario_mod
        import ciq_autotune.outcomes as outcomes_mod
        _tmp, app, client = self._case_client("behavioral-carb-undercount")
        day = client.get("/api/status").json()["latest_data_day"]
        counts = {"outcomes": 0, "model-view": 0, "analyze": 0, "meal-size": 0, "insulin": 0,
                  "low-events": 0}

        def counting(label, real):
            def run(*args, **kwargs):
                counts[label] += 1
                return real(*args, **kwargs)
            return run

        with patch.object(outcomes_mod, "summarize_outcomes",
                          counting("outcomes", outcomes_mod.summarize_outcomes)), \
             patch.object(scenario_mod, "build_model_view",
                          counting("model-view", scenario_mod.build_model_view)), \
             patch.object(api_mod, "analyze", counting("analyze", api_mod.analyze)), \
             patch.object(api_mod, "build_meal_size_windows",
                          counting("meal-size", api_mod.build_meal_size_windows)), \
             patch.object(api_mod, "build_insulin_windows",
                          counting("insulin", api_mod.build_insulin_windows)), \
             patch.object(api_mod, "build_low_event_windows",
                          counting("low-events", api_mod.build_low_event_windows)):
            def read_all():
                for path, params in (("/api/outcomes", {"window": 14}),
                                     ("/api/model-view", {"date": day}),
                                     ("/api/analyze", {"window": 14}),
                                     ("/api/analyze", {}),
                                     ("/api/explore/meal-size", {}),
                                     ("/api/explore/insulin", {}),
                                     ("/api/explore/low-events", {})):
                    self.assertEqual(client.get(path, params=params).status_code, 200, path)
            read_all()
            self.assertEqual(counts, {"outcomes": 1, "model-view": 1, "analyze": 2, "meal-size": 1,
                                      "insulin": 1, "low-events": 1})
            current = client.get("/api/guidance").json()  # its own pooled analysis
            self.assertEqual(counts["analyze"], 3)
            saved = client.put("/api/guidance/preferences/pattern:highs_after_meals",
                               json={"generation": current["analysis_generation"],
                                     "state_token": _token(current, "pattern:highs_after_meals")})
            self.assertEqual(saved.status_code, 200, saved.text)
            # Kept in memory, not merely reloadable from the derived results.
            self.assertTrue(app.state.result_cache.contains(("meal-size",)))
            self.assertTrue(app.state.result_cache.contains(("insulin",)))
            self.assertTrue(app.state.result_cache.contains(("low-events",)))
            read_all()
            # Nothing is computed again: the default analysis is keyed by the
            # recorded-data revision, which the snooze did not advance.
            self.assertEqual(counts, {"outcomes": 1, "model-view": 1, "analyze": 3, "meal-size": 1,
                                      "insulin": 1, "low-events": 1})
            # A carb write changes recorded data, so everything is read again.
            logged = client.post("/api/carbs", json={
                "t": f"{day} 12:00:00", "grams": 10, "certainty": "exact"})
            self.assertEqual(logged.status_code, 200, logged.text)
            read_all()
            self.assertEqual(counts, {"outcomes": 2, "model-view": 2, "analyze": 5, "meal-size": 2,
                                      "insulin": 2, "low-events": 2})

    def test_a_snooze_reranks_the_queue_from_the_derived_results_without_recomputing(self):
        """#538: after a snooze the guidance ranks from the findings snapshot and the
        default analysis already derived — in this process and after a restart —
        and still sets the snoozed subject aside."""
        import ciq_autotune.api as api_mod
        import ciq_autotune.analyzers.scenario as scenario_mod
        from ciq_autotune.api import create_app
        from ciq_autotune.watched_change import reconcile_ingested_follow_up
        tmp, _app, client = self._case_client("basal-lower")
        with Store.open(tmp.name) as store:
            reconcile_ingested_follow_up(store)
        current = client.get("/api/guidance").json()
        self.assertEqual(current["disposition"], "eligible_action")
        subject = current["selected"]["subject"]
        self.assertEqual(client.get("/api/analyze").status_code, 200)
        builds = []

        def counting(label, real):
            def run(*args, **kwargs):
                builds.append(label)
                return real(*args, **kwargs)
            return run

        with patch.object(api_mod, "analyze", counting("analyze", api_mod.analyze)), \
             patch.object(scenario_mod, "build_scenarios",
                          counting("scenarios", scenario_mod.build_scenarios)), \
             patch.object(api_mod, "build_exposures",
                          counting("exposures", api_mod.build_exposures)), \
             patch.object(api_mod, "prepare_findings_projection",
                          counting("findings", api_mod.prepare_findings_projection)):
            saved = client.put(f"/api/guidance/preferences/{subject}",
                               json={"generation": current["analysis_generation"],
                                     "state_token": _token(current, subject)})
            self.assertEqual(saved.status_code, 200, saved.text)
            aside = client.get("/api/guidance").json()
            self.assertEqual(client.get("/api/diagnose/findings").status_code, 200)
            self.assertEqual(client.get("/api/analyze").status_code, 200)
            self.assertEqual(builds, [])
            restarted = TestClient(create_app(db_path=tmp.name, token="",
                                              enable_fetch_loop=False))
            after_restart = restarted.get("/api/guidance").json()
            self.assertEqual(builds, [])
        row = next(row for row in aside["candidates"] if row["subject"] == subject)
        self.assertTrue(row["preference"]["set_aside"])
        self.assertNotEqual((aside["selected"] or {}).get("subject"), subject)
        self.assertGreater(aside["input_revision"], current["input_revision"])
        self.assertNotEqual(aside["analysis_generation"], current["analysis_generation"])
        for key in ("disposition", "selected", "candidates", "input_revision"):
            self.assertEqual(after_restart[key], aside[key], key)

    #: Every Store read of follow-up state: the preferences, Focus and follow-up
    #: records, the frontier, the request receipts, the Plan draft and history,
    #: the pattern sign-offs, and the stamp floor read off the Plan and Focus rows.
    _FOLLOW_UP_READERS = (
        "guidance_preferences", "active_focus", "list_focuses", "follow_up_record",
        "follow_up_records", "follow_up_frontier", "follow_up_request",
        "get_plan_draft", "plan_history", "pattern_reviews", "latest_server_stamp",
    )

    def _follow_up_reads(self, client, reads):
        """The follow-up readers each read runs, for a client whose cache is cold."""
        calls = []

        def recording(name, real):
            def run(store, *args, **kwargs):
                calls.append(name)
                return real(store, *args, **kwargs)
            return run

        observed = {}
        with contextlib.ExitStack() as stack:
            for name in self._FOLLOW_UP_READERS:
                stack.enter_context(patch.object(
                    Store, name, recording(name, getattr(Store, name))))
            for path, params in reads:
                del calls[:]
                response = client.get(path, params=params)
                self.assertLess(response.status_code, 500, (path, response.text))
                observed[(path, tuple(sorted(params.items())))] = sorted(set(calls))
        return observed

    def test_every_result_a_follow_up_write_keeps_reads_no_follow_up_state(self):
        """#538: the results keyed by the recorded-data revision, and every result a
        follow-up write keeps, run no read of follow-up state; the ones that do are
        exactly those keyed by the input revision or dropped."""
        _tmp, _app, client = self._case_client("showcase")
        day = client.get("/api/status").json()["latest_data_day"]
        start = datetime.strptime(day, "%Y-%m-%d")
        recorded = self._follow_up_reads(client, (
            ("/api/analyze", {}), ("/api/analyze", {"pool": "true"}),
            ("/api/analyze", {"window": 14}), ("/api/analyze", {"ignore_changes": "true"}),
            ("/api/scenarios", {}), ("/api/scenarios", {"window": 14}),
            ("/api/explore/exposures", {}), ("/api/explore/time-of-day", {"days": 14}),
            ("/api/explore/insulin", {"days": 14}),
            ("/api/explore/low-events", {"days": 14}),
            ("/api/diagnose/findings", {}),
            ("/api/outcomes", {"window": 14}), ("/api/day-navigator", {}),
            ("/api/model-view", {"date": day}),
            ("/api/timeline", {"start": start.isoformat(),
                               "end": (start + timedelta(days=1)).isoformat()}),
            ("/api/catalog", {}),
        ))
        self.assertEqual({read: names for read, names in recorded.items() if names}, {})
        follow_up = self._follow_up_reads(client, (
            ("/api/verify/trials", {}), ("/api/outcomes/trend", {}),
            ("/api/pattern-sweep", {}),
        ))
        self.assertTrue(all(follow_up.values()), follow_up)

    def test_a_focus_pin_refreshes_the_watched_change(self):
        """#538: the watched change reads follow-up state, so it is not answered
        from before the pin that changed it."""
        _tmp, _app, client = self._case_client("behavioral-missed-meal")
        self.assertIsNone(client.get("/api/outcomes/trend").json()["watched_change"])
        token = _token(client.get("/api/guidance").json(), "habit:missed_meal")
        pinned = client.post("/api/focus", json={"lever": "missed_meal", "state_token": token})
        self.assertEqual(pinned.status_code, 200, pinned.text)
        watched = client.get("/api/outcomes/trend").json()["watched_change"]
        self.assertEqual(watched["lever"], "missed_meal")

    def test_preference_writes_keep_offline_guidance_reconciled(self):
        from ciq_autotune.watched_change import reconcile_ingested_follow_up
        tmp, _app, client = self._case_client("basal-lower")
        with Store.open(tmp.name) as store:
            reconcile_ingested_follow_up(store)
        current = client.get("/api/guidance").json()
        self.assertEqual(current["disposition"], "eligible_action")
        subject = current["selected"]["subject"]
        path = f"/api/guidance/preferences/{subject}"
        token = _token(current, subject)
        saved = client.put(path, json={"generation": current["analysis_generation"], "state_token": token})
        self.assertEqual(saved.status_code, 200, saved.text)
        aside = client.get("/api/guidance").json()
        self.assertEqual(aside["admission"]["state"], "available")
        self.assertNotEqual(aside["disposition"], "unavailable")
        self.assertTrue(next(row for row in aside["candidates"]
                             if row["subject"] == subject)["preference"]["set_aside"])
        self.assertGreater(aside["input_revision"], current["input_revision"])
        stale = client.put(path, json={"generation": current["analysis_generation"], "state_token": token})
        self.assertEqual(stale.status_code, 409)
        restored = client.delete(path)
        self.assertEqual(restored.status_code, 200, restored.text)
        after = client.get("/api/guidance").json()
        self.assertEqual(after["disposition"], "eligible_action")
        self.assertEqual(after["selected"]["subject"], subject)
        self.assertGreater(after["input_revision"], aside["input_revision"])
        with Store.open_readonly(tmp.name) as store:
            self.assertEqual(store.follow_up_frontier()["reconciled_input_revision"],
                             store.input_data_revision())

    def test_failed_pattern_migration_leaves_readable_rows_and_serves(self):
        import ciq_autotune.api as api_module
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        with Store.open(tmp.name) as store:
            materialize_case(store, next(
                case for case in QA_CASES if case.name == "behavioral-carb-undercount"
            ))
            store.save_guidance_preference(
                "habit:carb_undercount", decided_at="2026-01-02 00:00:00",
                reason="later", comparison_version="383:1",
                state={"kind": "habit", "action": {
                    "action_id": "habit:carb_undercount"}, "seriousness": "low"},
            )
            store.conn.execute("PRAGMA user_version = 0")
        with self.assertLogs("ciq_autotune.api", level="ERROR") as logs, \
             patch.object(api_module, "analyze", side_effect=RuntimeError("boom")):
            app = create_app(db_path=tmp.name, token="", enable_fetch_loop=False)
        self.assertEqual(sum("migration remains pending" in row for row in logs.output), 1)
        with Store.open(tmp.name) as store:
            self.assertTrue(store.pattern_migration_pending())
            self.assertEqual(store.conn.execute(
                "PRAGMA user_version"
            ).fetchone()[0], 393)
            self.assertEqual(
                [row["subject"] for row in store.guidance_preferences()],
                ["habit:carb_undercount"],
            )
        response = TestClient(app).get("/api/guidance")
        self.assertEqual(response.status_code, 200, response.text)
        retry = create_app(db_path=tmp.name, token="", enable_fetch_loop=False)
        with Store.open(tmp.name) as store:
            self.assertFalse(store.pattern_migration_pending())
            self.assertEqual(
                [row["subject"] for row in store.guidance_preferences()],
                ["pattern:highs_after_meals"],
            )
        self.assertEqual(retry.state.result_cache.version, 1)

    def test_healthy_pattern_migration_is_noop_on_second_startup(self):
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        with Store.open(tmp.name) as store:
            materialize_case(store, next(
                case for case in QA_CASES if case.name == "behavioral-carb-undercount"
            ))
            store.save_guidance_preference(
                "habit:carb_undercount", decided_at="2026-01-02 00:00:00",
                reason="later", comparison_version="383:1",
                state={"kind": "habit"},
            )
            store.conn.execute("PRAGMA user_version = 0")
        first = create_app(db_path=tmp.name, token="", enable_fetch_loop=False)
        with Store.open(tmp.name) as store:
            revision = store.input_data_revision()
            rows = store.guidance_preferences()
        second = create_app(db_path=tmp.name, token="", enable_fetch_loop=False)
        with Store.open(tmp.name) as store:
            self.assertEqual(store.input_data_revision(), revision)
            self.assertEqual(store.guidance_preferences(), rows)
            self.assertFalse(store.pattern_migration_pending())
        self.assertEqual(first.state.result_cache.version, 1)
        self.assertEqual(second.state.result_cache.version, 0)

    def test_empty_store_is_explicitly_unavailable_not_an_investigation(self):
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        with Store.open(tmp.name):
            pass
        response = TestClient(create_app(
            db_path=tmp.name, token="", enable_fetch_loop=False,
        )).get("/api/guidance")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["disposition"], "unavailable")
        self.assertIsNone(response.json()["selected"])
        self.assertIsNotNone(response.json()["unavailable"])

    def test_read_is_authenticated_and_returns_a_versioned_public_shape(self):
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        _seed(tmp.name)
        client = TestClient(create_app(db_path=tmp.name, token="secret", enable_fetch_loop=False))
        self.assertEqual(client.get("/api/guidance").status_code, 401)
        response = client.get("/api/guidance", headers={"Authorization": "Bearer secret"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["schema"], "guidance-v2")

    def test_preference_put_delete_are_authenticated_and_generation_bound(self):
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        _seed(tmp.name)
        client = TestClient(create_app(db_path=tmp.name, token="secret", enable_fetch_loop=False))
        headers = {"Authorization": "Bearer secret"}
        read = client.get("/api/guidance", headers=headers).json()
        subject = read["candidates"][0]["subject"]
        path = f"/api/guidance/preferences/{subject}"
        self.assertEqual(client.put(path, json={"generation": read["analysis_generation"]}).status_code, 401)
        token = _token(read, subject)
        self.assertEqual(client.put(path, headers=headers, json={"generation": "stale", "state_token": token}).status_code, 409)
        self.assertEqual(client.put("/api/guidance/preferences/unknown", headers=headers,
                                    json={"generation": read["analysis_generation"], "state_token": token}).status_code, 404)
        self.assertEqual(client.put(path, headers=headers, json={
            "generation": read["analysis_generation"], "reason": "later", "state_token": token}).status_code, 200)
        after = client.get("/api/guidance", headers=headers).json()
        row = next(row for row in after["candidates"] if row["subject"] == subject)
        self.assertTrue(row["preference"]["set_aside"])
        self.assertEqual(row["decision"]["reason"], "later")
        self.assertNotEqual(after["analysis_generation"], read["analysis_generation"])

        reopened = TestClient(create_app(
            db_path=tmp.name, token="secret", enable_fetch_loop=False,
        )).get("/api/guidance", headers=headers).json()
        reopened_row = next(row for row in reopened["candidates"]
                            if row["subject"] == subject)
        self.assertTrue(reopened_row["preference"]["set_aside"])
        self.assertEqual(client.delete(path, headers=headers).status_code, 200)

    def test_store_revision_makes_a_prior_guidance_generation_stale(self):
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        _seed(tmp.name)
        client = TestClient(create_app(db_path=tmp.name, token="secret", enable_fetch_loop=False))
        headers = {"Authorization": "Bearer secret"}
        read = client.get("/api/guidance", headers=headers).json()
        with Store.open(tmp.name) as store:
            store.save_guidance_preference(
                "investigation:uncaused_highs", decided_at="2026-01-01 00:00:00",
                reason=None, comparison_version="383:1", state={"kind": "investigation"},
            )
        subject = read["candidates"][0]["subject"]
        response = client.put(
            f"/api/guidance/preferences/{subject}", headers=headers,
            json={"generation": read["analysis_generation"], "state_token": _token(read, subject)},
        )
        self.assertEqual(response.status_code, 409)

    def _competing_writer(self, path, write):
        """Another writer that reserves the store, holds it while a request is
        sent, then runs ``write`` and commits."""
        import threading
        import time
        reserved = threading.Event()

        def compete():
            with Store.open(path) as other:
                with other.follow_up_transaction():
                    reserved.set()
                    time.sleep(0.5)  # the request is sent while this writer holds the store
                    write(other)
        thread = threading.Thread(target=compete)
        thread.start()
        self.addCleanup(thread.join)
        self.assertTrue(reserved.wait(5.0))
        return thread

    def test_preference_put_rejects_a_write_crossing_revision_check_and_insert(self):
        """A write that commits while a snooze waits for the store makes the
        snooze's generation stale: it answers 409 and only the other write is
        stored."""
        from ciq_autotune import watched_change
        tmp, _app, client = self._case_client("pattern-meal-two-causes")
        with Store.open(tmp.name) as store:
            watched_change.reconcile_ingested_follow_up(store)
        current = client.get("/api/guidance").json()
        subject = current["candidates"][0]["subject"]
        self.assertNotEqual(subject, "setting:isf")
        competitor = self._competing_writer(tmp.name, lambda other: other.save_guidance_preference(
            "setting:isf", decided_at="2026-01-01 00:00:00", reason=None,
            comparison_version="383:1", state={"kind": "setting"}))
        response = client.put(f"/api/guidance/preferences/{subject}",
                              json={"generation": current["analysis_generation"],
                                    "state_token": _token(current, subject)})
        competitor.join()
        self.assertEqual(response.status_code, 409, response.text)
        with Store.open_readonly(tmp.name) as store:
            self.assertEqual([row["subject"] for row in store.guidance_preferences()],
                             ["setting:isf"])

    def test_a_restore_that_removes_nothing_changes_nothing_after_a_crossing_write(self):
        """A restore of a card not set aside, sent while another write commits
        and leaves its own reconcile to follow (as a sync's last window does),
        leaves the store exactly as that write left it: it reconciles nothing on
        that write's behalf, writes no frontier and advances no revision."""
        from ciq_autotune import watched_change
        tmp, _app, client = self._case_client("pattern-meal-two-causes")
        with Store.open(tmp.name) as store:
            watched_change.reconcile_ingested_follow_up(store)
            sent_at = store.input_data_revision()
        subject = client.get("/api/guidance").json()["candidates"][0]["subject"]
        competitor = self._competing_writer(tmp.name, lambda other: other.save_guidance_preference(
            "setting:isf", decided_at="2026-01-01 00:00:00", reason=None,
            comparison_version="383:1", state={"kind": "setting"}))
        response = client.delete(f"/api/guidance/preferences/{subject}")
        competitor.join()
        self.assertEqual(response.status_code, 200, response.text)
        with Store.open_readonly(tmp.name) as store:
            self.assertEqual(store.input_data_revision(), sent_at + 1)  # the other write's alone
            self.assertEqual(store.follow_up_frontier()["reconciled_input_revision"], sent_at)
            self.assertEqual([row["subject"] for row in store.guidance_preferences()],
                             ["setting:isf"])

    def test_required_source_failure_is_explicit_for_read_and_set_aside(self):
        import ciq_autotune.api as api_mod
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        _seed(tmp.name)
        client = TestClient(create_app(db_path=tmp.name, token="secret",
                                       enable_fetch_loop=False),
                            raise_server_exceptions=False)
        headers = {"Authorization": "Bearer secret"}
        with patch.object(api_mod, "load_or_compute", side_effect=OSError("unavailable")):
            self.assertEqual(client.get("/api/guidance", headers=headers).status_code, 503)
            response = client.put(
                "/api/guidance/preferences/setting:basal_rate", headers=headers,
                json={"generation": "prior", "state_token": "prior"},
            )
        self.assertEqual(response.status_code, 503)

    def test_crossing_watch_write_retries_to_one_coherent_guidance_read(self):
        import ciq_autotune.watched_change as watched_change
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        _seed(tmp.name)
        client = TestClient(create_app(db_path=tmp.name, token="secret", enable_fetch_loop=False))
        headers = {"Authorization": "Bearer secret"}
        real_resolve = watched_change.active_watched_change
        crossed = False

        def crossing_resolve(*args, **kwargs):
            nonlocal crossed
            resolved = real_resolve(*args, **kwargs)
            if not crossed:
                crossed = True
                with Store.open(tmp.name) as store:
                    store.pin_focus("late_bolus", "2026-01-01 00:00:00")
                    watched_change.reconcile_ingested_follow_up(store)
            return resolved

        with patch.object(watched_change, "active_watched_change",
                          side_effect=crossing_resolve):
            response = client.get("/api/guidance", headers=headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["disposition"], "active_change")
        self.assertEqual(response.json()["active_watch"]["lever"], "late_bolus")

    def test_focus_preemption_is_resolved_again_at_its_new_revision(self):
        import ciq_autotune.watched_change as watched_change
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        _seed(tmp.name)
        with Store.open(tmp.name) as store:
            store.pin_focus("late_bolus", "2026-06-05 05:00:00")
            basal, cgm = [], []
            for day in range(6, 9):
                start = datetime(2026, 6, day)
                for index in range(72):
                    at = start + timedelta(minutes=5 * index)
                    basal.append({
                        "seq_num": int(at.strftime("%Y%m%d%H%M%S")),
                        "time": at.strftime("%Y-%m-%d %H:%M:%S"),
                        "delivery_type": "algorithmDelivery", "duration_mins": 5,
                        "basal_rate": 0.8, "profile_basal_rate": 0.8,
                    })
                    cgm.append({
                        "EventDateTime": at.strftime("%Y-%m-%dT%H:%M:%S"),
                        "Readings (CGM / BGM)": 120, "Description": "EGV",
                    })
            store.upsert_basal(basal)
            store.upsert_cgm(cgm)
            watched_change.reconcile_ingested_follow_up(store)
        real_resolve = watched_change.active_watched_change
        calls = 0

        def counted_resolve(*args, **kwargs):
            nonlocal calls
            calls += 1
            return real_resolve(*args, **kwargs)

        client = TestClient(create_app(
            db_path=tmp.name, token="secret", enable_fetch_loop=False,
        ))
        with patch.object(watched_change, "active_watched_change",
                          side_effect=counted_resolve):
            response = client.get(
                "/api/guidance", headers={"Authorization": "Bearer secret"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["active_watch"]["kind"], "trial")
        self.assertEqual(calls, 1)
        with Store.open(tmp.name) as store:
            self.assertIsNone(store.active_focus())

    def test_focus_lever_and_durable_habit_subject_are_distinct_identities(self):
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        case = next(case for case in QA_CASES
                    if case.name == "behavioral-missed-meal")
        with Store.open(tmp.name) as store:
            materialize_case(store, case)
        client = TestClient(create_app(
            db_path=tmp.name, token="secret", enable_fetch_loop=False,
        ))
        headers = {"Authorization": "Bearer secret"}
        token = _token(client.get("/api/guidance", headers=headers).json(), "habit:missed_meal")
        self.assertEqual(client.post(
            "/api/focus", headers=headers, json={"lever": "missed_meal", "state_token": token},
        ).status_code, 200)
        current = client.get("/api/guidance", headers=headers).json()
        self.assertEqual(current["active_watch"]["kind"], "focus")
        # The Focus keeps the habit's own key (ADR 528); a preference on that subject
        # still leaves the watch as it was.
        self.assertEqual(current["active_watch"]["subject"], "habit:missed_meal")
        response = client.put(
            "/api/guidance/preferences/habit:missed_meal", headers=headers,
            json={"generation": current["analysis_generation"], "state_token": token},
        )
        self.assertEqual(response.status_code, 200)
        after = client.get("/api/guidance", headers=headers).json()
        self.assertEqual(after["disposition"], "active_change")
        self.assertEqual(after["admission"]["state"], "available")
        self.assertEqual(after["active_watch"], current["active_watch"])

    def test_restore_rejects_invalid_subject_but_keeps_canonical_idempotence(self):
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        _seed(tmp.name)
        client = TestClient(create_app(
            db_path=tmp.name, token="secret", enable_fetch_loop=False,
        ))
        headers = {"Authorization": "Bearer secret"}
        self.assertEqual(client.delete(
            "/api/guidance/preferences/not-a-canonical-subject", headers=headers,
        ).status_code, 404)
        valid = "/api/guidance/preferences/setting:basal_rate"
        self.assertEqual(client.delete(valid, headers=headers).status_code, 200)
        self.assertEqual(client.delete(valid, headers=headers).status_code, 200)

        with Store.open(tmp.name) as store:
            store.save_guidance_preference(
                "habit:retired-owner-value", decided_at="2026-01-01 00:00:00",
                reason=None, comparison_version="future:1", state={},
            )
        self.assertEqual(client.delete(
            "/api/guidance/preferences/habit:retired-owner-value", headers=headers,
        ).status_code, 200)

    def test_guidance_read_does_not_bypass_plan_or_focus_write_checks(self):
        from ciq_autotune.api import create_app
        tmp = tempfile.NamedTemporaryFile(suffix=".sqlite")
        self.addCleanup(tmp.close)
        with Store.open(tmp.name) as store:
            materialize_case(store, next(case for case in QA_CASES if case.name == "behavioral-missed-meal"))
        client = TestClient(create_app(db_path=tmp.name, token="secret", enable_fetch_loop=False))
        headers = {"Authorization": "Bearer secret"}
        token = _token(client.get("/api/guidance", headers=headers).json(), "habit:missed_meal")
        self.assertEqual(client.post("/api/plan/apply", headers=headers).status_code, 422)
        self.assertEqual(client.post("/api/focus", headers=headers, json={"lever": "missed_meal"}).status_code, 422,
                         "a Focus names its card (ADR 702)")
        first = client.post("/api/focus", headers=headers, json={"lever": "missed_meal", "state_token": token})
        self.assertEqual(first.status_code, 200)
        second = client.post("/api/focus", headers=headers, json={"lever": "missed_meal", "state_token": token})
        self.assertEqual(second.status_code, 409)


@unittest.skipIf(TestClient is None, "api extra not installed")
class StateTokenTest(unittest.TestCase):
    """ADR 702: every served candidate but an absent row carries a state token that
    changes with anything a write on it records, and with nothing else. Each store is
    a manufactured lane (scripts/qa_e2e_cases.py) read through the analyzers; the
    tokens are compared, never recomputed."""

    def _client(self, build):
        from ciq_autotune.api import create_app
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = directory.name + "/synthetic.sqlite"
        with Store.open(path) as store:
            build(store)
        return path, TestClient(create_app(db_path=path, token="", enable_fetch_loop=False))

    def _candidates(self, build):
        _path, client = self._client(build)
        return {row["subject"]: row for row in client.get("/api/guidance").json()["candidates"]}

    @staticmethod
    def _basal(rate):
        from scripts.qa_e2e_cases import _materialize_basal_coverage
        return lambda store: _materialize_basal_coverage(store, clean_rate=rate)

    @staticmethod
    def _carb_ratio(measured, segments=None):
        """The all-day meal lane at ``measured`` g/U, under a profile of carb-ratio
        ``segments`` ((start, ratio), ...) when given."""
        from scripts.qa_e2e_cases import _ic_block_evidence_settings, _materialize_ic_coverage

        def build(store):
            _materialize_ic_coverage(store, measured_ratio=measured)
            if segments is not None:
                store.upsert_settings_snapshot(
                    datetime(2024, 3, 1).strftime("%Y-%m-%d %H:%M:%S"),
                    _ic_block_evidence_settings(segments))
        return build

    def test_the_same_store_serves_the_same_token(self):
        self.assertEqual(self._candidates(self._basal(0.48))["setting:basal_rate"]["state_token"],
                         self._candidates(self._basal(0.48))["setting:basal_rate"]["state_token"])

    def test_a_basal_suggestion_moved_moves_its_token(self):
        low = self._candidates(self._basal(0.48))["setting:basal_rate"]
        high = self._candidates(self._basal(0.50))["setting:basal_rate"]
        self.assertEqual([a["recommended"] for a in (*low["action"], *high["action"])], [0.48, 0.5])
        self.assertNotEqual(low["state_token"], high["state_token"])

    def test_a_carb_ratio_member_start_moved_alone_moves_its_token(self):
        # One block, one suggestion, one Snooze baseline: only the member starts a
        # Done records differ (design.md, Fact 4).
        early = self._candidates(self._carb_ratio(8.0, ((0, 10.0), (360, 10.0))))["setting:carb_ratio"]
        late = self._candidates(self._carb_ratio(8.0, ((0, 10.0), (480, 10.0))))["setting:carb_ratio"]
        self.assertEqual([(a["start_min"], a["end_min"], a["recommended"], a["member_start_mins"])
                          for a in (*early["action"], *late["action"])],
                         [(0, 1440, 9.0, [0, 360]), (0, 1440, 9.0, [0, 480])])
        self.assertNotEqual(early["state_token"], late["state_token"])

    def test_a_carb_ratio_block_bound_moved_moves_its_token(self):
        noon = self._candidates(self._carb_ratio(8.0, ((0, 10.0), (720, 12.0))))["setting:carb_ratio"]
        one = self._candidates(self._carb_ratio(8.0, ((0, 10.0), (780, 12.0))))["setting:carb_ratio"]
        self.assertEqual([(a["start_min"], a["end_min"], a["recommended"])
                          for a in (*noon["action"], *one["action"])], [(0, 720, 9.0), (0, 780, 9.0)])
        self.assertNotEqual(noon["state_token"], one["state_token"])

    @staticmethod
    def _block_evidence(segments=None):
        """The carb-ratio block-evidence lane, whose meal Patterns carry outcomes,
        re-profiled at ``segments`` ((start, ratio), ...) when given."""
        from datetime import timedelta
        from scripts.qa_e2e_cases import _IC_BLOCK_EVIDENCE_FIRST, _ic_block_evidence_settings

        def build(store):
            materialize_case(store, next(case for case in QA_CASES
                                         if case.name == "ic-block-evidence"))
            if segments is not None:
                store.upsert_settings_snapshot(
                    datetime.combine(_IC_BLOCK_EVIDENCE_FIRST + timedelta(days=20),
                                     datetime.min.time()).strftime("%Y-%m-%d %H:%M:%S"),
                    _ic_block_evidence_settings(segments))
        return build

    def test_a_patterns_chosen_member_action_moved_moves_its_token(self):
        # A morning ratio of 5.5 asserts no raise, so the Pattern chooses its habit.
        setting = self._candidates(self._block_evidence())["pattern:lows_after_meals"]
        habit = self._candidates(
            self._block_evidence(((0, 5.5), (720, 6.0))))["pattern:lows_after_meals"]
        self.assertEqual([a["recommended"] for a in setting["action"]], [5.2])
        self.assertEqual(habit["action"]["action_id"], "habit:meal_over_delivery")
        self.assertNotEqual(setting["state_token"], habit["state_token"])

    def test_a_patterns_setting_moved_moves_its_token(self):
        # The same member and action chosen, so the same Snooze baseline; only the
        # carb-ratio member starts a Focus on the Pattern records differ.
        whole = self._candidates(self._block_evidence())["pattern:lows_after_meals"]
        split = self._candidates(self._block_evidence(
            ((0, 5.0), (360, 5.0), (720, 6.0))))["pattern:lows_after_meals"]
        self.assertEqual([(a["recommended"], a["member_start_mins"])
                          for a in (*whole["action"], *split["action"])],
                         [(5.2, [0]), (5.2, [0, 360])])
        self.assertNotEqual(whole["state_token"], split["state_token"])

    def test_a_write_on_a_pattern_whose_setting_moved_is_refused_and_records_nothing(self):
        """A settings capture re-records the profile with the morning carb-ratio block
        split in two at one ratio: the Pattern's card now carries the block's new
        member starts, which a Focus on it records (its Snooze baseline is unchanged).
        A Snooze that names the card drawn before the capture is refused and stores
        nothing; the card drawn again is snoozed. Its Focus is refused by the same
        check (``drawn_candidate``), but this store's carb ratio Trial occupies the
        Focus admission, and it is the only QA store whose Pattern is ready on a
        Setting action beside a pinnable habit."""
        from datetime import timedelta
        from scripts.qa_e2e_cases import _IC_BLOCK_EVIDENCE_FIRST, _ic_block_evidence_settings
        subject = "pattern:lows_after_meals"
        case = next(case for case in QA_CASES if case.name == "ic-block-evidence")
        path, client = self._client(lambda store: materialize_case(store, case))
        card = next(row for row in client.get("/api/guidance").json()["candidates"] if row["subject"] == subject)
        self.assertEqual((card["readiness"]["verdict"], [a["member_start_mins"] for a in card["action"]]),
                         ("ready", [[0]]))
        with Store.open(path) as store:
            store.upsert_settings_snapshot(
                datetime.combine(_IC_BLOCK_EVIDENCE_FIRST + timedelta(days=20), datetime.min.time())
                .strftime("%Y-%m-%d %H:%M:%S"),
                _ic_block_evidence_settings(((0, 5.0), (360, 5.0), (720, 6.0))))
        current = client.get("/api/guidance").json()
        moved = next(row for row in current["candidates"] if row["subject"] == subject)
        self.assertEqual([a["member_start_mins"] for a in moved["action"]], [[0, 360]])
        path_ = f"/api/guidance/preferences/{subject}"
        refused = client.put(path_, json={"generation": current["analysis_generation"],
                                          "state_token": card["state_token"]})
        self.assertEqual(refused.status_code, 412, refused.text)
        self.assertEqual(refused.json()["detail"]["code"], "superseded_suggestion")
        with Store.open_readonly(path) as store:
            self.assertEqual(store.guidance_preferences(), [])
        saved = client.put(path_, json={"generation": current["analysis_generation"],
                                        "state_token": moved["state_token"]})
        self.assertEqual(saved.status_code, 200, saved.text)

    def test_every_candidate_but_an_absent_row_carries_a_token(self):
        from ciq_autotune.guidance import COMPARISON_VERSION
        path, client = self._client(self._basal(0.48))
        with Store.open(path) as store:
            # A correction factor set aside before ADR 564 is served as an absent row.
            store.save_guidance_preference(
                "setting:isf", decided_at=datetime(2024, 5, 1).strftime("%Y-%m-%d %H:%M:%S"), reason=None,
                comparison_version=COMPARISON_VERSION, state={"kind": "setting", "action": [], "seriousness": []})
        rows = client.get("/api/guidance").json()["candidates"]
        absent = [row for row in rows if row.get("absent")]
        self.assertEqual([row["subject"] for row in absent], ["setting:isf"])
        self.assertNotIn("state_token", absent[0])
        served = [row for row in rows if not row.get("absent")]
        self.assertTrue(served)
        self.assertTrue(all(isinstance(row.get("state_token"), str) and row["state_token"] for row in served))

    def test_a_focus_a_snooze_and_a_restart_change_no_token(self):
        from ciq_autotune.api import create_app
        path, client = self._client(
            lambda store: materialize_case(store, next(c for c in QA_CASES if c.name == "behavioral-missed-meal")))

        def tokens(reader=client):
            return {row["subject"]: row["state_token"] for row in reader.get("/api/guidance").json()["candidates"]}
        before = tokens()
        guidance = client.get("/api/guidance").json()
        pinned = client.post("/api/focus", json={
            "lever": "missed_meal", "subject": "habit:missed_meal", "request_id": "token-focus",
            "input_revision": client.get("/api/focus").json()["input_revision"],
            "analysis_generation": guidance["analysis_generation"], "state_token": before["habit:missed_meal"]})
        self.assertEqual(pinned.status_code, 200, pinned.text)
        self.assertEqual(tokens(), before, "a Focus")
        guidance = client.get("/api/guidance").json()
        snoozed = client.put("/api/guidance/preferences/habit:missed_meal", json={
            "generation": guidance["analysis_generation"], "state_token": before["habit:missed_meal"]})
        self.assertEqual(snoozed.status_code, 200, snoozed.text)
        self.assertEqual(tokens(), before, "a Snooze")
        # A restart answers from the derived-results file.
        restarted = TestClient(create_app(db_path=path, token="", enable_fetch_loop=False))
        self.assertEqual(tokens(restarted), before, "a restart")

    def test_a_snooze_on_a_pattern_no_longer_carried_is_refused_and_stores_nothing(self):
        # A Pattern whose outcomes all left (a False low, say) is not on the roster,
        # so a Snooze on its card drawn before is superseded (ADR 702, ADR 714).
        path, client = self._client(
            lambda store: materialize_case(store, next(c for c in QA_CASES if c.name == "behavioral-missed-meal")))
        current = client.get("/api/guidance").json()
        self.assertNotIn("pattern:highs_after_meals",
                         [row["subject"] for row in current["candidates"]])
        refused = client.put("/api/guidance/preferences/pattern:highs_after_meals", json={
            "generation": current["analysis_generation"], "state_token": "drawn-before"})
        self.assertEqual(refused.status_code, 412, refused.text)
        self.assertEqual(refused.json()["detail"]["code"], "superseded_suggestion")
        with Store.open_readonly(path) as store:
            self.assertEqual(store.guidance_preferences(), [])

    def test_a_focus_on_a_pattern_no_longer_carried_is_refused_as_superseded(self):
        _path, client = self._client(
            lambda store: materialize_case(store, next(c for c in QA_CASES if c.name == "behavioral-missed-meal")))
        refused = client.post("/api/focus", json={
            "pattern_key": "highs_after_meals", "state_token": "drawn-before",
            "outcome_window": {"start_min": 0, "end_min": 1440}})
        self.assertEqual(refused.status_code, 412, refused.text)
        self.assertEqual(refused.json()["detail"]["code"], "superseded_suggestion")
        self.assertEqual(client.get("/api/focus").json()["focuses"], [])

    def test_a_snooze_on_a_superseded_card_is_refused_and_stores_nothing(self):
        from scripts.qa_e2e_cases import _materialize_basal_coverage
        path, client = self._client(self._basal(0.48))
        drawn = next(row for row in client.get("/api/guidance").json()["candidates"]
                     if row["subject"] == "setting:basal_rate")
        # A sync re-reads the lane's deliveries at a higher clean rate: the suggestion moves.
        with Store.open(path) as store:
            _materialize_basal_coverage(store, clean_rate=0.50, include_settings=False)
        guidance = client.get("/api/guidance").json()
        response = client.put("/api/guidance/preferences/setting:basal_rate", json={
            "generation": guidance["analysis_generation"], "state_token": drawn["state_token"]})
        self.assertEqual(response.status_code, 412, response.text)
        self.assertEqual(response.json()["detail"]["code"], "superseded_suggestion")
        with Store.open_readonly(path) as store:
            self.assertEqual(store.guidance_preferences(), [])
        missing = client.put("/api/guidance/preferences/setting:basal_rate",
                             json={"generation": guidance["analysis_generation"]})
        self.assertEqual(missing.status_code, 422, missing.text)
        current = next(row for row in guidance["candidates"] if row["subject"] == "setting:basal_rate")
        saved = client.put("/api/guidance/preferences/setting:basal_rate", json={
            "generation": guidance["analysis_generation"], "state_token": current["state_token"]})
        self.assertEqual(saved.status_code, 200, saved.text)
        with Store.open_readonly(path) as store:
            (preference,) = store.guidance_preferences()
        self.assertEqual([a["recommended"] for a in preference["state"]["action"]], [0.5],
                         "the baseline of the suggestion the card drew")
