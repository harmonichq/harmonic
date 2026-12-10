"""Tests for ciq_autotune.day_navigator — the Day surface's per-day severity feed
(#248 / ADR 0030) behind ``/day-navigator?month=YYYY-MM``.

Coverage:
* **month span + pad** — the returned days cover the calendar month ± a week, ascending.
* **per-day stats** — TIR + distinct high *runs* (not per-tick), bucketed by pump-local day.
* **lows** — each day counts the Lows whose nadir falls on it, as the Overview's low
  events read counts them (#692, ADR 692), so the day marks add up to the card.
* **curve** — a downsampled ``[{x, bg}]`` sparkline with x = fractional hour-of-day.
* **no-data days** — render with ``has_data=False`` and empty stats so the grid stays intact.
"""

import tempfile
import unittest
from datetime import date, datetime, timedelta

try:
    from fastapi.testclient import TestClient
    _HAS_FASTAPI = True
except ImportError:  # pragma: no cover
    _HAS_FASTAPI = False

from ciq_autotune.day_navigator import build_day_navigator, _month_bounds
from ciq_autotune.store import Store


def _egv(ts, bg):
    return {"EventDateTime": ts, "Readings (CGM / BGM)": bg, "Description": "EGV"}


class MonthBoundsTest(unittest.TestCase):
    def test_bounds(self):
        self.assertEqual(_month_bounds("2026-06"), (date(2026, 6, 1), date(2026, 6, 30)))

    def test_december_rolls_year(self):
        self.assertEqual(_month_bounds("2026-12"), (date(2026, 12, 1), date(2026, 12, 31)))


class DayStatsTest(unittest.TestCase):
    def _day(self, bgs):
        store = Store.open(":memory:")
        self.addCleanup(store.close)
        store.upsert_cgm([_egv(f"2026-06-16T{8 + k // 12:02d}:{k % 12 * 5:02d}:00", bg)
                          for k, bg in enumerate(bgs)])
        days = {d["iso"]: d for d in build_day_navigator(store, "2026-06")["days"]}
        return {k: days["2026-06-16"][k] for k in ("lows", "highs", "tir")}

    def test_tir_and_runs(self):
        # Two Lows (a run is one excursion, not per-tick) and one high run.
        st = self._day([60, 55, 120, 130, 65, 200, 210, 150])
        self.assertEqual(st["lows"], 2)
        self.assertEqual(st["highs"], 1)
        # in-range: 120,130,150 = 3 of 8
        self.assertEqual(st["tir"], round(3 / 8 * 100))

    def test_all_in_range(self):
        self.assertEqual(self._day([100, 110, 120]), {"lows": 0, "highs": 0, "tir": 100})

    def test_a_dip_to_exactly_70_is_a_low_and_in_range(self):
        self.assertEqual(self._day([90, 80, 70, 80, 90]), {"lows": 1, "highs": 0, "tir": 100})


class BuildDayNavigatorTest(unittest.TestCase):
    def setUp(self):
        self.store = Store.open(":memory:")
        self.addCleanup(self.store.close)
        # The first day: one low run + one high run; the second day: all in range.
        self.store.upsert_cgm([
            _egv("2026-06-16T00:00:00", 60), _egv("2026-06-16T00:05:00", 58),
            _egv("2026-06-16T08:00:00", 120), _egv("2026-06-16T12:00:00", 190),
            _egv("2026-06-16T18:00:00", 110),
            _egv("2026-06-17T09:00:00", 100), _egv("2026-06-17T15:00:00", 130),
        ])

    def test_month_span_and_pad(self):
        nav = build_day_navigator(self.store, "2026-06")
        self.assertEqual(nav["month"], "2026-06")
        isos = [d["iso"] for d in nav["days"]]
        # ascending, first day is 7 days before June 1, last is 7 days after June 30
        self.assertEqual(isos[0], "2026-05-25")
        self.assertEqual(isos[-1], "2026-07-07")
        self.assertEqual(isos, sorted(isos))

    def test_real_day_stats_and_curve(self):
        nav = build_day_navigator(self.store, "2026-06")
        by_iso = {d["iso"]: d for d in nav["days"]}
        jun16 = by_iso["2026-06-16"]
        self.assertTrue(jun16["has_data"])
        self.assertEqual(jun16["lows"], 1)   # 60,58 are one Low, ended by the 120
        self.assertEqual(jun16["highs"], 1)  # single 190 tick
        self.assertTrue(jun16["curve"])
        for pt in jun16["curve"]:
            self.assertGreaterEqual(pt["x"], 0.0)
            self.assertLessEqual(pt["x"], 1.0)
        # midnight reading maps to x≈0, evening reading maps to x≈0.75
        self.assertAlmostEqual(jun16["curve"][0]["x"], 0.0, places=3)
        self.assertAlmostEqual(jun16["curve"][-1]["x"], 18 / 24, places=2)

    def test_no_data_day_is_greyed(self):
        nav = build_day_navigator(self.store, "2026-06")
        by_iso = {d["iso"]: d for d in nav["days"]}
        gap = by_iso["2026-06-20"]
        self.assertFalse(gap["has_data"])
        self.assertEqual(gap["curve"], [])
        self.assertEqual(gap["tir"], 0)
        self.assertEqual(gap["lows"], 0)


