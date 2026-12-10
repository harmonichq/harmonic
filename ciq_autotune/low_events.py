"""How many Lows there were, and what the record says about them (#692, ADR 692).

The Overview's low events card reads this over the window the Overview shows: the
last 14, 30 or 90 pump-local calendar days ending after the newest CGM day, the
glucose profile's, Meal size's and the insulin read's window rule, so the card and
the ones beside it read one population.

**A Low** is the glossary's (ADR 553): a scenario LOW anchor, a run of readings at
or under 70 ended by a reading above 70 or by more than 30 minutes with no reading,
counted once at its nadir. Every ``false-low`` excursion's readings are dropped
first, as every analysis drops them. :func:`low_nadirs` is the one path from
readings to Lows, and this read takes every Low count from it. The Days tab's low
marks will count the same Lows by day once the change
``days-count-lows-as-the-card`` makes them its second caller.

**Per window** it serves the count of Lows whose nadir falls in it, and the count in
the same-length window just before it, null when that window holds no reading; the
low-prompt answers anchored in it and recorded by its end, as counts of confirmed
rescue, explicit no and not sure (:func:`~.rescue_evidence.observe`'s); the Lows a
manual Carb log entry covers with no answer, by the prompt queue's own rule
(:func:`~.pending_prompts.carb_logged`), so a Low counts once, its answer first;
the window's observed days of the Carb log; and its Pre-empted lows
(:func:`~.analyzers.scenario.preempted.compute_preempted_lows`'s). The previous
window carries only its Low count: the rest depend on what the log recorded, and
the log began part-way through the history.

**Counts only.** Nothing is a rate, a share or a remainder: a Low with no record is
unknown, never untreated, and the observed days say how much of the window the log
was watching. Nothing here judges a setting or a habit: it is a report, never a
Queue item.
"""

from __future__ import annotations

from datetime import datetime, time, timedelta
from typing import List, Optional, Sequence

from .analyzers.scenario.anchors import AnchorKind, collect_anchors
from .analyzers.scenario.preempted import compute_preempted_lows
from .analyzers.scenario_config import ScenarioConfig
from .events import CgmReading, format_t
from .explore_time_of_day import DATA_DAYS
from .false_low import drop_readings, false_low_spans
from .insulin import ACCOUNTING_DIA_MIN
from .pending_prompts import DETECTOR_LOW, carb_logged
from .rescue_evidence import (
    eligible_carb_entries,
    eligible_prompt_responses,
    first_observation,
    observe,
)

#: How far past each bound a bounded read reaches, before it grows over a run.
_MARGIN = timedelta(days=1)
_LOW_LINE = ScenarioConfig().gate_low_mgdl
_DIA = timedelta(minutes=ACCOUNTING_DIA_MIN)
_FIELDS = ("window", "lows", "previous", "answers", "carb_logged_lows",
           "preempted_lows", "observed_days")


def low_nadirs(store, start: Optional[datetime] = None,
               end: Optional[datetime] = None) -> List[datetime]:
    """The nadir of every Low whose nadir falls in ``[start, end)``, false lows
    removed, each exactly as a read of the whole history anchors it, sorted.

    Either bound may be None, leaving that side open. A bounded read reads a day
    past each bound and grows a day at a time while its edge reading is at or under
    70, so a run crossing the read's edge is read whole."""
    if start is None and end is None:
        return _nadirs(_without_false_lows(store.cgm_readings(), store.prompt_responses()))
    lo = start - _MARGIN if start is not None else None
    hi = end + _MARGIN if end is not None else None
    cgm = store.cgm_readings(_text(lo), _text(hi))
    # The feed is external input: a sensor can read at or under 70 for more than a
    # day without a gap, so the read grows until its edges are outside every run. A
    # day with no reading is a gap far wider than a run's 30 minutes: the run ends.
    while lo is not None and _in_a_run(cgm):
        earlier = store.cgm_readings(_text(lo - _MARGIN), _text(lo))
        lo -= _MARGIN
        if not earlier:
            break
        cgm = earlier + cgm
    while hi is not None and _in_a_run(reversed(cgm)):
        later = store.cgm_readings(_text(hi), _text(hi + _MARGIN))
        hi += _MARGIN
        if not later:
            break
        cgm = cgm + later
    return [t for t in _nadirs(_without_false_lows(cgm, store.prompt_responses()))
            if (start is None or t >= start) and (end is None or t < end)]


def build_low_event_windows(store, *, windows: tuple = DATA_DAYS) -> dict:
    """Each window's low events, keyed by its days as text.

    Every window ends at the same instant, so each input is read whole once: every
    Low from one unbounded :func:`low_nadirs`, the answers and entries, and the
    false-low-dropped readings the Pre-empted lows are judged against; each window
    keeps what falls in it."""
    history = store.cgm_readings()
    if not history:
        return {str(days): dict.fromkeys(_FIELDS) for days in windows}
    nadirs = low_nadirs(store)
    responses = store.prompt_responses()
    cgm = _without_false_lows(history, responses)
    reading_days = {r.t.date() for r in history if r.bg is not None}
    latest = max(r.t for r in history)
    end = datetime.combine(latest.date() + timedelta(days=1), time.min)

    entries = store.carb_entries()
    low_answers = [r for r in responses if r.get("detector") == DETECTOR_LOW]
    observed_from = first_observation(entries, responses)
    eligible_entries = eligible_carb_entries(entries, end)
    eligible_answers = eligible_prompt_responses(low_answers, end)
    boluses = store.bolus_events(_text(end - timedelta(days=max(windows)) - _DIA), _text(end))

    result = {}
    for days in windows:
        opens = end - timedelta(days=days)
        before = opens - timedelta(days=days)
        inside = [t for t in nadirs if opens <= t < end]
        previous_days = sum(1 for day in reading_days if before.date() <= day < opens.date())
        observation = observe(entries, low_answers, start=opens, end=end,
                              observed_from=observed_from)
        result[str(days)] = {
            "window": {"start": format_t(opens), "end": format_t(end), "data_days": days},
            "lows": len(inside),
            "previous": {
                "start": format_t(before), "end": format_t(opens), "data_days": days,
                "reading_days": previous_days,
                "lows": (sum(1 for t in nadirs if before <= t < opens)
                         if previous_days else None),
            },
            "answers": {"confirmed_rescue": observation.confirmed,
                        "explicit_no": observation.explicit_no,
                        "not_sure": observation.not_sure},
            "carb_logged_lows": len(carb_logged(inside, responses=eligible_answers,
                                                carb_entries=eligible_entries)),
            "preempted_lows": compute_preempted_lows(
                [e for e in eligible_entries if opens <= e.t < end],
                [b for b in boluses if b.t >= opens - _DIA], cgm).total,
            "observed_days": observation.observed_days,
        }
    return result


def _without_false_lows(cgm: Sequence[CgmReading], responses: Sequence[dict]):
    """``cgm`` less the readings of every ``false-low`` excursion."""
    return drop_readings(cgm, false_low_spans(cgm, responses))


def _nadirs(cgm: Sequence[CgmReading]) -> List[datetime]:
    """The nadir of every Low over ``cgm``, sorted."""
    return sorted(a.t for a in collect_anchors((), cgm) if a.kind is AnchorKind.LOW)


def _in_a_run(readings) -> bool:
    """Whether the first valued reading of ``readings`` is at or under the line.
    A reading with no value ends no run, so the edge is the first valued one."""
    return next((r.bg <= _LOW_LINE for r in readings if r.bg is not None), False)


def _text(t: Optional[datetime]) -> Optional[str]:
    return format_t(t) if t is not None else None
