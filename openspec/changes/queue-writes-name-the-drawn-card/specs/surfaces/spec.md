## MODIFIED Requirements

### Requirement: Queue writes made in a burst each save on a fresh guidance read

The app SHALL send Queue writes (Snooze, Restore, Done, Undo and Focus) to the
engine one at a time, in the order the person made them. Each write SHALL carry
the generation and input revision of a guidance and Focus-list read made after
the write before it was answered. The app SHALL NOT reuse a token a previous
write has spent. A Done, a Snooze and a Focus SHALL also carry the state token
of the card the person pressed, as the screen drew it, however long the write
waits behind another, and a Retry SHALL send each held write with its own
state token. The app SHALL pass a state token on verbatim and SHALL NOT compare
it with anything (ADR 702).

#### Scenario: Two snoozes fired without waiting both save

- **GIVEN** an engine that refuses a snooze whose generation an earlier write
  has advanced past
- **WHEN** the person snoozes two Queue items before the first is answered
- **THEN** the engine receives the two snoozes in order, each with a different
  generation, and both save

#### Scenario: A Done while the Queue catches up names the drawn card

- **GIVEN** the Queue draws a Setting card from a read the engine served while
  a sync landed
- **AND** the Queue is reading again, after a catch-up or a Retry, and its new
  read has not landed
- **WHEN** the person presses Done on the drawn card
- **THEN** the Done carries the drawn card's state token

#### Scenario: A Retry never records a suggestion that was not pressed

- **GIVEN** a Done refused because the card's suggestion was superseded
- **AND** the Queue drawn again with the new suggestion and "Not saved" with
  Retry
- **WHEN** the person presses Retry
- **THEN** the Done is sent again with the token of the card it was pressed on
- **AND** nothing is recorded, and the refusal is no longer held

### Requirement: The Overview shows the low events card for its window

The Overview SHALL show the low events card for the window it is switched to,
reading the served low events answer for that window, first in the row of the
Insulin summary and the Bolus review. On desktop from a 1120 px viewport the
three SHALL stand side by side at one height, the row as tall as its tallest
card's content; from 768 to 1119 px the card SHALL span the row above the two
insulin cards, at its own content's height, the two insulin cards one height
with each other. On the phone the card SHALL stand directly above the Insulin
summary. No title, label or value in the row SHALL wrap, and the document SHALL
not scroll, at any width from 768 px up. A window not yet read SHALL show the
card's skeleton, and a store with no reading its "No data". Where the served
observed days are 0, the card SHALL print "–" for Carbs eaten, No carbs, Not
sure and Pre-empted lows. An answer the engine serves from before its last
write SHALL mark the Overview stale, and the app SHALL read it again until it
is current, as it reads the Overview's other cards. After a Prompt answer or a
Carb log write on the Day tab, the app SHALL read again, when the Overview is
next shown, the low events and every other Overview answer whose served result
reads what that write changed: after a Prompt answer the glucose profiles, Meal
size, the outcomes and the analysis; after a Carb log write the insulin
answer and the analysis. After a Prompt answer the app SHALL also read the Day
tab's navigator and every month it read again, drawing each as it was until its
new answer lands. A Day write SHALL also make the app read the Queue's and
Changes' answers again when each is next shown, and a Queue write pressed on a
card drawn before it SHALL carry that card's state token (ADR 702).

#### Scenario: A Prompt answer is not drawn over

- **GIVEN** the Overview has drawn its answers
- **WHEN** the person answers a Low on the Day tab, and then shows the Overview
- **THEN** the app reads the low events, the glucose profiles, Meal size, the
  outcomes and the analysis again before drawing them as current, and not the
  insulin answer

#### Scenario: A Carb log write is not drawn over

- **GIVEN** the Overview has drawn its answers
- **WHEN** the person logs carbs, or edits a carb entry's grams, on the Day
  tab, and then shows the Overview
- **THEN** the app reads the low events, the insulin answer and the analysis
  again before drawing them as current, and not the glucose profiles, Meal size
  or the outcomes

#### Scenario: A False low is not drawn over on the Day tab