# --- The day marks add up to the card (#692, ADR 692) ------------------------
#
# Glucose at 120 every five minutes from 1 Mar to 9 Apr 2026, with each Low drawn
# into the readings below. Every expected count is counted off this recipe, never
# read off either read's output. The low events read's windows end at 10 Apr: the
# 14 days hold 27 Mar to 9 Apr and their previous 14 hold 13 to 26 Mar; the 30
# days hold 11 Mar to 9 Apr and their previous 30 hold 9 Feb to 10 Mar.

_FIRST_DAY = datetime(2026, 3, 1)
_DAYS = 40


def _dip(start, values):
    """Readings every five minutes from ``start``."""
    return {start + timedelta(minutes=5 * k): bg for k, bg in enumerate(values)}


def _low(start):
    """A dip under 70 with its nadir, 60, ten minutes after ``start``."""
    return _dip(start, [90, 68, 60, 66, 90])


_PREVIOUS_30 = datetime(2026, 3, 5, 2, 50)       # in the 30 days' previous window
_IN_30_ONLY = datetime(2026, 3, 12, 2, 50)       # in the 30 days, before the 14
_PREVIOUS_14 = datetime(2026, 3, 20, 2, 50)      # in the 14 days' previous window
_OVER_OPENING = datetime(2026, 3, 26, 23, 50)    # crosses 27 Mar's midnight, nadir after it
_OVER_MONTH = datetime(2026, 3, 31, 23, 50)      # crosses 1 Apr's midnight, nadir after it
_EXACTLY_70 = datetime(2026, 4, 3, 3, 0)         # nadir exactly 70: one Low
_TO_72 = datetime(2026, 4, 3, 8, 0)              # a dip to 72: no Low
_GAPPED = datetime(2026, 4, 5, 2, 0)             # 45 minutes with no reading inside: two Lows
_FALSE_LOW = datetime(2026, 4, 7, 2, 40)         # under 70, answered false-low: no Low
_FALSE_LOW_NADIR = _FALSE_LOW + timedelta(minutes=20)
_TO_FLAG = datetime(2026, 4, 8, 2, 50)           # flagged and cleared through the API
_TO_FLAG_NADIR = _TO_FLAG + timedelta(minutes=10)


def _readings():
    bg = {}
    t = _FIRST_DAY
    while t < _FIRST_DAY + timedelta(days=_DAYS):
        bg[t] = 120
        t += timedelta(minutes=5)
    for start in (_PREVIOUS_30, _IN_30_ONLY, _PREVIOUS_14, _TO_FLAG):
        bg.update(_low(start))
    for start in (_OVER_OPENING, _OVER_MONTH):
        bg.update(_dip(start, [68, 66, 62, 60, 65, 80]))   # nadir 00:05 the next day
    bg.update(_dip(_EXACTLY_70, [90, 80, 72, 70, 72, 85]))
    bg.update(_dip(_TO_72, [90, 80, 72, 74, 90]))
    bg.update(_dip(_GAPPED, [66, 60, 64]))
    for k in range(3, 11):                                 # 02:15 to 02:50: no reading
        del bg[_GAPPED + timedelta(minutes=5 * k)]
    bg.update(_dip(_GAPPED + timedelta(minutes=55), [63, 58, 66, 90]))
    bg.update(_dip(_FALSE_LOW, [100, 90, 80, 66, 55, 60, 75, 95]))
    return bg


