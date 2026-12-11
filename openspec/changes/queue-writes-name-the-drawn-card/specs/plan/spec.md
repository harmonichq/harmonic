## ADDED Requirements

### Requirement: A Queue write records only the suggestion its card drew

The engine SHALL serve, on every guidance candidate but an absent row, a state
token covering everything a write on it records: its Snooze baseline and, for a
Setting, the Plan items a Done records, carb-ratio block provenance included.
A Done, a Snooze and every Focus SHALL carry the token of the card they were
made on, and the engine SHALL refuse one without it. The engine SHALL refuse
the write as `superseded_suggestion`, outright and not as a conflict, and
record nothing, when the candidate it would record carries another token or
the sent subject has no current candidate. The token SHALL be unchanged by any
follow-up write and by a re-warm (ADR 702).

#### Scenario: A Done on a superseded card records nothing

- **GIVEN** a Queue Setting card drawn from a suggestion at 1.10 U/h
- **AND** a sync since then that moved the subject's suggestion to 1.20 U/h
- **WHEN** a Done on that card reaches the engine with a fresh read's
  generation and input revision
- **THEN** the engine refuses it as `superseded_suggestion`
- **AND** no Plan is recorded, then or when the same request is sent again

#### Scenario: A Done on a current card records the drawn items

- **GIVEN** a Queue Setting card whose suggestion the engine still serves
- **WHEN** a Done on it reaches the engine
- **THEN** the engine records exactly that candidate's action rows as the
  Plan's items

#### Scenario: Two Dones made in a burst both record

- **GIVEN** two Setting cards drawn from one read
- **WHEN** the person presses Done on both before the first is answered
- **THEN** the engine records both, the second on its own card's token and a
  read made after the first was answered

#### Scenario: A token follows what a Done records

- **GIVEN** two stores whose Setting suggestions differ only in one member
  start of a recorded action
- **THEN** the candidates' tokens differ

#### Scenario: A Snooze or a Focus on a superseded card records nothing

- **GIVEN** a Queue card whose suggestion a sync has since moved
- **WHEN** a Snooze or a Focus on it reaches the engine
- **THEN** the engine refuses it, and stores no preference and no Focus
