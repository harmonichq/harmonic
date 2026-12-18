"""Durable lifecycle public-interface integration on manufactured stores."""
import tempfile
import unittest

from fastapi.testclient import TestClient

from ciq_autotune.api import create_app
from ciq_autotune.store import Store


class DurableApiTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.path = self.directory.name + "/synthetic.sqlite"
        with Store.open(self.path):
            pass
        self.client = TestClient(create_app(
            db_path=self.path, token="synthetic-token", enable_fetch_loop=False))
        self.headers = {"Authorization": "Bearer synthetic-token"}

    def test_unreconciled_read_is_unavailable_and_readonly(self):
        with Store.open_readonly(self.path) as store:
            revision = store.input_data_revision()
        response = self.client.get("/api/plan/history", headers=self.headers)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["admission"]["state"], "unavailable")
        with Store.open_readonly(self.path) as store:
            self.assertEqual(store.input_data_revision(), revision)
            self.assertIsNone(store.follow_up_frontier())

    def _manufacture_frontier_trial(self, *, changed_at, ending_record=None):
        """Create only a durable synthetic Trial/frontier pair for lifecycle seams."""
        from tests.test_follow_up_store import trial
        with Store.open(self.path) as store:
            with store.follow_up_transaction():
                record = store.save_follow_up_record({
                    **trial(f"basal:0:{changed_at.replace('-', '').replace(':', '').replace(' ', '')}", changed_at),
                    **({"ending": ending_record} if ending_record else {}),
                })
                store.advance_follow_up_frontier(
                    record["id"], changed_at,
                    reconciled_input_revision=store.input_data_revision())
        return record

    def test_carb_write_reconciles_a_stale_live_frontier_and_preserves_its_trial(self):
        # A future manufactured transition remains live at this test's wall
        # time. The carb write is a normal public lifecycle cause, not a
        # hand-stamped frontier repair.
        record = self._manufacture_frontier_trial(changed_at="2099-01-02 09:00:00")
        with Store.open_readonly(self.path) as store:
            original_ending = store.follow_up_record("trial", record["id"])["ending"]
        response = self.client.post("/api/carbs", headers=self.headers, json={
            "t": "2026-09-11 12:00:00", "grams": 8, "certainty": "exact"})
        self.assertEqual(response.status_code, 200, response.text)
        read = self.client.get("/api/plan/history", headers=self.headers)
        self.assertEqual(read.status_code, 200, read.text)
        self.assertEqual(read.json()["admission"]["active_kind"], "trial")
        self.assertEqual(read.json()["admission"]["active_id"], record["id"])
        with Store.open_readonly(self.path) as store:
            self.assertEqual(store.follow_up_record("trial", record["id"])["ending"], original_ending)
            self.assertEqual(store.follow_up_frontier()["reconciled_input_revision"],
                             store.input_data_revision())

    def test_an_unreconciled_input_keeps_naming_the_active_trial_and_grants_nothing(self):
        # #557: a fetch commits its status, as it commits each window, before it
        # reconciles. A read in between named no active change, so Changes said
        # "No active change" over a live Trial. It names the change the frontier
        # last admitted, and grants no End and no Focus pin until a reconcile.
        record = self._manufacture_frontier_trial(changed_at="2099-01-02 09:00:00")
        with Store.open(self.path) as store:
            store.record_fetch_result(attempted_at="2026-09-11 12:00:00", ok=True, written={})
            self.assertNotEqual(store.follow_up_frontier()["reconciled_input_revision"],
                                store.input_data_revision())
        roster = self.client.get("/api/verify/trials", headers=self.headers)
        self.assertEqual(roster.status_code, 200, roster.text)
        admission = roster.json()["admission"]
        self.assertEqual({key: admission[key] for key in (
            "state", "reason", "active_kind", "active_id", "can_finish_trial", "focus_pin")}, {
            "state": "unavailable", "reason": "reconciliation_required",
            "active_kind": "trial", "active_id": record["id"], "can_finish_trial": False,
            "focus_pin": {"available": False, "reason": "reconciliation_required"}})

    def test_saving_credentials_keeps_the_active_trial_admitted(self):
        # #557: a credentials save advanced the input revision and never
        # reconciled, so admission stayed unavailable until the next fetch.
        record = self._manufacture_frontier_trial(changed_at="2099-01-02 09:00:00")
        client = TestClient(create_app(
            db_path=self.path, token="synthetic-token", enable_fetch_loop=False,
            key_path=self.directory.name + "/synthetic.key"))
        saved = client.post("/api/credentials", headers=self.headers, json={
            "email": "synthetic@example.invalid", "password": "synthetic", "region": "US"})
        self.assertEqual(saved.status_code, 200, saved.text)
        admission = client.get("/api/plan/history", headers=self.headers).json()["admission"]
        self.assertEqual((admission["state"], admission["active_kind"], admission["active_id"]),
                         ("available", "trial", record["id"]))

    def test_a_late_conclusion_keeps_the_active_trial_admitted(self):
        # #557: a late conclusion never reconciles (it must not open another
        # watch), so it left a current frontier one revision behind. It carries
        # a frontier that was current forward, and admission stays available.
        from tests.test_follow_up_store import ending, trial
        with Store.open(self.path) as store:
            with store.follow_up_transaction():
                expired = store.save_follow_up_record({
                    **trial("basal:0:20260902090000"),
                    "ending": ending("expired_unreviewed", None)})
        live = self._manufacture_frontier_trial(changed_at="2099-01-02 09:00:00")
        with Store.open_readonly(self.path) as store:
            revision = store.input_data_revision()
        response = self.client.post(
            f"/api/verify/trials/{expired['id']}/conclusion", headers=self.headers,
            json={"request_id": "late-conclusion", "input_revision": revision,
                  "conclusion": "The later evidence still supports the change."})
        self.assertEqual(response.status_code, 200, response.text)
        admission = self.client.get("/api/plan/history", headers=self.headers).json()["admission"]
        self.assertEqual((admission["state"], admission["active_kind"], admission["active_id"]),
                         ("available", "trial", live["id"]))

    def test_startup_recovers_stale_frontier_without_reopening_an_expired_trial(self):
        from tests.test_follow_up_store import ending
        record = self._manufacture_frontier_trial(
            changed_at="2020-01-02 09:00:00", ending_record=ending("expired_unreviewed", None))
        # Simulate an older local write that advanced the input revision but did
        # not reach the lifecycle completion seam; no real data is involved.
        with Store.open(self.path) as store:
            store.upsert_carb_entry(self._carb("2026-09-11 12:00:00"))
            self.assertNotEqual(store.follow_up_frontier()["reconciled_input_revision"],
                                store.input_data_revision())
        restarted = TestClient(create_app(
            db_path=self.path, token="synthetic-token", enable_fetch_loop=False))
        read = restarted.get("/api/plan/history", headers=self.headers)
        self.assertEqual(read.status_code, 200, read.text)
        self.assertIsNone(read.json()["admission"]["active_kind"])
        with Store.open_readonly(self.path) as store:
            self.assertEqual(store.follow_up_record("trial", record["id"])["ending"]["kind"],
                             "expired_unreviewed")
            self.assertEqual(store.follow_up_frontier()["reconciled_input_revision"],
                             store.input_data_revision())

    def test_committed_carb_write_invalidates_the_cache_when_reconciliation_fails(self):
        from unittest.mock import patch
        failing = TestClient(create_app(db_path=self.path, token="synthetic-token",
                                        enable_fetch_loop=False), raise_server_exceptions=False)
        before = failing.app.state.result_cache.version
        # The reconcile runs after the response (ADR 677): the write it follows is
        # saved and answered as saved, and the cache is invalidated all the same.
        with patch("ciq_autotune.watched_change.reconcile_ingested_follow_up",
                   side_effect=RuntimeError("manufactured reconcile failure")):
            response = failing.post("/api/carbs", headers=self.headers, json={
                "t": "2026-09-11 12:00:00", "grams": 8, "certainty": "exact"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertGreater(failing.app.state.result_cache.version, before)
        with Store.open_readonly(self.path) as store:
            self.assertEqual(len(store.carb_entries()), 1)

    @staticmethod
    def _carb(at):
        from ciq_autotune.events import CarbEntry
        from ciq_autotune.store import parse_t
        return CarbEntry(t=parse_t(at), grams=8, certainty="exact", source="manual")

    def test_finish_is_authenticated_before_identity_lookup(self):
        response = self.client.post("/api/verify/trials/unknown/finish", json={
            "request_id": "finish", "input_revision": 0})
        self.assertEqual(response.status_code, 401)

    def test_expired_trial_conclusion_is_additive_idempotent_and_refreshes_history(self):
        # This record is manufactured through the Store's public durable shape;
        # no detector, vendor connection, or personal database is involved.
        from tests.test_follow_up_store import ending, trial
        with Store.open(self.path) as store:
            with store.follow_up_transaction():
                record = store.save_follow_up_record({
                    **trial('basal:0:20260902090000'),
                    'ending': ending('expired_unreviewed', None),
                })
            revision = store.input_data_revision()
        selected = {'kind': 'trial', 'selected': record['id']}
        before = self.client.get('/api/verify/trials', headers=self.headers, params=selected)
        self.assertEqual(before.status_code, 200, before.text)
        self.assertEqual(before.json()['selected']['original']['ending'], record['ending'])
        body = {'request_id': 'late-conclusion', 'input_revision': revision,
                'conclusion': 'The later evidence still supports the change.'}
        stale = self.client.post(f"/api/verify/trials/{record['id']}/conclusion",
                                 headers=self.headers, json={**body, 'request_id': 'stale',
                                                             'input_revision': -1})
        self.assertEqual(stale.status_code, 409, stale.text)
        with Store.open_readonly(self.path) as store:
            self.assertEqual(store.follow_up_record('trial', record['id'])['late_conclusion']['state'],
                             'unavailable')
        # Conclusion writes are additive to an already-finished Trial; they never
        # run reconciliation, which could otherwise create another active watch.
        from unittest.mock import patch
        with patch('ciq_autotune.watched_change.reconcile_follow_up',
                   side_effect=AssertionError('late conclusion must not reconcile')):
            response = self.client.post(f"/api/verify/trials/{record['id']}/conclusion",
                                        headers=self.headers, json=body)
        self.assertEqual(response.status_code, 200, response.text)
        saved = response.json()['record']
        self.assertEqual(saved['ending'], record['ending'])
        self.assertEqual(saved['late_conclusion']['conclusion'], body['conclusion'])
        self.assertEqual(self.client.post(f"/api/verify/trials/{record['id']}/conclusion",
                                          headers=self.headers, json=body).json(), response.json())
        # Neither a changed request identity nor changed text under the same identity
        # can replace the first immutable conclusion.
        changed_same_id = self.client.post(
            f"/api/verify/trials/{record['id']}/conclusion", headers=self.headers,
            json={**body, 'conclusion': 'Different words'})
        self.assertEqual(changed_same_id.status_code, 409, changed_same_id.text)
        retry = self.client.post(f"/api/verify/trials/{record['id']}/conclusion", headers=self.headers,
                                 json={**body, 'request_id': 'late-conclusion-retry',
                                       'conclusion': 'Different words'})
        self.assertEqual(retry.status_code, 409, retry.text)
        self.assertEqual(retry.json()['detail']['code'], 'late_conclusion_mismatch')
        # A new request identity is only idempotent when it carries the saved
        # immutable conclusion verbatim; it cannot turn a conflict into a
        # misleading success.
        same_payload = self.client.post(
            f"/api/verify/trials/{record['id']}/conclusion", headers=self.headers,
            json={**body, 'request_id': 'late-conclusion-same-payload'})
        self.assertEqual(same_payload.status_code, 200, same_payload.text)
        self.assertEqual(same_payload.json()['record']['late_conclusion'], saved['late_conclusion'])
        after = self.client.get('/api/verify/trials', headers=self.headers, params=selected)
        self.assertEqual(after.status_code, 200, after.text)
        self.assertEqual(after.json()['selected']['original']['ending'], record['ending'])
        self.assertEqual(after.json()['selected']['original']['late_conclusion'], saved['late_conclusion'])

    def test_pattern_focus_post_saves_scope_and_rejects_invalid_or_stale_navigation(self):
        from tests.test_api import _token
        source = self.seed_case('behavioral-split-meal')
        body = {'request_id': 'scoped-pattern-pin', 'input_revision': source['input_revision'],
                'subject': 'pattern:highs_after_meals',
                'analysis_generation': source['analysis_generation'],
                'state_token': _token(source, 'pattern:highs_after_meals'),
                'pattern_key': 'highs_after_meals', 'lever': 'carb_undercount',
                'outcome_window': {'start_min': 0, 'end_min': 1440}}
        absent = self.client.post('/api/focus', headers=self.headers,
                                  json={key: value for key, value in body.items()
                                        if key != 'outcome_window'})
        self.assertEqual(absent.status_code, 422, absent.text)
        invalid = self.client.post('/api/focus', headers=self.headers,
                                   json={**body, 'request_id': 'invalid-scope', 'outcome_window': {}})
        self.assertEqual(invalid.status_code, 422, invalid.text)
        stale = self.client.post('/api/focus', headers=self.headers,
                                 json={**body, 'request_id': 'stale-scope', 'input_revision': -1})
        self.assertEqual(stale.status_code, 409, stale.text)
        response = self.client.post('/api/focus', headers=self.headers, json=body)
        self.assertEqual(response.status_code, 200, response.text)
        pinned = response.json()
        self.assertEqual(pinned['record']['decision_context']['outcome_window'], body['outcome_window'])
        # A later Diagnose navigation is a projection read; it cannot rewrite the
        # selected scope captured by the public Focus POST.
        navigation = self.client.get('/api/diagnose/findings', headers=self.headers,
                                     params={'start_min': 720, 'end_min': 1080})
        self.assertEqual(navigation.status_code, 200, navigation.text)
        history = self.client.get('/api/verify/trials', headers=self.headers,
                                  params={'kind': 'focus', 'selected': pinned['id']})
        self.assertEqual(history.status_code, 200, history.text)
        self.assertEqual(history.json()['selected']['original']['context']['outcome_window'],
                         body['outcome_window'])

    def _pattern_pin(self, case, pattern_key, request_id, lever=None):
        source = self.seed_case(case) if case else self.client.get(
            '/api/guidance', headers=self.headers).json()
        from tests.test_api import _token
        body = {'request_id': request_id, 'input_revision': source['input_revision'],
                'subject': f'pattern:{pattern_key}',
                'analysis_generation': source['analysis_generation'],
                'state_token': _token(source, f'pattern:{pattern_key}'),
                'pattern_key': pattern_key,
                'outcome_window': {'start_min': 0, 'end_min': 1440}}
        if lever is not None:
            body['lever'] = lever
        return body, self.client.post('/api/focus', headers=self.headers, json=body)

    def _focuses(self):
        return self.client.get('/api/focus', headers=self.headers).json()['focuses']

    def test_a_pattern_focus_records_only_the_card_it_was_pressed_on(self):
        # ADR 702: a Focus names its card's state token; one naming another
        # suggestion, or none, records nothing, durable or not.
        source = self.seed_case('pattern-meal-two-causes')
        tokens = {row['subject']: row.get('state_token') for row in source['candidates']}
        other = next(token for subject, token in tokens.items()
                     if subject != 'pattern:highs_after_meals' and token)
        durable = {'request_id': 'superseded-pin', 'input_revision': source['input_revision'],
                   'subject': 'pattern:highs_after_meals',
                   'analysis_generation': source['analysis_generation']}
        scope = {'pattern_key': 'highs_after_meals', 'lever': 'late_bolus',
                 'outcome_window': {'start_min': 0, 'end_min': 1440}}
        for body in ({**durable, **scope}, scope):
            refused = self.client.post('/api/focus', headers=self.headers, json={**body, 'state_token': other})
            self.assertEqual(refused.status_code, 412, refused.text)
            self.assertEqual(refused.json()['detail']['code'], 'superseded_suggestion')
            missing = self.client.post('/api/focus', headers=self.headers,
                                       json={**body, 'request_id': 'no-token'} if 'request_id' in body else body)
            self.assertEqual(missing.status_code, 422, missing.text)
        self.assertEqual(self._focuses(), [])
        # A habit the Pattern owns has no candidate of its own, so its pin is
        # refused, never recorded against the Pattern (guidance.py, candidates).
        self.assertNotIn('habit:late_bolus', tokens)
        owned = self.client.post('/api/focus', headers=self.headers, json={
            **durable, 'request_id': 'owned-habit', 'subject': 'habit:late_bolus', 'lever': 'late_bolus',
            'state_token': tokens['pattern:highs_after_meals']})
        self.assertEqual(owned.status_code, 412, owned.text)
        self.assertEqual(self._focuses(), [])
        pinned = self.client.post('/api/focus', headers=self.headers, json={
            **durable, **scope, 'request_id': 'current-pin', 'state_token': tokens['pattern:highs_after_meals']})
        self.assertEqual(pinned.status_code, 200, pinned.text)
        context = pinned.json()['record']['decision_context']
        self.assertEqual(context['subjects'], ['pattern:highs_after_meals'])

    def test_a_habit_focus_records_only_the_card_it_was_pressed_on(self):
        source = self.seed_case('behavioral-missed-meal')
        tokens = {row['subject']: row.get('state_token') for row in source['candidates']}
        body = {'request_id': 'superseded-habit', 'input_revision': source['input_revision'],
                'lever': 'missed_meal', 'subject': 'habit:missed_meal',
                'analysis_generation': source['analysis_generation']}
        # A token of no card this read drew: the case carries no Pattern.
        refused = self.client.post('/api/focus', headers=self.headers,
                                   json={**body, 'state_token': 'another-card'})
        self.assertEqual(refused.status_code, 412, refused.text)
        for missing in (body, {'lever': 'missed_meal'}):
            self.assertEqual(self.client.post('/api/focus', headers=self.headers, json=missing).status_code, 422)
        self.assertEqual(self._focuses(), [])
        pinned = self.client.post('/api/focus', headers=self.headers, json={
            **body, 'request_id': 'current-habit', 'state_token': tokens['habit:missed_meal']})
        self.assertEqual(pinned.status_code, 200, pinned.text)
        self.assertEqual(pinned.json()['record']['decision_context']['subjects'], ['habit:missed_meal'])

    def _served_pinnable(self, row_id, field):
        row = next(row for row in self.client.get(
            '/api/diagnose/findings', headers=self.headers).json()['rows']
            if row['id'] == row_id)
        causes = row[field] if field == 'cause_counts' else row['served_as']['cause_counts']
        return {cause['subject'].removeprefix('habit:'): cause['pinnable'] for cause in causes}

    def _focus_levers(self):
        return [(record['lever'], record['subject']) for record in self.client.get(
            '/api/focus', headers=self.headers).json()['focuses']]

    def test_a_pattern_focus_watches_the_member_it_was_started_on(self):
        # ADR 593: the sent lever is kept when it is one of the Pattern's pinnable
        # habit members, and refused otherwise.
        _body, outside = self._pattern_pin('pattern-meal-two-causes', 'highs_after_meals',
                                           'outside', lever='meal_over_delivery')
        self.assertEqual(outside.status_code, 400, outside.text)
        self.assertEqual(self._focus_levers(), [])
        body, response = self._pattern_pin(None, 'highs_after_meals', 'second-cause',
                                           lever='late_bolus')
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual((response.json()['record']['lever'], response.json()['record']['subject']),
                         ('late_bolus', 'pattern:highs_after_meals'))
        retried = self.client.post('/api/focus', headers=self.headers,
                                   json={**body, 'lever': 'carb_undercount'})
        self.assertEqual(retried.status_code, 409, retried.text)
        self.assertEqual(retried.json()['detail']['code'], 'request_identity_mismatch')
        self.assertEqual(self._focus_levers(), [('late_bolus', 'pattern:highs_after_meals')])
        # The served causes say the same: both members can be focused.
        self.assertEqual(self._served_pinnable('pattern:highs_after_meals', 'cause_counts'),
                         {'late_bolus': True, 'carb_undercount': True})

    def test_a_pattern_focus_with_no_lever_watches_its_first_member(self):
        _body, response = self._pattern_pin('pattern-meal-two-causes', 'highs_after_meals',
                                            'first-member')
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual((response.json()['record']['lever'], response.json()['record']['subject']),
                         ('carb_undercount', 'pattern:highs_after_meals'))

    def test_a_cause_served_as_not_pinnable_is_refused(self):
        _body, refused = self._pattern_pin('pattern-correction-collapse',
                                           'lows_after_correcting_highs', 'stacking',
                                           lever='correction_stacking')
        self.assertEqual(refused.status_code, 400, refused.text)
        self.assertEqual(self._focus_levers(), [])
        # A served cause's ``pinnable`` is a member fact only: this store's Pattern
        # is withheld (6 lows, gate 12), which stays the Focus list's own gate.
        self.assertEqual(self._served_pinnable('finding:correction_on_iob', 'served_as'),
                         {'correction_on_iob': True, 'correction_stacking': False})
        self.assertEqual(self.client.get('/api/focus', headers=self.headers)
                         .json()['pinnable_patterns'], [])

    def test_pattern_follow_up_reads_serve_the_roster_title_separately_from_context(self):
        with Store.open(self.path) as store:
            with store.follow_up_transaction():
                focus = store.pin_focus("late_bolus", "2024-05-05 00:00:00",
                                        pattern_key="highs_after_meals")
                store.save_follow_up_record({"kind": "focus", "version": "386:1", **focus,
                    "decision_context": {"version": "386:1", "state": "available",
                        "captured_at": "2024-05-05 00:00:00", "input_revision": store.input_data_revision(),
                        "explanation": "Watch meal timing.", "action": None, "policy": "386:1",
                        "source_window": {"start": "2024-05-01 00:00:00", "end": "2024-05-05 00:00:00"},
                        "subjects": ["pattern:highs_after_meals"], "occurrences": [],
                        "settings": [], "support": {}, "unknowns": []}})
        for params in ({}, {"kind": "focus", "selected": focus["id"]},
                       {"kind": "focus", "selected": focus["id"], "assessment": "retained"}):
            with self.subTest(params=params):
                response = self.client.get("/api/verify/trials", headers=self.headers, params=params)
                self.assertEqual(response.status_code, 200, response.text)
                payload = response.json()
                self.assertEqual(payload["focuses"][0].get("title"), "Highs after meals")
                if params:
                    self.assertEqual(payload["selected"]["title"], "Highs after meals")
                    self.assertEqual(payload["selected"]["original"]["context"]["explanation"],
                                     "Watch meal timing.")
        with Store.open_readonly(self.path) as store:
            self.assertNotIn("title", store.follow_up_record("focus", focus["id"]))

    def test_selected_focus_read_names_its_watched_behavior(self):
        # ADR 449: one served name for the watched lever, from the Focus
        # nameplate's own title source, beside the Pattern title.
        from ciq_autotune.analyzers.scenario.levers import Lever, title
        from ciq_autotune.outcomes_trend import OVERRIDE_LEVER, OVERRIDE_TITLE
        from ciq_autotune.watched_change import pinnable_levers
        pins = [(lever, None) for lever in sorted(pinnable_levers())] + [
            ("carb_undercount", "highs_after_meals"), ("overnight_drift", None)]
        ids = {}
        with Store.open(self.path) as store:
            for lever, pattern in pins:
                with store.follow_up_transaction():
                    focus = store.pin_focus(lever, "2024-05-05 00:00:00", pattern_key=pattern)
                    store.save_follow_up_record({"kind": "focus", "version": "386:1", **focus})
                    store.resolve_focus(focus["id"])
                ids[(lever, pattern)] = focus["id"]
        served = {}
        for key, identity in ids.items():
            response = self.client.get("/api/verify/trials", headers=self.headers,
                                       params={"kind": "focus", "selected": identity})
            self.assertEqual(response.status_code, 200, response.text)
            served[key] = response.json()["selected"]
        for lever in pinnable_levers():
            with self.subTest(lever=lever):
                expected = OVERRIDE_TITLE if lever == OVERRIDE_LEVER else title(Lever(lever))
                self.assertEqual(served[(lever, None)]["lever_title"], expected)
        self.assertEqual(served[("correction_stacking", None)]["lever_title"], "Correction stacking")
        self.assertEqual(served[("missed_meal", None)]["lever_title"], "Missed / unannounced meal")
        self.assertEqual(served[("user_override", None)]["lever_title"], "Doses above pump calculation")
        detail = served[("carb_undercount", "highs_after_meals")]
        self.assertEqual(detail["lever_title"], "Carb undercount")
        self.assertEqual(detail["title"], "Highs after meals")
        outside = served[("overnight_drift", None)]
        self.assertIsNone(outside["lever_title"])
        self.assertEqual(outside["lever"], "overnight_drift")
        for key, detail in served.items():
            self.assertNotIn("_", detail["lever_title"] or "", key)
        roster = self.client.get("/api/verify/trials", headers=self.headers).json()
        self.assertEqual(len(roster["focuses"]), len(pins))
        for row in roster["focuses"]:
            self.assertNotIn("lever_title", row)

    def test_durable_lifecycle_refusal_names_its_reason_in_a_sentence(self):
        from unittest.mock import patch
        from ciq_autotune.store import FollowUpConflict
        with Store.open(self.path) as store:
            with store.follow_up_transaction():
                focus = store.pin_focus("missed_meal", "2024-05-05 00:00:00")
                store.save_follow_up_record({"kind": "focus", "version": "386:1", **focus})
            revision = store.input_data_revision()
        path = f'/api/focus/{focus["id"]}/resolve'
        stale = self.client.post(path, headers=self.headers,
                                 json={"request_id": "stale-resolve", "input_revision": revision - 1})
        self.assertEqual(stale.status_code, 409, stale.text)
        detail = stale.json()["detail"]
        self.assertEqual(detail["code"], "stale_input_revision")
        self.assertEqual(detail["message"], "New pump or sensor data arrived since this page was read.")
        self.assertEqual(detail["input_revision"], revision)
        self.assertIn("state", detail["admission"])
        # A code with no sentence of its own is served as its message, never
        # dropped; a non-durable refusal keeps its plain string detail.
        with patch("ciq_autotune.watched_change.reconcile_follow_up",
                   side_effect=FollowUpConflict("synthetic_unworded_refusal", revision)):
            unworded = self.client.post(path, headers=self.headers,
                                        json={"request_id": "unworded-resolve", "input_revision": revision})
            legacy = self.client.post(path, headers=self.headers)
        self.assertEqual(unworded.status_code, 409, unworded.text)
        self.assertEqual(unworded.json()["detail"]["code"], "synthetic_unworded_refusal")
        self.assertEqual(unworded.json()["detail"]["message"], "synthetic_unworded_refusal")
        self.assertEqual(legacy.status_code, 409, legacy.text)
        self.assertEqual(legacy.json()["detail"], "synthetic_unworded_refusal")

    def test_every_lifecycle_refusal_code_has_a_sentence(self):
        # The codes are enumerated from the modules that raise them, never from a
        # list kept here or in ADR 450: every FollowUpConflict call passes a
        # literal code, and the handler's default covers the errors that carry none.
        import re
        from pathlib import Path
        from ciq_autotune.api import _REFUSAL_MESSAGES
        call = re.compile(r"FollowUpConflict\(")
        literal = re.compile(r"""FollowUpConflict\(\s*(['"])([a-z_]+)\1""")
        default = re.compile(r"""getattr\(error,\s*["']reason["'],\s*["']([a-z_]+)["']\)""")
        codes, calls, literals = set(), 0, 0
        for path in sorted((Path(__file__).resolve().parents[1] / "ciq_autotune").rglob("*.py")):
            text = path.read_text()
            calls += len(call.findall(text)) - text.count("class FollowUpConflict(")
            found = [code for _quote, code in literal.findall(text)]
            literals += len(found)
            codes.update(found)
            codes.update(default.findall(text))
        self.assertEqual(calls, literals, "every raise must pass its refusal code as a literal")
        self.assertIn("lifecycle_conflict", codes, "the handler's default is enumerated too")
        self.assertIn("stale_input_revision", codes)
        for code in sorted(codes):
            with self.subTest(code=code):
                message = _REFUSAL_MESSAGES.get(code)
                self.assertTrue(message, f"{code} has no sentence")
                self.assertNotIn("_", message)

    def test_generated_c3_stores_serve_follow_up_history_and_retained_readiness(self):
        import subprocess
        import sys
        from pathlib import Path
        root = Path(__file__).resolve().parents[1]
        for case in ("c3-trial", "c3-focus", "c3-history", "c3-preempted"):
            with self.subTest(case=case):
                path = Path(self.directory.name) / f"{case}.sqlite"
                generated = subprocess.run(
                    [sys.executable, str(root / "scripts/gen_qa_e2e_db.py"),
                     "--case", case, "--out", str(path)],
                    cwd=root, capture_output=True, text=True, check=False)
                self.assertEqual(generated.returncode, 0, generated.stderr)
                client = TestClient(create_app(db_path=str(path), token="", enable_fetch_loop=False),
                                    raise_server_exceptions=False)
                response = client.get("/api/verify/trials")
                self.assertEqual(response.status_code, 200, response.text)
                roster = response.json()
                self.assertTrue(roster["trials"] or roster["focuses"])
                for kind, rows in (("trial", roster["trials"]), ("focus", roster["focuses"])):
                    for row in rows:
                        params = {"kind": kind, "selected": row["id"]}
                        original = client.get("/api/verify/trials", params=params)
                        self.assertEqual(original.status_code, 200, original.text)
                        retained = client.get("/api/verify/trials", params={**params, "assessment": "retained"})
                        self.assertEqual(retained.status_code, 200, retained.text)
                        detail = retained.json()["selected"]
                        comparison = detail["reassessment"]["comparison"]
                        if row.get("lever") == "overnight_drift":
                            self.assertEqual(detail["title"], "Focus")
                            self.assertEqual(comparison["availability"]["state"], "unavailable")
                        else:
                            self.assertIn("before", comparison["readiness"], (case, kind, row["id"]))
                            self.assertIn("after", comparison["readiness"])
                            if kind == "focus":
                                self.assertEqual(detail["title"], "Highs after meals")

    def test_a_maturing_trial_retained_before_a_knob_was_retired_serves_its_comparison(self):
        """#554: the c3-ic-trial store's carb ratio Trial, six days in and retained
        by a release before #503 and #553, serves the comparison Changes draws while it
        matures: each arm's meals, its meal-aligned trace and every metric over
        its own readings, with no direction claimed before maturity."""
        import subprocess
        import sys
        from pathlib import Path
        root = Path(__file__).resolve().parents[1]
        path = Path(self.directory.name) / "c3-ic-trial.sqlite"
        generated = subprocess.run(
            [sys.executable, str(root / "scripts/gen_qa_e2e_db.py"), "--case", "c3-ic-trial", "--out", str(path)],
            cwd=root, capture_output=True, text=True, check=False)
        self.assertEqual(generated.returncode, 0, generated.stderr)
        client = TestClient(create_app(db_path=str(path), token="", enable_fetch_loop=False))
        roster = client.get("/api/verify/trials").json()
        admission = roster["admission"]
        self.assertEqual((admission["active_kind"], admission["can_finish_trial"]), ("trial", False))
        trial = next(row for row in roster["trials"] if row["id"] == admission["active_id"])
        self.assertEqual((trial["parameter"], trial["block"], trial["before"], trial["after"], trial["state"]),
                         ("carb_ratio", [660, 840], 5.0, 4.4, "maturing"))
        self.assertEqual((trial["maturing"]["days_elapsed"], trial["maturing"]["days_required"]), (6, 14))
        response = client.get("/api/verify/trials", params={"selected": trial["id"], "assessment": "retained"})
        self.assertEqual(response.status_code, 200, response.text)
        comparison = response.json()["selected"]["reassessment"]["comparison"]
        self.assertEqual(comparison["availability"], {"state": "available", "reason": None})
        self.assertEqual({arm: d["contributing_meals"] for arm, d in comparison["denominators"].items()},
                         {"before": 24, "after": 6})
        traces = {arm: view["trace"] for arm, view in comparison["views"].items()}
        self.assertEqual({arm: (t["alignment"], t["episodes"], t["left_off"], len(t["bins"]), t["traces"])
                          for arm, t in traces.items()},
                         {"before": ("meal", 24, 0, 55, None), "after": ("meal", 6, 0, 55, None)})
        rows = {row["key"]: row for row in comparison["outcomes"]}
        for key in ("tir", "tbr", "tar", "mean", "gmi", "cv"):
            with self.subTest(key=key):
                self.assertEqual(rows[key]["denominators"], {"before": 1440, "after": 360})
                self.assertIsNotNone(rows[key]["before"])
                self.assertIsNotNone(rows[key]["after"])
        self.assertEqual({row["assessment"]["state"] for row in comparison["outcomes"]}, {"unclear", "context"})

    def seed_trial(self):
        from datetime import datetime, timedelta
        from tests.test_trial_evidence import _seed_block_ic_switch
        from ciq_autotune.watched_change import reconcile_ingested_follow_up
        _seed_block_ic_switch(self.path)
        with Store.open(self.path) as store:
            store.upsert_bolus([{
                "seq_num": 10000 + day, "request_time": str(datetime(2026, 6, 5, 12) + timedelta(days=day)),
                "completion_time": str(datetime(2026, 6, 5, 12) + timedelta(days=day)),
                "description": "Bolus", "completion": "Completed", "insulin": 4.0,
                "carbs": 40.0, "carb_ratio": 4.4,
            } for day in range(14)])
            reconcile_ingested_follow_up(store)
        return self.client.get("/api/verify/trials", headers=self.headers).json()

    def test_finish_retry_restart_and_readonly_reassessment(self):
        read = self.seed_trial()
        identity = read["admission"]["active_id"]
        self.assertTrue(read["admission"]["can_finish_trial"])
        selected = self.client.get("/api/verify/trials", headers=self.headers,
                                   params={"selected": identity}).json()["selected"]
        self.assertFalse(selected["focus"]["available"])
        self.assertEqual(selected["focus"]["message"],
                         "Focus is unavailable while a Trial is live. It will not queue behind this change.")
        path = f"/api/verify/trials/{identity}/finish"
        body = {"request_id": "finish", "input_revision": read["input_revision"], "conclusion": "My observation"}
        response = self.client.post(path, headers=self.headers, json=body)
        self.assertEqual(response.status_code, 200, response.text)
        original = response.json()
        self.assertEqual(original["record"]["ending"]["kind"], "user_finished")
        self.assertEqual(original["record"]["ending"]["assessment"]["state"], "available")
        # A saved ending keeps its clock envelopes and no other view (ADR 463).
        self.assertEqual({arm: set(view) for arm, view in original["record"]["ending"]["assessment"]["views"].items()},
                         {"before": {"clock"}, "after": {"clock"}})
        self.assertIsNone(original["admission"]["active_id"])
        self.assertEqual(self.client.post(path, headers=self.headers, json=body).json(), original)
        changed = {**body, "request_id": "again", "conclusion": "Different"}
        retry = self.client.post(path, headers=self.headers, json=changed)
        self.assertEqual(retry.status_code, 200, retry.text)
        self.assertEqual(retry.json()["record"]["ending"], original["record"]["ending"])
        restarted = TestClient(create_app(db_path=self.path, token="synthetic-token", enable_fetch_loop=False))
        with Store.open_readonly(self.path) as store:
            revision, frontier = store.input_data_revision(), store.follow_up_frontier()
        for mode in ("original", "retained", "current"):
            detail = restarted.get("/api/verify/trials", headers=self.headers,
                                   params={"selected": identity, "assessment": mode}).json()["selected"]
            self.assertEqual(detail["original"]["ending"], original["record"]["ending"])
            self.assertEqual(detail["reassessment"] is None, mode == "original")
        with Store.open_readonly(self.path) as store:
            self.assertEqual(store.input_data_revision(), revision)
            self.assertEqual(store.follow_up_frontier(), frontier)

    def test_stale_finish_and_failed_ending_leave_no_partial_state(self):
        from unittest.mock import patch
        read = self.seed_trial()
        identity = read["admission"]["active_id"]
        path = f"/api/verify/trials/{identity}/finish"
        stale = self.client.post(path, headers=self.headers, json={"request_id": "stale", "input_revision": -1})
        self.assertEqual(stale.status_code, 409)
        with Store.open_readonly(self.path) as store:
            before = store.follow_up_record("trial", identity)
            frontier = store.follow_up_frontier()
        with patch("ciq_autotune.follow_up_comparison.compare_follow_up", side_effect=RuntimeError("synthetic failure")):
            with self.assertRaisesRegex(RuntimeError, "synthetic failure"):
                self.client.post(path, headers=self.headers, json={"request_id": "fail", "input_revision": read["input_revision"]})
        with Store.open_readonly(self.path) as store:
            self.assertEqual(store.follow_up_record("trial", identity), before)
            self.assertEqual(store.follow_up_frontier(), frontier)
            self.assertIsNone(store.follow_up_request("fail"))
            self.assertEqual(store.input_data_revision(), read["input_revision"])

    def test_competing_finishes_preserve_first_ending(self):
        from concurrent.futures import ThreadPoolExecutor
        read = self.seed_trial()
        path = f'/api/verify/trials/{read["admission"]["active_id"]}/finish'
        def finish(index):
            return self.client.post(path, headers=self.headers, json={
                "request_id": f"race-{index}", "input_revision": read["input_revision"], "conclusion": str(index)})
        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(finish, range(2)))
        self.assertTrue(all(response.status_code in (200, 409) for response in responses))
        winners = [response.json()["record"]["ending"] for response in responses if response.status_code == 200]
        self.assertTrue(winners)
        self.assertTrue(all(ending == winners[0] for ending in winners))

    def test_first_immature_finish_rolls_back_reconciliation(self):
        from tests.test_trial_evidence import _seed_block_ic_switch
        _seed_block_ic_switch(self.path)
        read = self.client.get("/api/verify/trials", headers=self.headers).json()
        identity = read["trials"][0]["id"]
        response = self.client.post(f"/api/verify/trials/{identity}/finish", headers=self.headers,
                                   json={"request_id": "immature", "input_revision": read["input_revision"]})
        self.assertEqual(response.status_code, 409, response.text)
        with Store.open_readonly(self.path) as store:
            self.assertIsNone(store.follow_up_frontier())
            self.assertIsNone(store.follow_up_record("trial", identity))
            self.assertIsNone(store.follow_up_request("immature"))

    def test_partial_durable_requests_do_not_become_legacy_writes(self):
        for path, body in (("/api/plan/apply", {"input_revision": 1}),
                           ("/api/focus", {"lever": "late_bolus", "request_id": "incomplete"}),
                           ("/api/focus/1/resolve", {"input_revision": 0})):
            self.assertEqual(self.client.post(path, headers=self.headers, json=body).status_code, 422)

    def seed_case(self, name):
        from scripts.qa_e2e_cases import QA_CASES, materialize_case
        with Store.open(self.path) as store:
            materialize_case(store, next(case for case in QA_CASES if case.name == name))
        return self.client.get("/api/guidance", headers=self.headers).json()

    def test_apply_retry_pending_withdrawal_and_source_conflicts(self):
        from tests.test_api import _token
        source = self.seed_case("basal-raise")
        body = {"request_id": "apply", "input_revision": source["input_revision"],
                "subject": "setting:basal_rate", "analysis_generation": source["analysis_generation"],
                "state_token": _token(source, "setting:basal_rate")}
        bad = self.client.post("/api/plan/apply", headers=self.headers,
                               json={**body, "request_id": "stale", "analysis_generation": "stale"})
        self.assertEqual(bad.status_code, 409)
        self.assertEqual(bad.json()["detail"]["code"], "stale_source")
        response = self.client.post("/api/plan/apply", headers=self.headers, json=body)
        self.assertEqual(response.status_code, 200, response.text)
        applied = response.json()
        self.assertEqual(applied["record"]["decision_context"]["state"], "available")
        self.assertTrue(applied["record"]["deliverable"]["rows"])
        self.assertTrue(applied["admission"]["focus_pin"]["available"], "a Done holds no Pin back (#518)")
        self.assertEqual(self.client.post("/api/plan/apply", headers=self.headers, json=body).json(), applied)
        changed = self.client.post("/api/plan/apply", headers=self.headers,
                                   json={**body, "subject": "setting:isf"})
        self.assertEqual(changed.status_code, 409, changed.text)
        self.assertEqual(changed.json()["detail"]["code"], "request_identity_mismatch")
        guidance = self.client.get("/api/guidance", headers=self.headers).json()
        basal = next(row for row in guidance["candidates"] if row["subject"] == "setting:basal_rate")
        self.assertEqual(basal["acknowledgment"]["state"], "waiting")
        withdrawal = {"request_id": "withdraw", "input_revision": applied["input_revision"],
                      "applied_at": applied["applied_at"], "reason": "Reconsidered"}
        response = self.client.post("/api/plan/history/withdraw", headers=self.headers, json=withdrawal)
        self.assertEqual(response.status_code, 200, response.text)
        original = response.json()
        self.assertTrue(original["admission"]["focus_pin"]["available"])
        self.assertEqual(self.client.post("/api/plan/history/withdraw", headers=self.headers, json=withdrawal).json(), original)
        retry = self.client.post("/api/plan/history/withdraw", headers=self.headers,
                                 json={**withdrawal, "request_id": "withdraw-again", "reason": "Other"})
        self.assertEqual(retry.status_code, 200, retry.text)
        self.assertEqual(retry.json()["record"]["withdrawal"], original["record"]["withdrawal"])
        fresh = self.client.get("/api/guidance", headers=self.headers).json()
        retry = self.client.post("/api/plan/apply", headers=self.headers, json={
            **body, "input_revision": fresh["input_revision"],
            "analysis_generation": fresh["analysis_generation"]})
        self.assertEqual(retry.status_code, 200, retry.text)
        self.assertEqual(retry.json(), applied)  # tokens and the withdrawal are not identity

    def test_plan_history_names_each_recorded_subject_at_read_time(self):
        # ADR 451: the history read serves each recorded subject's name beside its
        # identifier. The name is computed on read and never stored; the recorded
        # explanation is the served concern title at the moment of apply. A
        # correction-factor Plan can no longer be applied (ADR 564), so the one
        # recorded before that is written straight into the store, as it was saved.
        from tests.test_remove_isf_advice import DECIDED_AT, _record_isf_plan
        self.seed_case("pattern-near-tie")
        with Store.open(self.path) as store:
            _record_isf_plan(store)
        read = self.client.get("/api/plan/history", headers=self.headers).json()
        context = read["history"][0]["decision_context"]
        self.assertEqual(context["subjects"], ["setting:isf"])
        self.assertEqual(context["subject_titles"], ["Correction factor"])
        self.assertEqual(context["explanation"], "Correction factor")
        with Store.open_readonly(self.path) as store:
            stored = store.follow_up_record("plan", DECIDED_AT)
        self.assertNotIn("subject_titles", stored["decision_context"])
        self.assertEqual(stored["decision_context"]["subjects"], ["setting:isf"])

    def test_focus_pin_retry_and_unavailable_atomic_manual_assessment(self):
        from datetime import datetime
        from unittest.mock import patch
        from tests.test_scenario_engine import cgm_ramp
        from tests.test_api import _token
        source = self.seed_case("behavioral-missed-meal")
        body = {"request_id": "pin", "input_revision": source["input_revision"], "lever": "missed_meal",
                "subject": "habit:missed_meal", "analysis_generation": source["analysis_generation"],
                "state_token": _token(source, "habit:missed_meal")}
        with patch("ciq_autotune.api.wall_clock_now", return_value=datetime(2024, 5, 30, 23, 59)):
            response = self.client.post("/api/focus", headers=self.headers, json=body)
        self.assertEqual(response.status_code, 200, response.text)
        pinned = response.json()
        self.assertEqual(self.client.post("/api/focus", headers=self.headers, json=body).json(), pinned)
        with Store.open(self.path) as store:
            rows = cgm_ramp(10, 15, 40, 180, 1.4, 140)
            store.upsert_cgm([{"EventDateTime": str(row.t.replace(year=2024, month=6)),
                               "Readings (CGM / BGM)": row.bg, "Description": "EGV"} for row in rows])
            revision = store.input_data_revision()
        with patch("ciq_autotune.api.wall_clock_now", return_value=datetime(2024, 6, 12)):
            response = self.client.post(f'/api/focus/{pinned["id"]}/resolve', headers=self.headers,
                json={"request_id": "resolve", "input_revision": revision, "conclusion": "Recorded"})
        self.assertEqual(response.status_code, 200, response.text)
        ended = response.json()["record"]
        self.assertEqual(ended["ending"]["assessment"]["state"], "unavailable")
        self.assertEqual(ended["ending"]["kind"], "manual")
        self.assertEqual(self.client.post("/api/focus", headers=self.headers, json=body).json(), pinned)
        read = self.client.get("/api/verify/trials", headers=self.headers,
                               params={"kind": "focus", "selected": pinned["id"]}).json()
        self.assertEqual(read["selected"]["original"]["ending"], ended["ending"])
        self.assertEqual(self.client.post(f'/api/focus/{pinned["id"]}/resolve', headers=self.headers).status_code, 404)

    def test_public_focus_resolve_saves_available_exact_period_assessment(self):
        from datetime import datetime
        from unittest.mock import patch
        from tests.test_scenario_engine import cgm_ramp
        from tests.test_outcomes_trend import _snapshot_with_ic
        from ciq_autotune.follow_up_comparison import capture_comparison_context
        with Store.open(self.path) as store:
            store.upsert_settings_snapshot("2026-01-01 00:00:00", _snapshot_with_ic(10).settings)
            readings = cgm_ramp(10, 15, 40, 180, 1.4, 140) + cgm_ramp(11, 15, 40, 180, 1.4, 140)
            store.upsert_cgm([{"EventDateTime": str(row.t), "Readings (CGM / BGM)": row.bg,
                               "Description": "EGV"} for row in readings])
            with store.follow_up_transaction():
                focus = store.pin_focus("missed_meal", "2026-06-11 00:00:00")
                store.save_follow_up_record({"kind": "focus", "id": focus["id"], "version": "386:1", **focus,
                    "comparison_context": capture_comparison_context(store, at=datetime(2026, 6, 11),
                                                                     input_revision=store.input_data_revision())})
            revision = store.input_data_revision()
        with patch("ciq_autotune.api.wall_clock_now", return_value=datetime(2026, 6, 12)):
            response = self.client.post(f'/api/focus/{focus["id"]}/resolve', headers=self.headers,
                                       json={"request_id": "end", "input_revision": revision})
        self.assertEqual(response.status_code, 200, response.text)
        assessment = response.json()["record"]["ending"]["assessment"]
        self.assertEqual(assessment["state"], "available", assessment.get("reason"))
        self.assertEqual(assessment["periods"]["after"]["start"], "2026-06-11 00:00:00")
        self.assertEqual(assessment["adherence"]["before"]["rate"], 1)
        self.assertEqual(assessment["adherence"]["after"]["rate"], 1)

    def test_pattern_selected_retained_and_ending_keep_opportunity_readiness_immutable(self):
        from datetime import datetime
        from pathlib import Path
        from unittest.mock import patch
        from scripts.qa_e2e_cases import _materialize_pattern_focus_meals
        from ciq_autotune.follow_up_comparison import capture_comparison_context
        pin = datetime(2024, 5, 5)
        with Store.open(self.path) as store:
            _materialize_pattern_focus_meals(store)
            with store.follow_up_transaction():
                focus = store.pin_focus("late_bolus", str(pin), pattern_key="highs_after_meals")
                record = {"kind": "focus", "version": "386:1", **focus,
                    "decision_context": {"version": "386:1", "state": "available",
                        "captured_at": str(pin), "input_revision": store.input_data_revision(),
                        "action": None, "explanation": "Synthetic Pattern Focus.",
                        "source_window": {"start": "2024-05-01 00:00:00",
                                          "end": "2024-05-09 00:00:00"},
                        "policy": "synthetic:1", "subjects": ["pattern:highs_after_meals"],
                        "occurrences": [], "settings": [], "support": {}, "unknowns": [],
                        "outcome_window": {"start_min": 17 * 60, "end_min": 19 * 60}},
                    "comparison_context": capture_comparison_context(store, at=pin,
                        input_revision=store.input_data_revision())}
                store.save_follow_up_record(record)
            record = store.follow_up_record("focus", focus["id"])
            revision = store.input_data_revision()
        params = {"kind": "focus", "selected": focus["id"], "assessment": "retained"}
        before_bytes = Path(self.path).read_bytes()
        response = self.client.get("/api/verify/trials", headers=self.headers, params=params)
        self.assertEqual(response.status_code, 200, response.text)
        selected = response.json()["selected"]
        comparison = selected["reassessment"]["comparison"]
        readiness = comparison["readiness"]
        self.assertEqual([readiness[arm]["count"] for arm in ("before", "after")], [4, 4])
        self.assertEqual([comparison["denominators"][arm]["contributing_meals"]
                          for arm in ("before", "after")], [4, 4])
        self.assertTrue(all(comparison["denominators"][arm]["readings"] > 0
                            for arm in ("before", "after")))
        self.assertTrue(all(not r["criterion_met"] for r in readiness.values()))
        for arm in readiness.values():
            self.assertLessEqual({"unit", "observed", "measured", "unmeasured",
                "elapsed_days", "required_elapsed_days", "criterion_met",
                "contributing_dates", "reason", "count", "gate", "verdict"}, arm.keys())
            self.assertEqual((arm["measured"], arm["unmeasured"]), (4, 0))
            self.assertIsNone(arm["required_elapsed_days"])
        self.assertEqual(Path(self.path).read_bytes(), before_bytes)
        with Store.open_readonly(self.path) as store:
            self.assertEqual(store.follow_up_record("focus", focus["id"]), record)
            self.assertEqual(store.input_data_revision(), revision)
        with patch("ciq_autotune.api.wall_clock_now", return_value=datetime(2024, 5, 9)):
            ended = self.client.post(f'/api/focus/{focus["id"]}/resolve', headers=self.headers,
                json={"request_id": "pattern-end", "input_revision": revision,
                      "conclusion": "Synthetic observation"})
        self.assertEqual(ended.status_code, 200, ended.text)
        ending = ended.json()["record"]["ending"]
        self.assertEqual(ending["assessment"]["readiness"], readiness)
        self.assertEqual(ending["assessment"]["assessment"]["state"], "unclear")
        restarted = TestClient(create_app(db_path=self.path, token="synthetic-token", enable_fetch_loop=False))
        for mode in ("original", "retained", "current"):
            read = restarted.get("/api/verify/trials", headers=self.headers,
                                  params={**params, "assessment": mode})
            self.assertEqual(read.status_code, 200, read.text)
            self.assertEqual(read.json()["selected"]["original"]["ending"], ending)
        with Store.open_readonly(self.path) as store:
            self.assertEqual(store.follow_up_record("focus", focus["id"])["comparison_context"],
                             record["comparison_context"])

    def test_unique_captured_block_plan_matches_actual_schedule(self):
        from dataclasses import asdict
        from tests.test_trial_evidence import _seed_block_ic_switch
        from ciq_autotune.guidance import plan_deliverable
        from ciq_autotune.watched_change import reconcile_ingested_follow_up
        _seed_block_ic_switch(self.path)
        with Store.open(self.path) as store:
            plan = store.plan_history()[0]
            profile = store.settings_snapshots()[0].settings.active()
            with store.follow_up_transaction():
                store.save_follow_up_record({"kind": "plan", "id": plan["applied_at"], "version": "386:1", **plan,
                    "deliverable": {"version": "386:1", "state": "available", "source_profile": asdict(profile),
                                    "rows": plan_deliverable([asdict(s) for s in profile.segments], plan["items"])}})
            reconcile_ingested_follow_up(store)
            record = store.follow_up_records("trial")[0]
            self.assertEqual(record["reconciliation"]["state"], "available")
            self.assertEqual(record["reconciliation"]["applied_at"], plan["applied_at"])
            self.assertEqual(record["reconciliation"]["block"], [720, 900])
            self.assertEqual(store.follow_up_record("plan", plan["applied_at"])["reconciliation"], record["reconciliation"])
        read = self.client.get("/api/plan/history", headers=self.headers).json()
        self.assertEqual(read["history"][0]["reconciliation"], record["reconciliation"])

    def test_history_cache_reuses_only_matching_selection_mode_and_context(self):
        from unittest.mock import patch
        from ciq_autotune import watched_change
        from ciq_autotune.analyzers.scenario_config import ScenarioConfig
        with Store.open(self.path) as store:
            focus = store.pin_focus("late_bolus", "2026-06-01 00:00:00")
        identity = self.seed_trial()["admission"]["active_id"]
        with Store.open_queryonly(self.path) as store:
            revision = store.input_data_revision()
            frontier = store.follow_up_frontier()
        real_review = watched_change.review_trials
        calls = []

        def count_review(store, **kwargs):
            self.assertEqual(store.conn.execute("PRAGMA query_only").fetchone()[0], 1)
            calls.append(kwargs)
            return real_review(store, **kwargs)

        def read(params, status=200):
            response = self.client.get("/api/verify/trials", headers=self.headers, params=params)
            self.assertEqual(response.status_code, status, response.text)
            return response.json()

        with patch.object(watched_change, "review_trials", side_effect=count_review):
            results = {}
            for mode in ("original", "retained", "current"):
                params = {"selected": identity, "assessment": mode}
                count = len(calls)
                results[mode] = read(params)
                self.assertEqual(read(params), results[mode])
                self.assertEqual(len(calls), count + 1, "identical history reads must reuse compute")
            focus_params = {"kind": "focus", "selected": focus["id"]}
            count = len(calls)
            selected_focus = read(focus_params)
            self.assertEqual(selected_focus["selected"]["kind"], "focus")
            self.assertEqual(read(focus_params), selected_focus)
            self.assertEqual(len(calls), count + 1)
            count = len(calls)
            focus_roster = read({"kind": "focus"})
            self.assertEqual(read({"kind": "focus"}), focus_roster)
            self.assertEqual(len(calls), count + 1, "roster kind belongs to the cache identity")
            read({"kind": "trial"})  # the seed's trial roster is already cached
            self.assertEqual(len(calls), count + 1)
            for _ in range(2):
                count = len(calls)
                read({"selected": "unknown"}, 404)
                self.assertEqual(len(calls), count + 1, "unknown ids must not cache a result")
            self.assertEqual(read({"selected": identity}), results["original"])

            # Change executable configuration, not clinical verdicts or stored data.
            # Current context changes and is read anew; a Trial's retained comparison
            # executes no configuration, so it still reads as it did (ADR 554; a
            # Focus's refusal is test_follow_up_comparison's).
            def configured(**kwargs):
                return ScenarioConfig(**{"anchor_meal_min_carbs": 11.0, **kwargs})
            with patch("ciq_autotune.follow_up_comparison.ScenarioConfig", new=configured):
                for mode in ("retained", "current"):
                    params = {"selected": identity, "assessment": mode}
                    count = len(calls)
                    changed = read(params)
                    self.assertEqual(read(params), changed)
                    self.assertEqual(len(calls), count + 1)
                    reassessment = changed["selected"]["reassessment"]
                    if mode == "current":
                        self.assertNotEqual(reassessment["comparison_context"]["id"],
                            results[mode]["selected"]["reassessment"]["comparison_context"]["id"])
                    else:
                        self.assertEqual(reassessment["comparison"]["availability"],
                                         results[mode]["selected"]["reassessment"]["comparison"]["availability"])
            with Store.open_queryonly(self.path) as store:
                self.assertEqual(store.input_data_revision(), revision)
                self.assertEqual(store.follow_up_frontier(), frontier)
            with Store.open(self.path) as writer:
                writer.upsert_cgm([{"EventDateTime": "2026-06-20 12:00:00",
                                   "Readings (CGM / BGM)": 120, "Description": "Synthetic EGV"}])
            count = len(calls)
            refreshed = read({"selected": identity})
            self.assertGreater(refreshed["input_revision"], revision)
            self.assertEqual(read({"selected": identity}), refreshed)
            self.assertEqual(len(calls), count + 1, "a warm result cannot survive a Store revision change")

    def test_history_cache_rejects_crossed_revision_and_cache_invalidation(self):
        from unittest.mock import patch
        from ciq_autotune import watched_change
        identity = self.seed_trial()["admission"]["active_id"]
        real_review = watched_change.review_trials
        cache = self.client.app.state.result_cache
        for invalidate in ("store_revision", "cache_generation"):
            with self.subTest(invalidate=invalidate):
                # The roster is kept in the derived-results file (#579), so each
                # case starts at a revision no roster was computed for.
                with Store.open(self.path) as writer:
                    writer.upsert_cgm([{"EventDateTime": "2026-06-20 11:55:00",
                        "Readings (CGM / BGM)": 120, "Description": "Synthetic EGV"}])
                cache.bump()
                calls = []

                def crossed_review(store, **kwargs):
                    revision = store.input_data_revision()
                    result = real_review(store, **kwargs)
                    calls.append(revision)
                    if len(calls) == 1:
                        if invalidate == "store_revision":
                            with Store.open(self.path) as writer:
                                writer.upsert_cgm([{"EventDateTime": "2026-06-20 12:00:00",
                                    "Readings (CGM / BGM)": 120, "Description": "Synthetic EGV"}])
                        else:
                            cache.bump()
                        self.assertEqual(store.input_data_revision(), revision,
                                         "the compute must retain one SQLite snapshot")
                    return result

                with patch.object(watched_change, "review_trials", side_effect=crossed_review):
                    response = self.client.get("/api/verify/trials", headers=self.headers,
                                               params={"selected": identity})
                    self.assertEqual(response.status_code, 200, response.text)
                    with Store.open_queryonly(self.path) as store:
                        self.assertEqual(response.json()["input_revision"], store.input_data_revision())
                    # A crossed write computes again. A crossed invalidation alone
                    # leaves the store's revision, whose derived result is exact.
                    computes = 2 if invalidate == "store_revision" else 1
                    self.assertEqual(len(calls), computes)
                    repeated = self.client.get("/api/verify/trials", headers=self.headers,
                                               params={"selected": identity})
                    self.assertEqual(repeated.json(), response.json())
                    self.assertEqual(len(calls), computes)
