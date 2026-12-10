# Put the low events card on the Overview (#692, piece 4)

## Why

Connor asked (#692) for a card on the Overview that counts the selected window's
Lows, compares the count with the window before it, and says what was eaten for
them, without reading an unlogged Low as an untreated one. Piece 1 serves the
figures (`/api/explore/low-events?days=N`, warmed by the roster), and piece 3
built the card in the component library and locked it: "lock it and build it"
(Connor, 2026-12-10). This change builds it on the Overview, as #634 built the
Insulin summary and the Bolus review after #633 locked them. It builds the
locked design and invents nothing: placement, rows, states and words are the
lock's (`docs/design/recommendations-redesign.md` §2.5 2026-12-10, §4.2
entries 29–31).

## What changes

- **The Overview draws the card** first in its insulin row, over the window the
  Overview shows, following its 14 / 30 / 90 d switch. Three across with the
  Insulin summary and the Bolus review, all one height, from a 1120 px
  viewport; from 768 to 1119 px across the row above the two insulin cards,
  which keep their halves; on the phone directly above the Insulin summary.
  Nothing above the row moves. A window not yet read shows the card's
  skeleton, a store with no reading its "No data", and the Overview's Stale
  and Unavailable treat it as they treat the other cards.
- **The app reads `/api/explore/low-events`** per window through its one
  client, beside Meal size and the insulin read, and names it in the keys the
  Overview reads again after a write, on Retry and while an earlier answer is
  being caught up (ADR 566).
- **Day writes stop leaving the Overview's answers current when they are not.**
  A Prompt answer, Log carbs and a carb grams edit on the Day tab forget the
  low events and every other Overview read whose builder reads what that write
  changed: a Prompt answer the profiles, Meal size, outcomes and the analysis
  (each drops false lows by the answers); a carb write the insulin read (its
  Average daily carbs) and the analysis. The Overview reads them again when
  next shown. A Prompt answer, a False low among them, also reads the Day
  tab's navigator and the months it read again at once, since their low marks
  drop false lows. Before this change none of them was read again, a defect
  older than the card that this change fixes with it. The Queue's and
  Changes' reads have the same staleness but are held: re-reading the
  guidance under a drawn card would let a Done record a suggestion other than
  the one drawn (design.md, review A1).
- **The lock document follows the build:** §1.1's and §1.3's Overview rows name
  the card and its states; §1.5 gains the four rows the 2026-12-10 entry words
  (Low, Carbs eaten, No carbs, Pre-empted low); §4.2 entries 29–31 read as
  built and entry 31 and the §4 count sentence as locked; one dated §2.5 line
  restates the Overview's must-survive list with the 2026-12-10 entry's
  additions and its two amended items applied, superseding the #634 list. No
  earlier amendment and no locked header line is edited. The generator's
  Overview labels drop the words §1.5 now holds, and the Glossary page lists
  the four rows.
- **The placement mocks go:** `LowEventsCard`'s `PlacementMock*` stories drew
  the card on today's Overview until this piece; their row, no-wrap and
  no-document-scroll checks move into the Overview's own stories.
- **The roster's description follows the app:** the warm roster has held the
  read since piece 1; its docstring, its comment, and AGENTS.md's roster and
  fixed-result paragraphs now name it. No roster change.
- **Tests:** the adapter's unit tests for the read, the Overview stories' plays
  at every frame the lock names, and the live contract test's literals on the
  showcase and the two case stores whose card states the showcase lacks.

## Not in this change

- Any change to the card (piece 3, locked), to the read (piece 1), or to the
  Days tab's day marks (`days-count-lows-as-the-card`).
- The Overview's restructure (#694).
- A QA case whose Carb log watched its window (see the design's "What the
  contract test cannot reach").

## Risk contract

- **Must prevent:**
  - a number on the shipped card that does not trace to its served field
    (precheck rule (e), and the contract test's literals read once from the
    served answer);
  - a stale answer drawn as current: the read is in the Overview's keys, its
    `input_data_age` marks the screen behind, and the catch-up reads it again;
    and a Day write that changes the answers or the Carb log (a Prompt answer,
    a False low among them, Log carbs, a carb grams edit) forgets every
    Overview read it can change (the low events, and, as the design's table
    gives them, the profiles, Meal size, outcomes, the insulin read and the
    analysis), so the Overview reads them again when next shown and never
    draws an answer from before the write as current; and a Prompt answer
    reads Day's navigator and the months it read again, so a False low's day
    mark is not drawn from before it;
  - a Queue Setting write recording a suggestion other than the one its card
    draws: a Day write leaves the Queue's guidance as read, so a Done under a
    card from before the write is refused as stale;
  - a card drawn for one window with another window's answer;
  - a zero drawn where the Carb log never watched: with `observed_days` 0, Carbs
    eaten, No carbs, Not sure and Pre-empted lows print "–", never 0, in the
    app as in the stories;
  - a change drawn against a null or partly recorded previous window, or a
    previous count of 0 printed for a null one;
  - the insulin cards' content wrapping, or the document scrolling, at any
    width from 768 px up (the pane scrolls, the document never);
  - any advice, rate or percentage on the card, and any control;
  - a row above the insulin row changing height or order (the basal estimate's
    and Meal size's rows keep their one height and place);
  - the Glossary page listing a term no screen prints, or a printed term
    missing from §1.5;
  - a committed fixture or value from real data; a normal serve or a fetch in
    automated work.
- **Must recover:** a failed low events read leaves the card's skeleton or its
  last answer, and the Overview's existing Unavailable and Retry, as Meal
  size's and the insulin cards' do; no new recovery path.
- **Accepted failure:**
  - No store the app gate serves has an observed Carb log day, an answer, a
    carb-logged Low or a Pre-empted low, so the contract test asserts those
    four rows only as "–". Their printed numbers are proven by the card's
    stories on the generator's stores, read through the same endpoint.
  - The three-across switch follows the Overview body's width (968 px), which a
    1120 px viewport gives when the pane draws no scrollbar gutter. With a
    classic always-on scrollbar it switches about 15 px later; below the switch
    the card spans the row, so nothing wraps either way (ADR 692, the row;
    accepted by the coordinating session, 2026-12-10).
- **Unsupported:** a per-card window switch; a per-low list; anything to act on.
- **Evidence owed:** before and after renders of the Overview at 1440×900,
  1280×720, 1024, 768 and 390×844 from the permitted offline QA serve and the
  stories, and Settings · Glossary at both frames; each must-survive line mapped
  to the render or play that shows it; the adapter's unit tests; the Overview
  and App stories' plays; the contract test on the showcase, `c3-trial` and
  `pattern-correction-fold`; the browser smoke; the full pull-request gate
  once on the pushed commit.
