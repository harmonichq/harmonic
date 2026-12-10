"""Public-contract tests for the Overview's low events read (#692, ADR 692).

The store here is manufactured: glucose at 120 every five minutes from 1 Mar to
9 Apr 2026, with each Low drawn into the readings by the recipe below and every
answer and carb entry written as the person would write it. Every served figure is
a literal counted off that recipe, never read off the builder's output.

The windows end at 10 Apr. The 14 days open on 27 Mar and their previous 14 on
13 Mar; the 30 days open on 11 Mar and their previous 30 hold 1 to 10 Mar; the 90
days open on 10 Jan, and their previous 90 hold no reading.
"""

import tempfile
import unittest
from datetime import datetime, timedelta
from unittest.mock import patch

try:
    from fastapi.testclient import TestClient
    _HAS_FASTAPI = True
except ImportError:  # pragma: no cover
    _HAS_FASTAPI = False

from ciq_autotune.events import CarbEntry
from ciq_autotune.low_events import low_nadirs
from ciq_autotune.store import Store

_FIRST_DAY = datetime(2026, 3, 1)
_DAYS = 40
_END = datetime(2026, 4, 10)
# The first carb-log row, 3 days and 6 hours before the end: 3 observed days.
_LOG_STARTS = _END - timedelta(days=3, hours=6)
_ANSWERED = datetime(2026, 4, 8, 12)  # inside every window, after the log starts


def _at(day, hh, mm):
    month, day = (3, day) if day > 9 else (4, day)
    return datetime(2026, month, day, hh, mm)


def _dip(start, values):
    """Readings every five minutes from ``start``."""
    return {start + timedelta(minutes=5 * k): bg for k, bg in enumerate(values)}


def _low(start, nadir=60):
    """A dip under 70 with its nadir ten minutes after ``start``."""
    return _dip(start, [90, 68, nadir, 66, 90])


def _nadir(start):
    return start + timedelta(minutes=10)


# --- The recipe -------------------------------------------------------------

# The 14 days' Lows. Each comment says what the Low exercises.
_EXACTLY_70 = _at(1, 3, 0)          # nadir exactly 70: one Low
_TO_72 = _at(1, 8, 0)               # a dip to 72: no Low
_OVER_OPENING = _at(26, 23, 50)     # crosses 27 Mar's midnight, nadir after it
_GAPPED = _at(2, 2, 0)              # 45 minutes with no reading inside: two Lows
_FALSE_UNDER = _at(3, 2, 40)        # under 70, answered false-low: no Low
_FALSE_AT_70 = _at(3, 14, 45)       # exactly 70, answered false-low: no Low
_CARBS = _at(4, 2, 50)              # answered carbs
_NO = _at(4, 8, 50)                 # answered no
_NOT_SURE = _at(4, 14, 50)          # answered not-sure, and a manual entry 10 min after
_NO_LATE = _at(5, 2, 50)            # answered no after the window's end
_COVERED = _at(6, 2, 50)            # a manual entry 10 min after, no answer
_ENTRY_30 = _at(6, 8, 50)           # a manual entry 30 min after its nadir
_LOW_PROMPT = _at(6, 14, 50)        # a low-prompt entry at its nadir
_COVERED_LATE = _at(7, 2, 50)       # a covering entry recorded after the end
_BESIDE_66 = _at(8, 2, 50)          # nadir 66, a manual entry 25 min after it

# Before the 14 days: two Lows in their previous 14, one in the 30 days' previous.
_PREVIOUS_14 = (_at(15, 2, 50), _at(20, 2, 50))
_PREVIOUS_30 = datetime(2026, 3, 5, 2, 50)


def _readings():
    """Every reading of the store, by instant."""
    bg = {}
    t = _FIRST_DAY
    while t < _FIRST_DAY + timedelta(days=_DAYS):
        bg[t] = 120
        t += timedelta(minutes=5)
    bg.update(_dip(_EXACTLY_70, [90, 80, 72, 70, 72, 85]))
    bg.update(_dip(_TO_72, [90, 80, 72, 74, 90]))
    bg.update(_dip(_OVER_OPENING, [68, 66, 62, 60, 65, 80]))
    bg.update(_dip(_GAPPED, [66, 60, 64]))
    for k in range(3, 11):                       # 02:15 to 02:50: no reading
        del bg[_GAPPED + timedelta(minutes=5 * k)]
    bg.update(_dip(_GAPPED + timedelta(minutes=55), [63, 58, 66, 90]))
    bg.update(_dip(_FALSE_UNDER, [100, 90, 80, 66, 55, 60, 75, 95]))
    bg.update(_dip(_FALSE_AT_70, [90, 80, 72, 70, 70, 72, 90]))
    for start in (_CARBS, _NO, _NOT_SURE, _NO_LATE, _COVERED, _ENTRY_30, _LOW_PROMPT,
                  _COVERED_LATE, *_PREVIOUS_14, _PREVIOUS_30):
        bg.update(_low(start))
    bg.update(_low(_BESIDE_66, nadir=66))
    return bg


