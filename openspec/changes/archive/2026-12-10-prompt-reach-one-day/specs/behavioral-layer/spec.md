## ADDED Requirements

### Requirement: A Carb-log prompt is asked for one day after its anchor

The Carb-log prompt queue SHALL ask a "did you treat this low?" or "did you
eat here?" prompt only while its anchor lies within the 24 hours ending at the
newest CGM or basal event in the store, both ends included, and SHALL drop it
silently after that (ADR 693). The 24 hours SHALL be counted on that data
clock, never on the wall clock or by calendar day. The queue SHALL derive its
candidates, the rebound ownership it reads from the shared evaluation walk and
the low-prompt answers that walk reads from the last seven days, as before, so
that a prompt inside the day keeps the anchor and the verdict it has today.
Dropping a prompt SHALL NOT delete, change or hide a stored answer or carb
entry, and SHALL change nothing any analysis reads. The answered grace, the
display cap, the anchor tolerance and the carb coverage window SHALL NOT
change.

#### Scenario: A prompt is open for exactly one day

- **GIVEN** two synthetic sub-70 lows, one with its nadir exactly 24 hours
  before the newest reading and one 24 hours and one minute before it
- **WHEN** the prompt queue is read
- **THEN** it asks about the first low
- **AND** it does not ask about the second

#### Scenario: The day is counted on the data clock

- **GIVEN** a synthetic store whose newest reading is five days before the
  wall clock, with a low twelve hours before that reading
- **WHEN** the prompt queue is read
- **THEN** it asks about that low

#### Scenario: Context before the day still decides a prompt inside it

- **GIVEN** a synthetic over-treated low whose nadir is just over 24 hours
  before the newest reading, rebounding with no bolus into a High inside the
  last day
- **WHEN** the prompt queue is read
- **THEN** it raises no "did you eat here?" prompt for that High
- **AND** it raises no prompt for the low

#### Scenario: An expired prompt keeps its answer

- **GIVEN** a low answered `carbs` more than a day before the newest reading
- **WHEN** the prompt queue is read
- **THEN** the low is not on the queue
- **AND** its answer and its carb entry are still in the store and read by
  the analysis