- **GIVEN** the Day tab has drawn its navigator and another month
- **WHEN** the person answers a Low False low
- **THEN** the app reads the navigator and that month again with the Prompts,
  and a Carb log write reads neither again

#### Scenario: A Done after a Day write names the drawn card

- **GIVEN** the Queue has drawn a Setting card
- **WHEN** the person answers a Prompt or writes the Carb log on the Day tab,
  and then presses Done on that card before the Queue is read again
- **THEN** the Done carries the drawn card's state token, so the engine
  refuses it if the write moved that card's suggestion, rather than record
  another suggestion

#### Scenario: The card follows the window switch

- **GIVEN** the Overview on the showcase at 14 days
- **WHEN** the person switches to 30 days
- **THEN** the card prints the served 30-day Low count and draws no change,
  because the previous 30 days are only partly recorded

#### Scenario: A rise against a previous window without a Low

- **GIVEN** the showcase at 14 days, which serves 5 Lows against a fully
  recorded previous window of 0
- **WHEN** the Overview renders
- **THEN** the card prints 5 with a rising change of 5 drawn as adverse, and
  "–" for the four Carb log counts

#### Scenario: Three across, or spanning

- **GIVEN** the Overview on desktop with the wearer's answers
- **WHEN** it renders at 1440 px and at 1024 px
- **THEN** at 1440 px the three cards stand side by side at one height, and at
  1024 px the card spans the row above the two insulin cards; nothing in the
  row wraps and only the pane scrolls

#### Scenario: An earlier answer is not drawn as current

- **GIVEN** the low events answer for the window shown carries the age of an
  earlier answer
- **WHEN** the Overview draws it
- **THEN** the Overview is marked stale, and it is read again until the answer
  is current

## ADDED Requirements

### Requirement: The Queue draws a card from one composed read

The app SHALL draw the Queue's cards from one composed read: the guidance SHALL
land in the Queue's answers only with the findings, the analysis and the case
files read with it, so no card is drawn from two reads.

#### Scenario: The guidance lands with the rest of the read

- **GIVEN** the Queue drew its cards
- **WHEN** a new guidance read lands while the rest of the Queue's read is
  still in flight
- **THEN** the Queue still draws its earlier cards until the whole read lands

### Requirement: A Setting card reads one analysis and prints the suggestion a Done records

The Queue SHALL read the pooled 30 d analysis the guidance is built from, under
its own read. A Queue Setting card SHALL draw its current value, estimate,
range, count and dots from that analysis, and SHALL print as its suggestion the
recommended value of the guidance candidate's action at the card's block start:
the value a Done on the card records there. The Overview's 30 d basal estimate
SHALL keep its own unpooled read.

#### Scenario: The printed suggestion is the recorded one

- **GIVEN** a basal slot whose setting was edited inside the window, so the
  pooled and unpooled analyses differ there
- **WHEN** the person presses Done on its Setting card
- **THEN** the Plan item recorded at the card's block start carries the value
  the card printed as its suggestion

### Requirement: A Day write reads the Queue and Changes again when next shown

After a Prompt answer or a Carb log write on the Day tab, the app SHALL read
the Queue's guidance, findings, Focus list and analysis, and Changes' roster,
again when each tab is next shown, drawing each as it was until its read
lands, whether the write saved or was refused. The write SHALL NOT read them
itself. A read that fails SHALL leave the tab drawn as it was, marked stale
with Retry.

#### Scenario: A Prompt answer refreshes the Queue

- **GIVEN** the Queue drew its cards
- **WHEN** the person answers a Prompt on the Day tab and opens the Queue
- **THEN** the app reads the guidance, the findings and the Focus list again
- **AND** a Done pressed before that read lands carries the drawn card's state
  token

#### Scenario: A Carb log write refreshes Changes

- **GIVEN** Changes drew its roster
- **WHEN** the person logs carbs on the Day tab and opens Changes
- **THEN** Changes draws its roster as it was until the roster read again
  lands, then draws the new one

#### Scenario: A failed refresh keeps the screen

