# Changes opens fast on a real install (#707)

## Why

Opening Changes on a real install shows its loading state for a minute or more.
The tab draws nothing until the active change's detail lands, and on the
operator's server that read missed the cache at 65 s, 73 s and 220 s. Three
things combine:

- The detail is not on the warm roster. Only the Trial roster beside it is.
- It reads follow-up state, so every write drops it, each hourly sync included.
- It waits for a current answer rather than its labelled predecessor. That is
  settled (ADR 566, ADR 579, #665) and is not revisited here.

The compute itself is slow on a real-sized store. Profiled on a read-only
snapshot, a basal Trial's readiness spent most of the build in the clean-window
filter. It walked every minute of the whole history, then kept only the minutes
inside the comparison window. Each minute also scanned every exclusion span
linearly. Synthetic stores are far smaller and do not show it.

## What changes

- A basal Trial's readiness walks only its comparison window's minutes. Each
  minute still reads the whole inputs, so its verdict is the one the whole walk
  gives.
- The clean-window filter looks its exclusion spans up by bisection: the
  excluded pump events and the Carb log's back buffers and NULL-gram windows. It
  bars exactly the same minutes.
- The warm pass computes the active change's detail right after the Trial
  roster, exactly as the Changes tab reads it on opening. A sync or any other
  write recomputes it in the background before the tab asks.

## Risk contract

- **Must prevent:**
  - Any change to a comparison, a readiness verdict or a clean-minute set.
  - Any change to basal or carb ratio analyzer output, and to anything else the
    clean-window filter feeds: the profile suggestion, the backtest, the report.
  - Serving a detail computed before a write as current. The detail stays keyed
    by the input revision, and its read still waits for a current answer.
- **Must recover:** a warm pass a write crosses leaves the detail owed, and the
  next pass or read computes it, as for every other shape (ADR 579).
- **Accepted failure:** a detail for a change other than the active one stays
  lazy and pays its compute on first read. The warm pass gains one shape, and
  takes its compute time from the background worker after every write.
- **Unsupported:** nothing new.
- **Evidence owed:**
  - literal fingerprints recorded from the code before this change: every clean
    minute and every night's failure, and every Trial and Focus detail at each
    assessment, over the Trial QA cases, the showcase and a dense store with
    manufactured Carb log entries and excluded pump events;
  - span boundary tests: a minute exactly at a span's start and end, overlapping
    and nested spans, no span, unsorted input;
  - a warm pass test: after the pass, a recorded-data write and a follow-up write,
    the tab's detail read computes nothing;
  - a before-and-after timing on the largest synthetic store and on a read-only
    snapshot of the operator's store, timings only;
  - the full pull-request gate once, on the final commit.

## Review depth

Full. The clean-window filter decides which minutes every basal estimate reads,
so a wrong lookup would misadvise a basal move.
