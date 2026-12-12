# Lock the Overview's restructure (#694, piece 1)

## Why

Connor asked (#694) to rework the Overview's structure "so a wearer sees how
they are doing without scrolling on a laptop". Today only the summary fits the
first screen; the basal estimate, Meal size and the insulin row sit below it.

The Overview is a locked screen, and its current lock makes it one scrolling
page with the summary as its first screenful. Changing that reopens the lock
(ui-craft: a change of structure amends the lock first, in the operator's
words). The structure step drew three structures from the shipped cards, and
Connor chose A, two columns to the fold: "I don't care. Maybe A." (2026-12-10).
This change is the lock step: the structure drawn properly in the component
library, the lock entry, and renders for Connor to vote on and say "locked".
He locked it as drawn on 2026-12-12: "go for it". A later piece of #694 builds
it on the screen.

## What changes

- **The lock entry.** A dated §2.5 amendment in
  `docs/design/recommendations-redesign.md`, "2026-12-10 — the Overview
  restructured to read at a glance on a laptop (#694)": the approved
  structure with Connor's words, its rules, its bands, its states, what was
  measured, what it cannot fit, the two votes and their lock, the must-survive list
  restated with each amended item marked and its old wording kept, and what
  the build piece must do, and the header's locked line.
- **The lock mock in the component library.** `Screens/Overview Restructure`
  (`frontend/ui/screens/Overview/OverviewRestructure.stories.tsx` and
  `OverviewRestructure.css`): the shipped cards, unchanged, composed in
  structure A and framed as the app frames the Overview, at 1440 × 900,
  1280 × 720, 1120 × 720, 1024 × 768, 768 × 1024 and the phone, populated at
  14, 30 and 90 days, No data, a window not yet read, Loading and Stale; each
  vote's chosen option drawn (the others deleted at the lock). Plays assert the first screen at 1280 × 720, that
  nothing wraps, that the document is no taller than the frame, the order at
  each band, and the window switch moving every card together. Every printed
  number keeps its source (precheck rule (e)).
- **No shipped screen moves.** `OverviewScreen`, the app, the engine and the
  fixtures are unchanged.

## Not in this change

- The build: `OverviewScreen`, its stories, the live app, §1.1, §1.3 and
  §4.2's placement lines (a later piece of #694, after "locked").
- The Insulin summary's and the Bolus review's own form, which #694 also finds
  weak at a glance. Structure A moves them; it does not change them. That
  complaint stays open on #694 as a later piece, pending Connor's answer, and
  neither this lock nor its build closes #694.
- Any new number, word, control, advice or state.

## Risk contract

- **Must prevent:**
  - secret exposure: no credential, token or `.env` value in a story, render
    or commit;
  - real health data on a render or commit: synthetic fixtures only, no store
    under `tconnect-data/` opened, no live pull, no serve;
  - silent incorrect success: a play that passes while a part it asserts is
    cut, wrapped or out of order, or a render handed over that is not the
    story the play ran;
  - a printed number without its served source (precheck rule (e)), a word
    outside the allowlist (rule (b)), or a sentence (rule (a));
  - a card, word, number, control or state that today's Overview does not
    draw;
  - a must-survive item lost or changed without being marked amended, with
    its old wording kept;
  - the lock entry recording a decision Connor did not make, a vote as
    settled, or a quotation he did not give;
  - a change to the shipped Overview, the app, the engine or the fixtures.
- **Must recover:** nothing automatic. A wrong structure is a revision before
  "locked"; a wrong word is an amendment line, never a quiet edit.
- **Accepted failure:** a vote's recommendation Connor overturns, or a band he
  asks to see again: a revision round on this branch, at most three
  (ui-craft).
- **Unsupported:** the Overview's Stale state fitting 1280 × 720 (the header's
  Unavailable and Retry push the basal estimate's legend 11 px past it, and
  Stale is also drawn from answers older than the last sync until the
  catch-up read lands, #566); the time-in-ranges bar's band labels from 768 to
  784 px and the glucose profile's legend from 768 to 863 px, which today's
  Overview already wraps at the same widths.
- **Evidence owed:** the story plays at every band and state through the
  Storybook prechecks; the renders for Connor; the slack table; the ui-craft
  cold critique over the lock entry and the renders, dispatched by the
  coordinating session, its findings fixed; OpenSpec validation and the
  decision-record guard.
