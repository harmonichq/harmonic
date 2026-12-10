"""Per-day glycemic-severity feed for the Day surface's navigator (#248, ADR 0030).

The Day navigator is a month calendar of per-day glucose sparklines, tinted by
**glycemic severity** (lows / highs / TIR), not lever color. Each rendered cell
needs the day's own miniature glucose curve plus the low/high/TIR stats that drive
the severity tint — a heavier feed than a flat severity cell, so it gets its own
per-month GET rather than riding the per-day ``/api/model-view``.

This module serves the raw per-day facts (``lows``, ``highs``, ``tir``) and the
downsampled curve; the frontend decides how they are drawn.

A day's ``lows`` is the number of **Lows** whose nadir falls on it (#692, ADR 692):
the Overview's low events card's Lows, read through the one path from readings to
Lows, :func:`~.low_events.low_nadirs`, so the day marks summed over any whole-day
window equal the card's count. A Low over midnight counts once, on its nadir's day,
and a flagged false low counts on none. Highs and time in range keep their own rule.

Stdlib-only, like the rest of core — reads CGM straight off the store and buckets by
pump-local calendar day (CGM is stored naive-local, so ``reading.t.date()`` is the
right wall-clock day; see CLAUDE.md on the CGM time model).
"""

from __future__ import annotations

from collections import Counter
from datetime import date as date_cls
from datetime import datetime, timedelta
from typing import Dict, List, Optional

from .low_events import low_nadirs
from .store import Store

# The full clinical y-domain the frontend sparklines map against; we don't clamp
# here (the curve carries true mg/dL) but keep the range documented for parity.
_LOW = 70.0
_HIGH = 180.0

# Cap curve points per day so a month payload stays light: ~288 readings/day
# thinned to one every ``_CURVE_STRIDE`` (≈ every 30 min) ≈ 48 points/day.
_CURVE_STRIDE = 6

# Days of lead / trail around the calendar month so the collapsed Sun–Sat week
# ribbon (which can reach into the adjacent month) and the grid's leading/trailing
# blanks are always backed by real data.
_PAD_DAYS = 7


def _month_bounds(month: str) -> tuple[date_cls, date_cls]:
    """First and last calendar day of a ``YYYY-MM`` month string."""
    year, mon = (int(x) for x in month.split("-", 1))
    first = date_cls(year, mon, 1)
    nxt = date_cls(year + 1, 1, 1) if mon == 12 else date_cls(year, mon + 1, 1)
    return first, nxt - timedelta(days=1)


def _day_stats(bgs: List[float]) -> dict:
    """TIR + distinct high excursion count for one day's readings.

    Highs are counted as *runs* (distinct excursions), not per-5-min ticks, so a
    single 40-min high is one high.
    """
    in_range = sum(1 for b in bgs if _LOW <= b <= _HIGH)
    above = False
    highs = 0
    for b in bgs:
        if b > _HIGH:
            if not above:
                highs += 1
                above = True
        else:
            above = False
    return {
        "highs": highs,
        "tir": round(in_range / len(bgs) * 100) if bgs else 0,
    }


def _curve(readings) -> List[dict]:
    """Downsampled ``[{x, bg}]`` sparkline curve for one day.

    ``x`` is the fractional hour-of-day (0..1) so the frontend maps it straight
    into a slice, matching the mockup's ``realDayCurve``. Thinned by
    ``_CURVE_STRIDE`` to keep the month payload light; the first and last readings
    are always kept so the trace spans the day it actually covers.
    """
    pts = [r for r in readings if r.bg is not None]
    if not pts:
        return []
    kept = pts[:: _CURVE_STRIDE]
    if pts[-1] is not kept[-1]:
        kept.append(pts[-1])
    out = []
    for r in kept:
        frac = (r.t.hour + r.t.minute / 60 + r.t.second / 3600) / 24
        out.append({"x": round(min(1.0, max(0.0, frac)), 4), "bg": r.bg})
    return out


def build_day_navigator(store: Store, month: str) -> dict:
    """The navigator feed for the calendar ``month`` (``YYYY-MM``), ± a week of pad.

    Returns ``{"month", "days": [{iso, has_data, lows, highs, tir, curve}]}`` for
    every calendar day in the padded span, ascending. Days with no CGM carry
    ``has_data=False`` and empty stats so the calendar shape stays intact (they
    render greyed / non-pickable). The frontend applies the severity encoding.
    """
    first, last = _month_bounds(month)
    win_start = datetime.combine(first - timedelta(days=_PAD_DAYS), datetime.min.time())
    win_end = datetime.combine(last + timedelta(days=_PAD_DAYS + 1), datetime.min.time())

    by_day: Dict[date_cls, list] = {}
    for r in store.cgm_readings(win_start, win_end):
        by_day.setdefault(r.t.date(), []).append(r)
    lows = Counter(t.date() for t in low_nadirs(store, win_start, win_end))

    days: List[dict] = []
    d = first - timedelta(days=_PAD_DAYS)
    end_day = last + timedelta(days=_PAD_DAYS)
    while d <= end_day:
        readings = by_day.get(d, [])
        bgs = [r.bg for r in readings if r.bg is not None]
        row = {"iso": d.isoformat(), "has_data": bool(bgs)}
        if bgs:
            row["lows"] = lows[d]
            row.update(_day_stats(bgs))
            row["curve"] = _curve(readings)
        else:
            row.update({"lows": 0, "highs": 0, "tir": 0, "curve": []})
        days.append(row)
        d += timedelta(days=1)

    return {"month": month, "days": days}
