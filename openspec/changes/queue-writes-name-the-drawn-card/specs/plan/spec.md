## ADDED Requirements

### Requirement: A Queue write records only the suggestion its card drew

The engine SHALL serve, on every guidance candidate, a state token that
identifies the candidate's suggestion: a digest of the baseline a Snooze
records for it (its comparison version and state). A Done, a Snooze and a
durable Focus SHALL carry the state token of the card they were made on, and
the engine SHALL refuse one without it. The engine SHALL refuse the write as
`stale_source`, and record nothing, when the current candidate for the sent
subject carries another token. It SHALL keep checking the read's generation
and input revision as before. The token SHALL be unchanged by a Snooze, a
Done, an Undo or a Focus on any subject. The engine, not the app, SHALL decide
whether the drawn suggestion is still current (ADR 702).

#### Scenario: A Done on a superseded card records nothing

- **GIVEN** a Queue Setting card drawn from a suggestion at 1.10 U/h
- **AND** a sync since then that moved the subject's suggestion to 1.20 U/h
- **WHEN** a Done on that card reaches the engine with a fresh read's
  generation and input revision
- **THEN** the engine refuses it as `stale_source`
- **AND** no Plan is recorded

#### Scenario: A Done on a current card records the drawn items

- **GIVEN** a Queue Setting card whose suggestion the engine still serves
- **WHEN** a Done on it reaches the engine
- **THEN** the engine records exactly that suggestion's action rows as the
  Plan's items

#### Scenario: Two Dones made in a burst both record

- **GIVEN** two Setting cards drawn from one read
- **WHEN** the person presses Done on both before the first is answered
- **THEN** the engine records both, the second on its own card's token and a
  read made after the first was answered

#### Scenario: A Snooze or a Focus on a superseded card records nothing

- **GIVEN** a Queue card whose suggestion a sync has since moved
- **WHEN** a Snooze or a Focus on it reaches the engine
- **THEN** the engine refuses it, and stores no preference and no Focus