def _cgm_rows(bg):
    return [{"EventDateTime": t.strftime("%Y-%m-%dT%H:%M:%S"),
             "Readings (CGM / BGM)": float(value), "Description": "EGV"}
            for t, value in sorted(bg.items())]


def _entry(t, *, source="manual", created_at=None):
    return CarbEntry(t, 15.0, "exact", source, created_at=created_at or _LOG_STARTS)


def _seed(path):
    with Store.open(path) as store:
        store.upsert_cgm(_cgm_rows(_readings()))
        for start, answer, answered_at in (
                (_FALSE_UNDER + timedelta(minutes=20), "false-low", _ANSWERED),
                (_FALSE_AT_70 + timedelta(minutes=15), "false-low", _ANSWERED),
                (_nadir(_CARBS), "carbs", _ANSWERED),
                (_nadir(_NO), "no", _ANSWERED),
                (_nadir(_NOT_SURE), "not-sure", _ANSWERED),
                (_nadir(_NO_LATE), "no", _END + timedelta(hours=8))):
            store.record_prompt_response(detector="low", anchor_t=start, answer=answer,
                                         answered_at=answered_at)
        store.record_prompt_response(detector="missed-meal", anchor_t=_at(5, 12, 0),
                                     answer="no", answered_at=_ANSWERED)
        for entry in (
                _entry(_nadir(_NOT_SURE) + timedelta(minutes=10)),
                _entry(_nadir(_COVERED) + timedelta(minutes=10)),
                _entry(_nadir(_ENTRY_30) + timedelta(minutes=30)),
                _entry(_nadir(_LOW_PROMPT), source="low-prompt"),
                _entry(_nadir(_COVERED_LATE) + timedelta(minutes=10),
                       created_at=_END + timedelta(hours=9)),
                _entry(_nadir(_BESIDE_66) + timedelta(minutes=25)),
                # Pre-empted: no reading at or under 75 within 30 minutes.
                _entry(_at(8, 16, 0)),
                # Not pre-empted: a low-prompt entry, and one recorded after the end.
                _entry(_at(8, 20, 0), source="low-prompt"),
                _entry(_at(9, 16, 0), created_at=_END + timedelta(hours=10))):
            store.upsert_carb_entry(entry)


def _stamp(t):
    return t.strftime("%Y-%m-%d %H:%M:%S")


def _expected(days, *, lows, previous_reading_days, previous_lows):
    opens = _END - timedelta(days=days)
    return {
        "window": {"start": _stamp(opens), "end": _stamp(_END), "data_days": days},
        "lows": lows,
        "previous": {"start": _stamp(opens - timedelta(days=days)), "end": _stamp(opens),
                     "data_days": days, "reading_days": previous_reading_days,
                     "lows": previous_lows},
        "answers": {"confirmed_rescue": 1, "explicit_no": 1, "not_sure": 1},
        "carb_logged_lows": 1,
        "preempted_lows": 1,
        "observed_days": 3,
    }


# The 14 days' Lows: the dip to 70, the run over the opening, the gapped run's two,
# and the eleven single dips from _CARBS to _BESIDE_66.
_LOWS_14 = 1 + 1 + 2 + 9


@unittest.skipUnless(_HAS_FASTAPI, "api extra not installed")
class LowEventsReadTest(unittest.TestCase):
    def setUp(self):
        from ciq_autotune.api import create_app
        self.tmp = tempfile.NamedTemporaryFile(suffix=".db")
        self.client = TestClient(create_app(db_path=self.tmp.name, token=None,
                                            enable_fetch_loop=False))

    def tearDown(self):
        self.tmp.close()

    def _body(self, days):
        response = self.client.get("/api/explore/low-events", params={"days": days})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_fourteen_days(self):
        _seed(self.tmp.name)
        self.assertEqual(self._body(14), _expected(
            14, lows=_LOWS_14, previous_reading_days=14, previous_lows=2))

    def test_thirty_days_and_a_partly_recorded_previous_window(self):
        _seed(self.tmp.name)
        self.assertEqual(self._body(30), _expected(
            30, lows=_LOWS_14 + 2, previous_reading_days=10, previous_lows=1))

    def test_a_previous_window_with_no_reading_has_no_low_count(self):
        _seed(self.tmp.name)
        self.assertEqual(self._body(90), _expected(
            90, lows=_LOWS_14 + 3, previous_reading_days=0, previous_lows=None))

    def test_every_low_count_is_the_one_function_s(self):
        """A Low the one path from readings to Lows returns is a Low the card counts:
        the read derives no Low of its own (ADR 692)."""
        import ciq_autotune.low_events as low_events
        _seed(self.tmp.name)
        real = low_events.low_nadirs
        extra = datetime(2026, 4, 9, 12, 0)
        with patch.object(low_events, "low_nadirs",
                          side_effect=lambda store, *a, **k: sorted(real(store, *a, **k) + [extra])):
            body = self._body(14)
        self.assertEqual(body["lows"], _LOWS_14 + 1)

    def test_a_store_with_no_readings_serves_a_null_window(self):
        self.assertEqual(self._body(30), dict.fromkeys(
            ("window", "lows", "previous", "answers", "carb_logged_lows",
             "preempted_lows", "observed_days")))

    def test_any_other_window_is_refused(self):
        response = self.client.get("/api/explore/low-events", params={"days": 7})
        self.assertEqual(response.status_code, 400)


class LowNadirsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.NamedTemporaryFile(suffix=".db")

    def tearDown(self):
        self.tmp.close()

    def _bounded_equals_unbounded(self, start, end):
        with Store.open(self.tmp.name) as store:
            everything = low_nadirs(store)
            self.assertEqual(low_nadirs(store, start, end),
                             [t for t in everything if start <= t < end])
        return everything

    def test_the_unbounded_read_anchors_each_low_once_at_its_nadir(self):
        _seed(self.tmp.name)
        with Store.open(self.tmp.name) as store:
            nadirs = low_nadirs(store)
        self.assertIn(_EXACTLY_70 + timedelta(minutes=15), nadirs)
        self.assertIn(_OVER_OPENING + timedelta(minutes=15), nadirs)
        self.assertIn(_GAPPED + timedelta(minutes=5), nadirs)
        self.assertIn(_GAPPED + timedelta(minutes=60), nadirs)
        self.assertEqual(len(nadirs), _LOWS_14 + 3)
        self.assertEqual(nadirs, sorted(nadirs))

    def test_bounds_cutting_through_a_run_and_a_flagged_excursion(self):
        _seed(self.tmp.name)
        # Through the run over the 14 days' opening, and through the gapped run.
        self._bounded_equals_unbounded(_at(27, 0, 0), _GAPPED + timedelta(minutes=7))
        # Through the flagged excursions, either side.
        self._bounded_equals_unbounded(_FALSE_UNDER + timedelta(minutes=22),
                                       _FALSE_AT_70 + timedelta(minutes=17))
        # Open on one side.
        with Store.open(self.tmp.name) as store:
            everything = low_nadirs(store)
            self.assertEqual(low_nadirs(store, start=_at(27, 0, 0)),
                             [t for t in everything if t >= _at(27, 0, 0)])
            self.assertEqual(low_nadirs(store, end=_at(27, 0, 0)),
                             [t for t in everything if t < _at(27, 0, 0)])

    def test_a_run_longer_than_the_read_margin_is_read_whole(self):
        """A sensor reading at or under 70 for days without a gap: its nadir lies
        more than a day outside the bounds, and a local minimum lies inside them."""
        start = datetime(2026, 5, 1)
        bg = {start + timedelta(minutes=5 * k): 66 for k in range(4 * 288)}
        bg[start + timedelta(hours=12)] = 50          # the run's nadir, day 0
        bg[start + timedelta(days=2, hours=12)] = 60  # a local minimum, day 2
        bg[start - timedelta(minutes=5)] = 120
        bg[start + timedelta(days=4)] = 120
        with Store.open(self.tmp.name) as store:
            store.upsert_cgm(_cgm_rows(bg))
        everything = self._bounded_equals_unbounded(start + timedelta(days=2),
                                                    start + timedelta(days=3))
        self.assertEqual(everything, [start + timedelta(hours=12)])
        # The same from the other side: the nadir after the read's end.
        bg[start + timedelta(hours=12)] = 66
        bg[start + timedelta(days=3, hours=20)] = 50
        tmp = tempfile.NamedTemporaryFile(suffix=".db")
        self.addCleanup(tmp.close)
        with Store.open(tmp.name) as store:
            store.upsert_cgm(_cgm_rows(bg))
            self.assertEqual(low_nadirs(store), [start + timedelta(days=3, hours=20)])
            self.assertEqual(low_nadirs(store, start + timedelta(days=1),
                                        start + timedelta(days=2, hours=13)), [])

    def test_an_empty_store_has_no_lows(self):
        with Store.open(self.tmp.name) as store:
            self.assertEqual(low_nadirs(store), [])
            self.assertEqual(low_nadirs(store, datetime(2026, 5, 1), datetime(2026, 5, 2)),
                             [])


if __name__ == "__main__":
    unittest.main()
