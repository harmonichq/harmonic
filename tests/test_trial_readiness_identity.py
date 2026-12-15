"""The Changes detail reads only its window, and answers what it always did (#707).

A basal Trial's readiness walks the clean-window filter's minutes inside its
comparison window only, and the filter looks its exclusion spans up by bisection.
Neither may move a clean minute, a readiness verdict or a comparison. The
expected values below are literals recorded once from the code before #707: a
digest of every clean minute and every night's failure over each store's whole
inputs, and of every Trial and Focus detail the Changes tab can read, at each
assessment. A deliberate change to any of them re-records its literal.

The stores are the QA cases that carry a Trial or Focus, the committed showcase,
and one dense store: c3-trial with manufactured carb-log entries and excluded pump
events, overlapping and on span boundaries, because no Trial case carries either.
"""

import hashlib
import json
import shutil
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path

from ciq_autotune.events import CarbEntry
from ciq_autotune.model import CleanWindow, ModelConfig
from ciq_autotune.store import Store
from ciq_autotune.watched_change import review_trials
from scripts.qa_e2e_cases import QA_CASES, materialize_case

_ROOT = Path(__file__).resolve().parents[1]
_SHOWCASE = _ROOT / "mockups" / "qa-e2e.synthetic" / "harmonic.sqlite"
_DENSE = "dense-c3-trial"


def _dense(store) -> None:
    """c3-trial, with carb-log entries and excluded pump events on most nights.

    They land in and around the Trial's 03:00 block and through the day: exact,
    estimated and NULL-gram entries from every source, and pump events whose
    margins overlap one another and the block's edges."""
    materialize_case(store, next(case for case in QA_CASES if case.name == "c3-trial"))
    seq = 9000
    pump = []
    for d in range(32):
        day = datetime(2024, 5, 1) + timedelta(days=d)
        entries = [(12, 0, 45.0, "exact", "manual"), (19, 30, 30.0, "estimate", "rise-prompt")]
        if d % 3 == 0:
            entries.append((3, 5, 10.0, "exact", "low-prompt"))
        if d % 4 == 1:
            entries.append((2, 50, None, "unknown", "manual"))
        if d % 5 == 2:
            entries += [(4, 0, 8.0, "exact", "low-prompt"), (4, 10, 12.0, "estimate", "manual")]
        for hh, mm, grams, certainty, source in entries:
            t = day + timedelta(hours=hh, minutes=mm)
            store.upsert_carb_entry(CarbEntry(t=t, grams=grams, certainty=certainty,
                                              source=source, created_at=t))
        events = [(15, 0, "Site/Cartridge Change", None)] if d % 7 == 2 else []
        if d % 5 == 0:
            events += [(1, 0, "Exercise", 150), (2, 0, "User Suspended", 10)]
        if d % 6 == 4:
            events.append((3, 40, "Exercise", 0))
        if d % 4 == 3:
            # Ends exactly at the block's start once its margin is added.
            events.append((1, 0, "Empty Cartridge/Pump Shutdown", 60))
        for hh, mm, kind, duration in events:
            seq += 1
            pump.append({"seq_num": seq, "event_type": kind, "duration_mins": duration,
                         "time": (day + timedelta(hours=hh, minutes=mm)).strftime("%Y-%m-%d %H:%M:%S")})
    store.upsert_pump(pump)


def _digest(value) -> str:
    return hashlib.sha256(json.dumps(value, sort_keys=True, default=str).encode()).hexdigest()[:16]


def _materialized(test, name):
    """A read-only store for ``name``: a QA case, the showcase, or the dense store."""
    folder = tempfile.mkdtemp()
    test.addCleanup(shutil.rmtree, folder)
    path = str(Path(folder) / "store.sqlite")
    if name == "showcase":
        shutil.copy(_SHOWCASE, path)
    else:
        with Store.open(path) as store:
            if name == _DENSE:
                _dense(store)
            else:
                materialize_case(store, next(case for case in QA_CASES if case.name == name))
    store = Store.open_readonly(path)
    test.addCleanup(store.close)
    return store


def _filter(store) -> CleanWindow:
    return CleanWindow(store.basal_events(), store.cgm_readings(), store.bolus_events(),
                       store.pump_events(), ModelConfig(), carb_entries=store.carb_entries())


