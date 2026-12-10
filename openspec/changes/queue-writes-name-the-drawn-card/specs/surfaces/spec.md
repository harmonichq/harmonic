## MODIFIED Requirements

### Requirement: Queue writes made in a burst each save on a fresh guidance read

The app SHALL send Queue writes (Snooze, Restore, Done, Undo and Focus) to the
engine one at a time, in the order the person made them. Each write SHALL carry
the generation and input revision of a guidance and Focus-list read made after
the write before it was answered. The app SHALL NOT reuse a token a previous
write has spent. A Done, a Snooze and a Focus SHALL also carry the state token
of the card the person pressed, as the screen drew it, however long the write
waits behind another; a Retry SHALL send the state token of the card drawn
when Retry is pressed. The app SHALL pass a state token on verbatim and SHALL
NOT compare it with anything (ADR 702).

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

### Requirement: A Setting card prints the suggestion a Done records

A Queue Setting card SHALL print, as its suggested value, the recommended value
of the guidance candidate's action at the card's block, the value a Done on
the card records. Its estimate, range, count and dots SHALL stay the analysis
slot's or block's.

#### Scenario: The printed suggestion is the recorded one

- **GIVEN** a Queue Setting card
- **WHEN** the person presses Done on it
- **THEN** the Plan item recorded at the card's block start carries the value
  the card printed as its suggestion

### Requirement: A Day write reads the Queue and Changes again when next shown

After a Prompt answer or a Carb log write on the Day tab, the app SHALL read
the Queue's guidance, findings and Focus list, and Changes' roster, again when
each tab is next shown, drawing each as it was until its read lands. The write
SHALL NOT read them itself.

#### Scenario: A Prompt answer refreshes the Queue

- **GIVEN** the Queue drew its cards
- **WHEN** the person answers a Prompt on the Day tab and opens the Queue
- **THEN** the app reads the guidance, the findings and the Focus list again
- **AND** a Done pressed before that read lands carries the drawn card's state
  token
