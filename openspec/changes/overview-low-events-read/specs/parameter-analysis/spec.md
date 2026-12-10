## ADDED Requirements

### Requirement: A false-low flag removes its excursion at the one low line

A `false-low` answer SHALL remove, from every read of the CGM that drops false
lows, the whole excursion of the run it was given on, drop onset to rejoin. The
run SHALL be found by the one low line a Low is anchored by: readings at or
under 70 mg/dL (ADR 553). A flagged run whose nadir is exactly 70 SHALL
therefore be removed, as a flagged run under 70 is. The flag SHALL not be
filtered by when it was recorded.

#### Scenario: A flagged Low at exactly 70 is removed

- **GIVEN** a run of readings 72, 70, 70, 72 between steady readings of 110, and a `false-low` answer anchored at its nadir
- **WHEN** the false-low spans are resolved and the readings dropped
- **THEN** one span covers the run, its readings are dropped, and no Low is anchored there

#### Scenario: A flagged Low under 70 keeps its span

- **GIVEN** the committed QA case `behavioral-false-low-suppressed`, whose flagged run reaches 47 and holds a reading of exactly 70 after its nadir
- **WHEN** its false-low span is resolved
- **THEN** the span is the one it resolves to today, and every expectation of the case holds unchanged