def _fingerprint(store):
    """The whole inputs' clean minutes, and each night's failure in every slot."""
    window = _filter(store)
    samples = window.samples()
    readings = store.cgm_readings()
    first, last = readings[0].t.date(), readings[-1].t.date()
    failures = [window.night_failure(first + timedelta(days=d), slot)
                for d in range((last - first).days + 1) for slot in range(48)]
    return (len(samples),
            _digest([(s.t, s.slot, s.rate, s.programmed_rate) for s in samples]),
            _digest(failures))


def _timeless(value, parent=None):
    """``value`` without its wall-clock stamps: the instant a reassessment is
    computed, and the instant an ending captured its context."""
    if isinstance(value, dict):
        return {k: _timeless(v, k) for k, v in value.items()
                if k != "computed_at" and (parent, k) != ("context", "captured_at")}
    if isinstance(value, list):
        return [_timeless(v) for v in value]
    return value


def _details(store):
    """Every Trial and Focus detail the Changes tab can read, at each assessment."""
    now = store.latest_data_instant() or datetime.now()
    roster = review_trials(store, now=now)
    details = {}
    for kind, rows in (("trial", roster["trials"]), ("focus", roster["focuses"])):
        for row in rows:
            for assessment in ("original", "retained", "current"):
                details[f"{kind}:{row['id']}:{assessment}"] = _digest(_timeless(review_trials(
                    store, now=now, selected=row["id"], kind=kind, assessment=assessment)))
    return details


# Recorded from the code before #707 (the store's clean-minute count, a digest of
# its clean minutes, a digest of every night's failure in every slot).
_FINGERPRINTS = {'c3-trial': (1800, '182c15fb348b94af', '805ccdc4a04fd1b4'),
 'c3-ic-trial': (0, '4f53cda18c2baa0c', 'd23edfffa54b1b8a'),
 'c3-history': (1800, '182c15fb348b94af', '805ccdc4a04fd1b4'),
 'c3-preempted': (1800, '182c15fb348b94af', '805ccdc4a04fd1b4'),
 'edit-chain': (900, '0554eb1a21f4fed6', '8f38cce1759dda8f'),
 'c3-focus': (0, '4f53cda18c2baa0c', '408c3c4583f2ee8c'),
 'basal-and-carb-ratio-lower': (900, '100a16d8377fce1a', '25d184eb6eb56776'),
 'basal-lower-after-edit': (900, '4855d289047ec68b', '8f38cce1759dda8f'),
 'delivery-basal-block': (48661, '92c5d59cd742d3ac', '878afdf5c94c73d8'),
 'showcase': (33055, '585faf70de490106', '075cf1991e8440de'),
 'dense-c3-trial': (805, 'ebee7fbbecb8e936', '90fffb899956ca64')}

