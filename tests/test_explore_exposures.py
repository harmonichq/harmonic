"""Public-contract tests for the Diagnose workstation exposures feed."""

import tempfile
import unittest
from datetime import datetime, timedelta

try:
    from fastapi.testclient import TestClient
    _HAS_FASTAPI = True
except ImportError:  # pragma: no cover
    _HAS_FASTAPI = False

from ciq_autotune.store import Store


def _cgm(t, bg):
    return {"EventDateTime": t.strftime("%Y-%m-%dT%H:%M:%S"),
            "Readings (CGM / BGM)": bg, "Description": "EGV"}


def _bolus(seq, t, carbs):
    return {"seq_num": seq, "request_time": t.strftime("%Y-%m-%d %H:%M:%S"),
            "description": "Bolus", "carbs": carbs}


class ExploreExposuresTest(unittest.TestCase):
    def _seeded_store(self):
        db = tempfile.NamedTemporaryFile(suffix=".db")
        store = Store.open(db.name)
        meal_t = datetime(2026, 6, 30, 12)
        store.upsert_bolus([_bolus(1, meal_t, 20)])
        store.upsert_cgm([
            _cgm(meal_t - timedelta(minutes=5), 110),
            _cgm(meal_t, 115),
            _cgm(meal_t + timedelta(minutes=5), 120),
        ])
        return db, store

    def _seed_scenario_events(self, store, bolus, cgm):
        store.upsert_cgm([
            _cgm(reading.t, reading.bg)
            for reading in cgm
        ])
        store.upsert_bolus([
            {"seq_num": index, "request_time": event.t.strftime("%Y-%m-%d %H:%M:%S"),
             "description": "Bolus", "carbs": event.carbs, "insulin": event.insulin,
             # Every dose stamps the ISF its meal converts with (ADR 563).
             "carb_ratio": event.carb_ratio, "isf": 40}
            for index, event in enumerate(bolus, start=1)
        ])

    def test_empty_store_keeps_every_exposure_family(self):
        from ciq_autotune.explore_exposures import build_exposures

        with tempfile.NamedTemporaryFile(suffix=".db") as db:
            with Store.open(db.name) as store:
                payload = build_exposures(store)

        self.assertEqual(set(payload), {"window", "exposures"})
        self.assertEqual(set(payload["exposures"]), {
            "lows", "meals", "highs", "correction_clusters",
        })
        for family in payload["exposures"].values():
            self.assertEqual(family, {
                "n": 0, "attributed": 0, "clean": 0, "uncaused": 0,
                "levers": [], "by_cause": {}, "occurrences": [],
            })

    def test_occurrences_and_family_rollups_keep_the_locked_invariants(self):
        from ciq_autotune.explore_exposures import build_exposures

        db, store = self._seeded_store()
        try:
            payload = build_exposures(store)
        finally:
            store.close()
            db.close()

        self.assertEqual(set(payload["window"]), {"start", "end"})
        for family in payload["exposures"].values():
            occurrences = family["occurrences"]
            self.assertEqual(family["n"], len(occurrences))
            self.assertEqual(family["attributed"], sum(
                occurrence["attributed"] for occurrence in occurrences))
            self.assertEqual(family["clean"], family["n"] - family["attributed"])
            self.assertEqual(family["attributed"], sum(
                occurrence["state"] == "fired" for occurrence in occurrences))
            self.assertTrue(all(
                occurrence["text"] == "" for occurrence in occurrences
                if not occurrence["attributed"]
            ))
            self.assertEqual(family["by_cause"], {
                title: sum(occurrence["cause_title"] == title for occurrence in occurrences)
                for title in {occurrence["cause_title"] for occurrence in occurrences}
                if title is not None
            })
            self.assertEqual(sum(family["by_cause"].values()), family["attributed"])
            levers = [occurrence["cause_lever"] for occurrence in occurrences
                      if occurrence["cause_lever"] is not None]
            self.assertEqual(set(family["levers"]), set(levers))
            self.assertEqual(len(family["levers"]), len(set(family["levers"])))
            for occurrence in occurrences:
                expected_keys = {
                    "t", "date", "bg", "insulin", "carbs", "worst_bg", "kind", "label",
                    "state", "attributed", "attributed_levers", "cause_lever",
                    "cause_title", "text", "verdicts", "ep_id",
                }
                optional_keys = set(occurrence) - expected_keys
                self.assertIn(optional_keys, (set(), {"outcome_minute"}))
                if "outcome_minute" in occurrence:
                    self.assertIsInstance(occurrence["outcome_minute"], int)
                    self.assertGreaterEqual(occurrence["outcome_minute"], 0)
                    self.assertLess(occurrence["outcome_minute"], 24 * 60)
                self.assertEqual(occurrence["attributed"], occurrence["state"] == "fired")
                for verdict in occurrence["verdicts"]:
                    self.assertEqual(set(verdict), {
                        "classifier", "matched", "detail", "evidence_tier", "silence_reason",
                    })

    def test_fired_drivers_keep_their_episode_cause_and_narrative(self):
        """A claim sits on the one opportunity its episode is counted on (#550). The
        over-treated low here is claimed from its rebound's synthesized High, which
        never reaches 250 and so is no high: the claim sits on the crash low, beside
        the low's own cause, and its episode's narrative stays the low's."""
        from ciq_autotune.explore_exposures import build_exposures
        from tests.test_scenario_engine import cgm_flat, cgm_ramp, corr, meal

        cgm = (
            cgm_flat(19, 18, 40, 120, 20)
            + cgm_ramp(19, 19, 0, 120, 1.75, 40)
            + cgm_ramp(19, 19, 40, 190, -1.4, 100)
            + cgm_ramp(19, 21, 20, 50, 4.0, 40)
            + cgm_ramp(19, 22, 0, 210, -1.2, 80)
        )
        bolus = [meal(19, 19, 0, carbs=40, dose=6), corr(19, 20, 0, units=4)]
        with tempfile.NamedTemporaryFile(suffix=".db") as db:
            with Store.open(db.name) as store:
                self._seed_scenario_events(store, bolus, cgm)
                payload = build_exposures(store)

        self.assertEqual(payload["exposures"]["highs"]["occurrences"], [])
        [low] = payload["exposures"]["lows"]["occurrences"]
        self.assertEqual(
            (low["kind"], low["state"], low["cause_lever"], low["cause_title"],
             low["attributed_levers"]),
            ("low", "fired", "correction_on_iob", "Correction on active insulin",
             ["correction_on_iob", "over_treated_low"]),
        )
        self.assertTrue(low["text"])
        for family in payload["exposures"].values():
            self.assertEqual(family["attributed"], sum(
                occurrence["state"] == "fired" for occurrence in family["occurrences"]
            ))
            self.assertEqual(sum(family["by_cause"].values()), family["attributed"])

    def test_every_occurrence_serves_its_anchor_bolus_dose_and_carbs(self):
        from ciq_autotune.explore_exposures import build_exposures
        from tests.test_scenario_engine import cgm_flat, cgm_ramp, corr, meal

        cgm = (
            # An unbolused rise past 250 in the afternoon: a high.
            cgm_flat(19, 14, 20, 150, 20)
            + cgm_ramp(19, 14, 40, 150, 3.0, 40)
            + cgm_ramp(19, 15, 20, 270, -3.0, 40)
            + cgm_flat(19, 16, 0, 150, 20)
            + cgm_flat(19, 18, 40, 120, 20)
            + cgm_ramp(19, 19, 0, 120, 1.75, 40)
            + cgm_ramp(19, 19, 40, 190, -1.4, 100)
            + cgm_ramp(19, 21, 20, 50, 4.0, 40)
            + cgm_ramp(19, 22, 0, 210, -1.2, 80)
        )
        # Two corrections are one correction pair, anchored at the second.
        bolus = [corr(19, 13, 0, units=1), meal(19, 19, 0, carbs=40, dose=6),
                 corr(19, 20, 0, units=4)]
        with tempfile.NamedTemporaryFile(suffix=".db") as db:
            with Store.open(db.name) as store:
                self._seed_scenario_events(store, bolus, cgm)
                payload = build_exposures(store)

        families = payload["exposures"]
        [served_meal] = families["meals"]["occurrences"]
        self.assertEqual((served_meal["t"], served_meal["bg"], served_meal.get("insulin"),
                          served_meal.get("carbs")), ("2026-06-19 19:00:00", None, 6, 40))
        [correction] = families["correction_clusters"]["occurrences"]
        self.assertEqual((correction["t"], correction.get("insulin"), correction.get("carbs")),
                         ("2026-06-19 20:00:00", 4, None))
        lows, highs = families["lows"]["occurrences"], families["highs"]["occurrences"]
        self.assertTrue(lows and highs)
        for occurrence in lows + highs:
            self.assertIsNotNone(occurrence["bg"])
            self.assertEqual({key: occurrence.get(key, "absent") for key in ("insulin", "carbs")},
                             {"insulin": None, "carbs": None})

    def test_announced_meal_low_stays_in_low_population_without_association(self):
        from ciq_autotune.explore_exposures import build_exposures
        from tests.test_scenario_engine import cgm_flat, cgm_ramp, corr, meal

        cgm = (
            cgm_flat(19, 18, 40, 120, 20)
            + cgm_ramp(19, 19, 0, 120, 1.75, 40)
            + cgm_ramp(19, 19, 40, 190, -1.4, 100)
            + cgm_ramp(19, 21, 20, 50, 4.0, 40)
            + cgm_ramp(19, 22, 0, 210, -1.2, 80)
        )
        bolus = [
            meal(19, 19, 0, carbs=40, dose=6),
            corr(19, 20, 0, units=4),
            meal(19, 21, 20, carbs=20, dose=2),
        ]
        with tempfile.NamedTemporaryFile(suffix=".db") as db:
            with Store.open(db.name) as store:
                self._seed_scenario_events(store, bolus, cgm)
                payload = build_exposures(store)

        low = next(row for row in payload["exposures"]["lows"]["occurrences"]
                   if row["t"] == "2026-06-19 21:20:00")
        own = next(v for v in low["verdicts"]
                   if v["classifier"] == "over_treated_low")
        self.assertEqual((own["matched"], own["silence_reason"]),
                         (False, "owned_by_announced_meal"))
        self.assertNotEqual(low["cause_lever"], "over_treated_low")
        self.assertEqual(payload["exposures"]["lows"]["n"], 1)

    def test_stack_whose_low_is_in_a_later_episode_is_the_patterns_low(self):
        # The habit counts the low its stack drove, however late in its look-ahead;
        # the Pattern counts that same low, though a later episode holds it, so the
        # row never reads 0 lows after a correction while its habit counts one.
        from ciq_autotune.analyzers.scenario.outcome_patterns import (
            build_outcome_patterns,
        )
        from ciq_autotune.explore_exposures import build_exposures
        from tests.test_scenario_engine import cgm_flat, cgm_ramp, corr

        cgm = (
            cgm_ramp(20, 14, 0, 160, -0.8, 60)
            + cgm_flat(20, 15, 5, 112, 150)
            + cgm_ramp(20, 17, 40, 112, -1.6, 30)
        )
        bolus = [corr(20, 14, 10, units=3), corr(20, 14, 40, units=3)]
        with tempfile.NamedTemporaryFile(suffix=".db") as db:
            with Store.open(db.name) as store:
                self._seed_scenario_events(store, bolus, cgm)
                exposures = build_exposures(store)

        roster = build_outcome_patterns(
            {}, exposures, {"patterns": [], "low_confidence": []},
        )
        cluster = exposures["exposures"]["correction_clusters"]["occurrences"]
        lows = exposures["exposures"]["lows"]["occurrences"]
        self.assertEqual(
            sum(
                item["cause_lever"] == "correction_stacking"
                for item in cluster
            ),
            1,
        )
        self.assertEqual(lows[0]["t"], "2026-06-20 18:10:00")
        self.assertNotEqual(cluster[0]["ep_id"], lows[0]["ep_id"])
        self.assertIn("correction_stacking", lows[0]["attributed_levers"])
        self.assertEqual(lows[0]["corrections"]["correction_stacking"],
                         "2026-06-20 14:40:00")
        pattern = next(item for item in roster
                       if item["key"] == "lows_after_correcting_highs")
        self.assertEqual((pattern["k"], pattern["n"]), (1, 1))

    def test_a_high_an_over_treated_low_owns_is_not_uncaused(self):
        # #422: the window's only High creeps across 250 mg/dL too slowly to judge, in
        # its own leverless Episode, two hours after a 55 mg/dL low whose rebound owns
        # it. The app has explained it, so it is not a High with no cause detected.
        from ciq_autotune.explore_exposures import build_exposures
        from tests.test_scenario_engine import flat_approach_rebound

        def highs(cgm):
            with tempfile.NamedTemporaryFile(suffix=".db") as db:
                with Store.open(db.name) as store:
                    self._seed_scenario_events(store, [], cgm)
                    return build_exposures(store)["exposures"]["highs"]

        owned = highs(flat_approach_rebound(13))
        alone = highs(flat_approach_rebound(13, low=False))
        self.assertEqual((owned["n"], owned["uncaused"]), (1, 0))
        self.assertEqual((alone["n"], alone["uncaused"]), (1, 1))
        [occurrence] = owned["occurrences"]
        self.assertEqual(
            (occurrence["attributed"], occurrence["cause_lever"],
             occurrence["attributed_levers"]),
            (False, None, []),
        )

    def test_every_claim_carries_its_episodes_severity(self):
        # ADR 593: the severity the scenario engine scores for the claiming episode,
        # beside every attributed lever, including the low a stacked pair reached.
        from ciq_autotune.explore_exposures import build_exposures
        from scripts.qa_e2e_cases import QA_CASES, materialize_case

        case = next(case for case in QA_CASES if case.name == "pattern-correction-collapse")
        with tempfile.NamedTemporaryFile(suffix=".db") as db:
            with Store.open(db.name) as store:
                materialize_case(store, case)
            with Store.open_readonly(db.name) as store:
                feed = build_exposures(store, window_days=30)["exposures"]
        for family, rows in feed.items():
            for occurrence in rows["occurrences"]:
                self.assertEqual(sorted(occurrence.get("claim_severity", {})),
                                 sorted(set(occurrence["attributed_levers"])),
                                 (family, occurrence["t"]))
        lows = {occurrence["t"]: occurrence["claim_severity"]
                for occurrence in feed["lows"]["occurrences"]
                if occurrence["attributed_levers"]}
        self.assertEqual(lows, {
            "2024-05-14 16:05:00": {"correction_stacking": 720.0},
            "2024-05-24 22:00:00": {"correction_on_iob": 3377.5},
            "2024-05-25 22:00:00": {"correction_on_iob": 3377.5},
            "2024-05-26 13:55:00": {"over_treated_low": 1450.0},
        })


@unittest.skipUnless(_HAS_FASTAPI, "api extra not installed")
class ExploreExposuresRouteTest(unittest.TestCase):
    def test_registered_route_returns_the_feed(self):
        from ciq_autotune.api import create_app

        with tempfile.NamedTemporaryFile(suffix=".db") as db:
            client = TestClient(create_app(db_path=db.name, token=None, enable_fetch_loop=False))
            response = client.get("/api/explore/exposures")

        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(set(response.json()), {"window", "exposures"})


if __name__ == "__main__":
    unittest.main()