def _seed(path):
    with Store.open(path) as store:
        store.upsert_cgm([_egv(t.strftime("%Y-%m-%dT%H:%M:%S"), float(v))
                          for t, v in sorted(_readings().items())])
        store.record_prompt_response(detector="low", anchor_t=_FALSE_LOW_NADIR,
                                     answer="false-low", answered_at=datetime(2026, 4, 8, 12))


# Every day with a Low, by the day of its nadir; every other day has none.
_LOWS_BY_DAY = {
    "2026-03-05": 1, "2026-03-12": 1, "2026-03-20": 1,
    "2026-03-27": 1,   # over the 14 days' opening: not on 26 Mar
    "2026-04-01": 1,   # over the first of April: not on 31 Mar
    "2026-04-03": 1,   # the dip to exactly 70; the dip to 72 is none
    "2026-04-05": 2,   # the gapped stretch
    "2026-04-08": 1,   # 7 Apr's flagged false low is none
}


def _day(iso):
    return date.fromisoformat(iso)


@unittest.skipUnless(_HAS_FASTAPI, "api extra not installed")
class DayMarksCountTheCardsLowsTest(unittest.TestCase):
    def setUp(self):
        from ciq_autotune.api import create_app
        self.tmp = tempfile.NamedTemporaryFile(suffix=".db")
        self.addCleanup(self.tmp.close)
        _seed(self.tmp.name)
        self.client = TestClient(create_app(db_path=self.tmp.name, token=None,
                                            enable_fetch_loop=False))

    def _navigator(self, month):
        response = self.client.get("/api/day-navigator", params={"month": month})
        self.assertEqual(response.status_code, 200, response.text)
        return {d["iso"]: d for d in response.json()["days"]}

    def _card(self, days):
        response = self.client.get("/api/explore/low-events", params={"days": days})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def _lows_by_day(self):
        """Each served day's lows, taken once: March's days from March, April's
        from April."""
        march, april = self._navigator("2026-03"), self._navigator("2026-04")
        return {iso: (march if iso < "2026-04-01" else april)[iso]["lows"]
                for iso in {**march, **april}}

    def test_each_day_counts_the_lows_whose_nadir_falls_on_it(self):
        served = self._lows_by_day()
        self.assertEqual({iso: n for iso, n in served.items() if n}, _LOWS_BY_DAY)

    def test_two_months_serve_their_shared_days_the_same_count(self):
        march, april = self._navigator("2026-03"), self._navigator("2026-04")
        shared = sorted(set(march) & set(april))
        self.assertEqual((shared[0], shared[-1]), ("2026-03-25", "2026-04-07"))
        self.assertEqual(march["2026-03-31"]["lows"], 0)
        self.assertEqual(march["2026-04-01"]["lows"], 1)
        for iso in shared:
            self.assertEqual(march[iso]["lows"], april[iso]["lows"], iso)

    def test_the_day_marks_add_up_to_the_card(self):
        served = self._lows_by_day()

        def summed(first, last):
            return sum(n for iso, n in served.items() if _day(first) <= _day(iso) <= _day(last))

        for days, window, previous, lows, previous_lows in (
                (14, ("2026-03-27", "2026-04-09"), ("2026-03-13", "2026-03-26"), 6, 1),
                (30, ("2026-03-11", "2026-04-09"), ("2026-02-09", "2026-03-10"), 8, 1)):
            card = self._card(days)
            self.assertEqual(card["window"]["start"], f"{window[0]} 00:00:00")
            self.assertEqual(card["previous"]["start"], f"{previous[0]} 00:00:00")
            self.assertEqual((card["lows"], card["previous"]["lows"]), (lows, previous_lows))
            self.assertEqual(summed(*window), lows, days)
            self.assertEqual(summed(*previous), previous_lows, days)

    def test_a_false_low_answer_removes_the_mark_and_clearing_it_restores_it(self):
        anchor = {"detector": "low", "anchor_t": _TO_FLAG_NADIR.strftime("%Y-%m-%d %H:%M:%S")}
        self.assertEqual(self._navigator("2026-04")["2026-04-08"]["lows"], 1)
        response = self.client.post("/api/prompts/answer", json={**anchor, "answer": "false-low"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self._navigator("2026-04")["2026-04-08"]["lows"], 0)
        response = self.client.request("DELETE", "/api/prompts/answer", json=anchor)
        self.assertEqual(response.json(), {"cleared": 1})
        self.assertEqual(self._navigator("2026-04")["2026-04-08"]["lows"], 1)


if __name__ == "__main__":
    unittest.main()