# Recorded from the code before #707: each detail's payload digest.
_DETAILS = {'c3-trial': {'trial:basal_rate-03-00-20240515000000:original': '466cb36107766046',
              'trial:basal_rate-03-00-20240515000000:retained': '935d06ba1bc8e4f3',
              'trial:basal_rate-03-00-20240515000000:current': 'f8c3851969dc916a'},
 'c3-ic-trial': {'trial:carb_ratio-11-00-20240525000000-840:original': '6089d063f6e883b4',
                 'trial:carb_ratio-11-00-20240525000000-840:retained': '169ec82851f49576',
                 'trial:carb_ratio-11-00-20240525000000-840:current': '8ff633322281b58d'},
 'c3-history': {'trial:basal_rate-03-00-20240520000000:original': '6582903969a90fa2',
                'trial:basal_rate-03-00-20240520000000:retained': '9961de8073d136d3',
                'trial:basal_rate-03-00-20240520000000:current': 'f60b15111880b0b0',
                'trial:basal_rate-03-00-20240515000000:original': '6a4f3687fb39b955',
                'trial:basal_rate-03-00-20240515000000:retained': 'bf34194e56e7a971',
                'trial:basal_rate-03-00-20240515000000:current': '38da20924deddb14'},
 'c3-preempted': {'trial:basal_rate-03-00-20240515000000:original': '5cae6754b06af8d5',
                  'trial:basal_rate-03-00-20240515000000:retained': '3930726cba80ffdd',
                  'trial:basal_rate-03-00-20240515000000:current': 'b717616e646d6908',
                  'focus:3:original': '596c74163c9bb620',
                  'focus:3:retained': 'f4555f2251a12200',
                  'focus:3:current': '64e4e7b55ff43752',
                  'focus:2:original': '8cf33cca61f99834',
                  'focus:2:retained': '61607e78e7990612',
                  'focus:2:current': '3fc319912aebb146',
                  'focus:1:original': '307f79d3ee7db90c',
                  'focus:1:retained': '3239da9a57a31e10',
                  'focus:1:current': '11971eb6d3753fb1'},
 'edit-chain': {'trial:basal_rate-01-00-20240524000000:original': '54ed1543514928d5',
                'trial:basal_rate-01-00-20240524000000:retained': 'edac9bfc253866b0',
                'trial:basal_rate-01-00-20240524000000:current': '5ace8138f9e89e23',
                'trial:basal_rate-01-00-20240523000000:original': 'c69e7920332ef21c',
                'trial:basal_rate-01-00-20240523000000:retained': 'e70c15239e199102',
                'trial:basal_rate-01-00-20240523000000:current': 'b15008c3aa421a9e',
                'trial:basal_rate-01-00-20240522000000:original': '1476c3f4f6356179',
                'trial:basal_rate-01-00-20240522000000:retained': '3f32dd4481e8f182',
                'trial:basal_rate-01-00-20240522000000:current': '8458a6a706958c61',
                'trial:basal_rate-01-00-20240515000000:original': 'c961edea1abb6796',
                'trial:basal_rate-01-00-20240515000000:retained': 'f6487caf6df778f5',
                'trial:basal_rate-01-00-20240515000000:current': '28d421a8eece0707'},
 'c3-focus': {'focus:1:original': '7e111f22bf2fd765',
              'focus:1:retained': 'bb1da6bdaec911a2',
              'focus:1:current': 'b9684f4d7a586388'},
 'basal-lower-after-edit': {'trial:basal_rate-03-00-20240521000000:original': '9cdeb3c389a070a6',
                            'trial:basal_rate-03-00-20240521000000:retained': '35d03107e0b28d41',
                            'trial:basal_rate-03-00-20240521000000:current': 'dabbb6c46e6dc305'},
 'delivery-basal-block': {'trial:basal_rate-02-00-20240521020000:original': 'ca389a0152a5576d',
                          'trial:basal_rate-02-00-20240521020000:retained': 'a2a5f5e8591dfd53',
                          'trial:basal_rate-02-00-20240521020000:current': '681385d234221292'},
 'showcase': {'trial:carb_ratio-all-20240616080000:original': 'e6f437ae0561bb62',
              'trial:carb_ratio-all-20240616080000:retained': '70c2e3c7c18c8d5f',
              'trial:carb_ratio-all-20240616080000:current': '12830b4890849bb0'},
 'dense-c3-trial': {'trial:basal_rate-03-00-20240515000000:original': '1f98571f45a6ed14',
                    'trial:basal_rate-03-00-20240515000000:retained': '81d0be1face28f86',
                    'trial:basal_rate-03-00-20240515000000:current': '1707391b2f6ac064'}}


class ReadinessIdentityTest(unittest.TestCase):
    def test_every_clean_minute_and_night_failure_is_unchanged(self):
        for name, expected in _FINGERPRINTS.items():
            with self.subTest(store=name):
                self.assertEqual(_fingerprint(_materialized(self, name)), expected)

    def test_every_trial_and_focus_detail_is_unchanged(self):
        for name, expected in _DETAILS.items():
            with self.subTest(store=name):
                self.assertEqual(_details(_materialized(self, name)), expected)

    def test_a_window_walks_exactly_the_whole_walks_minutes_inside_it(self):
        for name in _FINGERPRINTS:
            with self.subTest(store=name):
                store = _materialized(self, name)
                window = _filter(store)
                whole = window.samples()
                readings = store.cgm_readings()
                first = readings[0].t.replace(hour=0, minute=0, second=0)
                last = readings[-1].t
                spans = [(first - timedelta(days=2), last + timedelta(days=2)),
                         (first + timedelta(days=3, seconds=29.5), first + timedelta(days=9, seconds=1)),
                         (last - timedelta(hours=1), last - timedelta(hours=1)),
                         (last + timedelta(days=1), last + timedelta(days=2))]
                spans += [(first + timedelta(days=d, hours=3), first + timedelta(days=d, hours=3, minutes=30))
                          for d in range(0, 40, 3)]
                for start, end in spans:
                    self.assertEqual(window.samples(start, end),
                                     [s for s in whole if start <= s.t < end], (start, end))


if __name__ == "__main__":
    unittest.main()
