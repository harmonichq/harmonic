# Queue writes name the card they were made on (#702)

## Why

A Done on a Queue Setting card records a Setting move: the person says they
programmed the card's suggestion into the pump (ADR 518). Today the engine
records its own current suggestion for the subject. The app tells it only which
subject, plus the tokens of a read the app makes when the write is sent. That
is not the read the card on screen was drawn from.

While the Queue catches up after a sync (ADR 566, ADR 579), or after Retry, the
app forgets the guidance and reads it again while the earlier card stays drawn.
A press in that window goes through on the new read:

- a Done records the new suggestion while the card shows the old one;
- a Snooze sets aside a suggestion the person never saw;
- a Focus records the new candidate as its decision context.

The Done case is reproduced (design.md, "The red test"). Separately, the card
prints its suggestion from a different analysis than the one a Done records
from (design.md, Fact 2).

The same defect kept #701 from letting a Prompt answer or a Carb log write on
the Day tab refresh the Queue and Changes.

## What changes

The work ships in three pieces. Each is its own pull request, and each is safe
on its own (tasks.md).

**Piece 1: the engine compares the drawn suggestion (ADR 702 rules 1-4, 6).**

- Every guidance candidate carries a state token, a digest of everything a
  write on it records: its Snooze baseline, its action as served (the rows a
  Focus on a Pattern records), and, for a Setting, the Plan items a Done records.
- A Done, a Snooze and every Focus send the token of the card they were pressed
  on. The engine refuses one without it (422).
- The engine refuses one whose token is not the token of the candidate it would
  record, with a refusal of its own, `superseded_suggestion` (412), and records
  nothing.
- The app sends the card's token verbatim, held with the write. A Retry re-sends
  each held write with its own token. A superseded Done therefore never records
  a suggestion other than the one pressed. The engine refuses its Retry again,
  and the refusal is dropped (ADR 666).
- The Queue's guidance lands only with the rest of its read, so no card is drawn
  from two reads.

**Piece 2: one card, one analysis (ADR 702 rule 5).**

- The Queue reads the pooled 30 d analysis the guidance is built from, under its
  own read key.
- The Setting card's estimate, range, count and dots come from that pooled
  analysis.
- Its suggestion comes from the candidate's action, which is the value a Done
  records at the card's block start.
- The Overview's 30 d basal estimate keeps its unpooled read.
- The lock's §4.2 Setting card and evidence chart entries are amended, with a
  dated §2.5 line recording this as a correctness fix.

**Piece 3: Day writes refresh the Queue and Changes.**

- A Prompt answer and a Carb log write also forget the Queue's and Changes'
  reads, so each is read again when next shown.
- The test #701 holds is inverted.

## Risk contract

- **Must prevent:**
  - A Done records exactly the action rows of the candidate whose token the card
    drew. The printed value equals the recorded item at the card's block start.
  - A Snooze records exactly the baseline of the candidate whose token the card
    drew.
  - A Focus records as its decision context the candidate whose token the card
    drew. That context's served occurrences and support are the engine's at the
    time of the pin, as today.
  - A Done's decision context also records the candidate's `source_window`,
    `support`, `occurrence_ids`, `title` and `unknowns`. The token deliberately
    does not bind them, since they move on every sync: the same carve-out as the
    Focus.
  - The above hold on the catch-up, Retry and Day-write paths, in a burst, and
    across a page refresh from remembered answers.
  - A Retry re-points no held write at another suggestion.
  - A refused write never leaves the tab blank or stuck. The item is put back,
    the Queue reads again and draws the current card, and the bar reads "Not
    saved" with Retry, the existing locked refused state.
  - Sequential writes do not regress. Two Dones, a Snooze then a Done, or a
    Done then its Undo, made before the first is answered, each save when
    nothing but the person's own writes came between.
  - The frontend never decides whether a suggestion is current. It passes the
    engine's token back verbatim.
- **Must recover:**
  - A superseded write is held as refused outright. Its Retry is refused again
    and dropped, and nothing is recorded.
  - A stale-read refusal (`stale_source`, 409) is held and retried on a fresh
    read, as today.
- **Accepted failure:**
  - A sync that changes nothing a write records does not refuse it. That is
    correct: what is recorded is what was drawn.
  - A write pressed while the engine serves a labelled predecessor is refused
    as stale, as today (ADR 579).
  - End on Changes after a Day write is refused as stale until Changes reads
    again, as today. With piece 3 it reads again when next shown.
  - Restore sends no token. It records nothing about the suggestion.
  - The shared "Not saved" bar keeps offering Retry while a superseded refusal
    is held. Its Retry records nothing and clears it (open question 2).
  - A tab loaded before the deploy sends no token. Its Done, Snooze and Focus
    are refused (422) and held as refused outright until a later write, and
    nothing is recorded. A reload fixes it.
- **Known, pre-existing, unchanged (ADR 518):**
  - One Done per Setting card records every action row of the subject's
    candidate: for basal, every staged slot of every staged block.
  - The basal card draws only the earliest staged block, and only that block's
    first slot's numbers. No Setting drill-down exists.
  - The other blocks appear only after the Done, in Changes' "Waiting for pump"
    row.
  - Design.md, "What the card shows of a Done's other slots", has the file and
    line references. This change keeps the token honest about all of them, but
    does not change what the card shows (open question 1).
- **Unsupported:** nothing new.
- **Evidence owed:**
  - the red tests in tasks.md, failing first for the stated reason, then green;
  - backend tests through the HTTP interface, built from analyzer output;
  - the contract test passing the real engine's tokens on the showcase,
    `c3-ic-trial` and the pin cases, and one refusal with a wrong token;
  - fixture and QA drift checks green after regeneration;
  - the full pull-request gate once per piece, on the pushed commit.

## Review depth

Full, for every piece. Piece 1 changes what the engine admits as a dose-setting
move. Piece 2 changes which served value the Setting card prints. Piece 3
removes the hold that kept the Queue from reading afresh under a drawn card.

## Open questions for the operator

1. A Done on the basal card records every staged slot of every staged block
   across the day, but the card shows only the earliest block and only that
   block's first slot's numbers. Do you want the card to show what a Done will
   record before it is pressed? This change records it honestly either way. It
   does not change what the card shows.
2. When a Done is refused because the suggestion changed, the card redraws with
   the new suggestion and the bar reads "Not saved" with Retry. Pressing Retry
   records nothing and the bar clears. A new Done on the redrawn card records
   the new suggestion. Is that acceptable, or do you want a refused state that
   offers no Retry? That would be a new state in the lock.