- **GIVEN** the Queue drew its cards, and a Prompt was answered on the Day tab
- **WHEN** the person opens the Queue and its read fails
- **THEN** the Queue draws its cards as they were, marked stale with Retry
- **AND** a refused Queue write held before keeps "Not saved" with Retry

### Requirement: Only the newest read of an answer draws it

Only the newest read begun of each answer the app reads SHALL draw what it
serves, or mark its tab as drawn from an earlier answer: the Queue's composed
read and each read it is composed from, Changes' roster and its active change,
each Overview card's window and the outcomes, the Day navigator, each month and
each day, the Prompts, the sync status and the Settings tab's reads. An older
read landing after it, served or failed, SHALL change nothing: it draws nothing,
marks nothing, saves nothing, and the tab it was read for SHALL be drawn, saved
or failed only by the read made since, so a read begun before a Day write, a
Queue write, a catch-up or a Retry never draws its answer as current after the
read made since, and never settles its tab with nothing drawn. A composed read,
the Queue's or Changes', SHALL draw the newest read of each answer it is
composed from as of when it lands: a part read again before it lands has it
composed again. The roster a Queue write's own read is composed with is the one
the Queue holds (ADR 610), and is exempt. A composed read SHALL be marked as
drawn from an earlier answer while any part it drew is one, whatever a later
read of that part serves, and one superseded before it reads its case files or
its active change SHALL read none. Once no Prompt
answer is in flight, the app SHALL read again every month it holds and every
month still being read.

A restored Pattern's case file, read beside its Restore, SHALL be drawn into
the Queue only while the Queue holds none for that Pattern; otherwise it SHALL
be dropped, and the Queue draws the case file its own read served.

#### Scenario: A Queue read begun before a Prompt answer lands last

- **GIVEN** the Queue is being read, its findings slow to answer
- **WHEN** the person answers a Prompt on the Day tab, opens the Queue and its
  new read lands, and then the earlier read lands
- **THEN** the Queue still draws the cards the new read served, not marked
  stale

#### Scenario: The Queue's first read is superseded

- **GIVEN** the Queue is being read for the first time, its findings slow to
  answer
- **WHEN** the person answers a Prompt on the Day tab and opens the Queue again
  before the first read lands, and then the first read lands
- **THEN** the Queue keeps its skeleton until the read made since lands, and
  then draws that read's cards, current

#### Scenario: A newer read is the earlier answer

- **GIVEN** a read made after a Day write is served the engine's earlier answer,
  so its tab is marked stale
- **WHEN** a read begun before the write lands after it with a current answer
- **THEN** the tab stays marked stale

#### Scenario: An older read fails after a newer one landed

- **GIVEN** a read made after a Day write has landed and drawn its tab current
- **WHEN** a read begun before the write fails
- **THEN** the tab stays drawn current, with no Retry

#### Scenario: A part read again elsewhere does not clear a composed screen's mark

- **GIVEN** the Queue draws a Trial roster the engine served from before its
  last sync, and is marked stale
- **WHEN** Changes reads the roster again and it is current
- **THEN** the Queue, which still draws the earlier roster, stays marked stale
  until it is read again

#### Scenario: A Restore answered before its case file

- **GIVEN** the engine answers one request at a time
- **WHEN** the person restores a snoozed Pattern, and the Restore is answered
  before the case file read beside it
- **THEN** the restored card draws that case file while the Queue reads again

#### Scenario: The only ranked Pattern is snoozed

- **GIVEN** the Queue is marked stale because a Pattern's case file was the
  engine's earlier answer
- **WHEN** the person snoozes that Pattern, the only one the Queue ranks, and
  the Queue is read again with no case file to read
- **THEN** the Queue is no longer marked stale

### Requirement: A Carb log write reads the Prompts again

A Carb log write on the Day tab, saved or refused, SHALL read the Prompts again
as it resolves, because a Carb log entry near a pending Prompt covers it and
the engine stops asking it, so the Day badge and Day's lists move then.

#### Scenario: Logging carbs near a pending Prompt

- **GIVEN** a pending Prompt on the Day tab
- **WHEN** the person logs carbs near it
- **THEN** the app reads the Prompts again as the write resolves, and the Day
  badge and the Prompt's count are the served ones
