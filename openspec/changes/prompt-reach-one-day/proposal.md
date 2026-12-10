# Ask about a low or a missed meal for one day, not seven (#693)

## Why

The Carb-log prompt queue asks "Did you treat this low?" and "Did you eat
here?" for seven days after the event. A week on, the person cannot recall
whether they ate, and the queue's own reason for expiring a prompt says a
guessed label is worse than none. Connor asked (#693) for the queue to ask for
one day and then drop the prompt.

## What changes

- **A prompt is open for 24 hours after its anchor.** The anchor is the low's
  nadir or the missed meal's rise onset, as today. The 24 hours run on the
  same clock the queue already uses: the newest CGM or basal event in the
  store, not the wall clock (ADR 693). A prompt anchored exactly 24 hours
  before that instant is still open; one a minute older is gone.
- **The queue still derives its prompts from the same seven days.** The
  derivation read, the shared evaluation walk that decides rebound ownership,
  the missed-meal classifier's bolus and context look, and the low-prompt
  answers that walk reads stay over the last seven days. Only the step that
  decides which candidates are still asked moves to one day. A prompt inside
  the last day is therefore the same prompt, with the same anchor, as today
  (ADR 693).
- **Stored answers and carb entries stay as they are.** Nothing is deleted or
  rewritten. An answer to a prompt now older than a day stays in the store,
  is still read by every analysis, and stays reviseable from Day's carb log as
  today. The answer endpoint keeps accepting an answer for any anchor, so an
  answer made or retried just as its prompt leaves the queue is still saved.
- **The glossary and the comments follow.** `CONTEXT.md`'s **Carb-log prompt**
  says one day; the module and route comments that say seven days or "the
  last week" say one day.
- **The library's fixtures keep their Prompts, and nothing else in them
  moves.** Every wearer store the component library builds holds its prompted
  lows and rises more than a day before its last reading, so at one day it
  would serve none, and every recipe answer that picks its low off the queue
  would answer nothing. The recipe answers keep answering the anchors they
  answer today, read from the queue at its old seven-day reach, so no store's
  stored answers change. The Day screen's Prompts are read from two dedicated
  stores whose last day holds the same counts they step through today: one
  cut part-way through the wearer's day after its two prompted lows, and the
  rises store with a lunch and a dinner unbolused on its last day. The shared
  wearer's history is untouched.
- **The app's contract tests keep one store with Prompts.** Every store the app
  job serves holds its prompts more than a day before its last reading. One
  new emitted-only QA case serves a low and an unanswered rise inside its last
  day, a rise whose onset is ten minutes over a day before it (its peak
  inside the day), and a low about three hours earlier, so the live adapter's
  Day Prompts check still runs on the real engine and pins the boundary.

## Not in this change

- The answered grace (three hours on the wall clock), the display cap, the
  anchor tolerance, the carb coverage window and the detectors.
- Anything the analysis reads. No analyzer, Finding, habit, staging predicate,
  cap or support floor changes, and no stored row changes.
- A wall-clock or calendar-day reach. ADR 693 records why the data clock stays.
- The Day screen's layout, its stories' structure, and any lock. The screen
  draws the Prompts it is served, as today.
- A window check on the answer endpoint.

## Risk contract

- **Must prevent:**
  - irreversible loss of authoritative data: no stored answer, carb entry or
    `false-low` flag is deleted, rewritten or hidden from an analysis;
  - silent incorrect success: a prompt inside the last day that the queue
    drops or re-anchors, or a prompt it raises there that today's queue would
    not. Examples: a rise inside the day asked about because the bolus or the
    owning low just before the cutoff was not read, or a low run crossing the
    cutoff anchored at a different nadir than today;
  - a change to what any analysis reads from the store's existing rows.
- **Must recover:** nothing automatic. A prompt that expired is not asked
  again; the person can still log carbs for it from Day.
- **Accepted failure:**
  - Fewer events get labelled. A low or a rise not answered within a day is
    never asked about again. Fewer `false-low` flags reach the analysis over
    time, so more sensor lows stay in the tuning data; fewer `no` answers
    refute a low's rebound ownership; fewer low-prompt carb entries exclude
    treated lows from basal clean minutes and carb ratio meals; the Overview's
    answer tallies grow more slowly. This is the ticket's trade: no label over
    a guessed one. It moves no estimate for the data already stored.
  - A store whose sync stalls keeps asking about its last day's events until
    new data lands, because the day runs on the data clock (ADR 693).
  - An answer retried after its prompt expired is saved but never shown on the
    Prompts again.
- **Unsupported:** a store with no CGM or basal event serves no prompt, as
  today.
- **Evidence owed:**
  - a test through `pending_prompts` that a prompt anchored exactly 24 hours
    before `now` is served and one 24 hours and one minute before is not;
  - a test through `build_pending_prompts` that fails first against a read
    narrowed to one day: a High inside the day owned by an over-treated low
    just before the cutoff raises no prompt, and a rise inside the day whose
    bolus sits just before the cutoff raises no prompt;
  - every existing queue test that placed prompts up to a week back moved
    inside the day, asserting the same behaviour;
  - the library's `_require_prompts` families and the rescue-log store's
    low-events guard unchanged;
  - the new QA case's literal expectations and the contract test's Day
    Prompts check against it, asserting its low's and its rise's anchors and
    readings, with the showcase and `pattern-correction-fold` asserting no
    Prompts and the other cases carrying no Prompts expectation, as today;
  - a test that a store whose newest reading lags the wall clock by five days
    still asks about a low twelve hours before that reading;
  - a test that an expired answered low's answer and carb entry are still read
    by the Scenario's low-prompt answers and the Overview's low events read;
  - every drift check green, with the UI fixtures' diff confined to the three
    Rises stores (task 3.4) and every other block byte-identical.
