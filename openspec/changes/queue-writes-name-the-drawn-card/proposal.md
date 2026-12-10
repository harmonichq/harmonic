# Queue writes name the card they were made on (#702)

## Why

A Done on a Queue Setting card records a Setting move: the person says they
programmed the card's suggestion into the pump (ADR 518). Today the engine
records its own current suggestion for the subject, and the app tells it only
which subject and which read to check against. The read is one the app makes
when the write is sent, not the one the card on screen was drawn from. While
the Queue catches up after a sync (ADR 566, ADR 579), or after Retry, the app
forgets the guidance and reads it again while the earlier card stays drawn. A
Done pressed in that window is sent on the new read, the engine accepts it,
and it records the new suggestion while the card shows the old one. A Snooze
pressed in that window sets aside a suggestion the person never saw, and a
Focus records the new candidate as its decision context.

The defect is reproduced (design.md, "Facts"): with the Queue drawing a basal
card at 1.10 U/h, a sync that moves the suggestion to 1.20 U/h, and the Queue's
composed read not yet landed, a Done pressed on the 1.10 card is sent with the
new read's tokens on both the catch-up and the Retry path, and the engine's
checks pass.

The same defect kept #701 from letting a Prompt answer or a Carb log write on
the Day tab refresh the Queue and Changes. That refresh is held until this
lands.

## What changes

- **The engine names each suggestion it serves.** Every guidance candidate
  carries a state token: a digest of the suggestion's state, the same state a
  Snooze already records as its baseline (`baseline_for`). A Done, a Snooze and
  a Focus send the token of the card they were pressed on. The engine refuses
  the write as `stale_source` when the subject's current suggestion carries
  another token. It keeps checking the read's generation and input revision as
  it does today. The comparison is the engine's, against what it would record,
  so the guarantee lives in the backend predicate (ADR 702).
- **The app sends the card's token.** The Queue screen passes the token of the
  card it drew with each Done, Snooze and Focus. The live adapter holds it with
  the write and sends it, so a write made behind another one still names the
  card it was made on. A refused write's Retry sends the token of the card
  drawn when Retry is pressed. Undo names the Plan the drawn card was waiting
  on.
- **The Queue lands its guidance with the rest of its read.** Today the
  guidance is written into the Queue's answers as soon as it lands, before the
  findings, analysis and case files it is composed with. A redraw in between
  draws a card from two reads. The guidance now lands only with the composed
  read.
- **The Setting card prints the suggestion a Done records.** Today it prints
  the suggested value from the 30 d analysis read (`/api/analyze`, unpooled).
  A Done records the guidance candidate's action, which comes from the pooled
  analysis. Those are two reads and two analyses. The card prints the
  candidate's own recommended value for the block it shows, so the number on
  screen is the number the token covers. The estimate, the range and the dots
  stay the analysis slot's. This changes no word and no layout. It changes the
  served field one locked number is traced to (open question 1 in design.md).
- **Day writes refresh the Queue and Changes.** With the guarantee in the
  engine, a Prompt answer and a Carb log write also forget the Queue's reads and
  Changes' reads, so each is read again when next shown. The tests #701 holds
  are inverted accordingly.
- **Specs:** the burst requirement now says each write names its card's state
  token as well as a fresh read; new requirements cover the engine's refusal,
  the card's printed suggestion and the Day-write refresh.

## Risk contract

- **Must prevent:**
  - any Queue or Changes write recorded against a suggestion other than the
    one drawn: a Done whose Plan items differ from the drawn card's suggestion,
    a Snooze whose baseline is a suggestion the card did not draw, or a Focus
    whose decision context is a candidate the card did not draw. This applies
    on the catch-up, Retry and Day-write paths, in a burst, and across a page
    refresh from remembered answers;
  - a refused write leaving the tab blank or stuck. A refusal puts the item
    back, holds "Not saved" with Retry, and the Queue reads again and draws
    the current card;
  - a regression of the write-then-redraw flow for sequential writes. Two
    Dones, a Snooze then a Done, or a Done then its Undo, made before the first
    is answered, each save when nothing but the person's own writes came
    between;
  - the frontend deciding whether a suggestion is current. The app passes the
    engine's token back verbatim; it never compares tokens, values or
    generations.
- **Must recover:** a write refused as superseded is held as refused. The Queue
  reads again and draws the current card. A Retry pressed on it sends the
  token of that current card.
- **Accepted failure:**
  - a sync that leaves a suggestion unchanged does not refuse a Done on it.
    That is correct: the drawn suggestion is the one recorded;
  - a write pressed while the engine serves a labelled predecessor is refused
    as stale, as today (ADR 579), even when the suggestion did not change;
  - End on Changes after a Day write is refused as stale until Changes reads
    again, as it is today. It now reads again when next shown;
  - Restore sends no token. It records nothing about the suggestion, only that
    the subject is no longer set aside.
- **Unsupported:** a pin without a request identity, which no app path sends,
  is not checked against a token. It carries no generation today either.
- **Evidence owed:**
  - the red tests in tasks 1.x, failing first for the stated reason on the
    catch-up, Retry, burst and Day-write paths, then green;
  - backend tests through the HTTP interface: a Done, Snooze and Focus with a
    superseded token refused and nothing recorded; with the current token
    recorded with exactly the drawn items; two Dones in a burst both recorded;
  - the contract test's Queue literals on the showcase and `c3-ic-trial`,
    unchanged in value or updated with a written reason;
  - `gen_ui_fixtures.py --check` and the QA drift checks green after
    regeneration;
  - the full pull-request gate once, on the pushed commit.

## Review depth

Full. A Done records a dose-setting move, and this change alters what the
engine admits as one.
