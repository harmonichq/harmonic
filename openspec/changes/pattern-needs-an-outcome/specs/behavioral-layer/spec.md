## ADDED Requirements

### Requirement: A Pattern is carried only when an outcome belongs to it

The outcome-Pattern roster SHALL carry a Pattern only when at least one outcome
in its window belongs to it: its count, the family's Occurrences its rate levers
claim, is above zero. This SHALL hold for all four Patterns, in the whole day and
in every scoped window, whether or not the Pattern is admitted and however many
opportunities its family has. A Pattern the roster does not carry SHALL be served
by no reader: no findings row, guidance candidate, case file or Focus admission.

#### Scenario: Lows with no correction cause carry no correction Pattern

- **GIVEN** a store whose lows are all over-treated, none following a correction
- **WHEN** the roster is built
- **THEN** it carries Highs after treating lows and no Lows after correcting highs

#### Scenario: A carb ratio move with no meal claimed is its own Setting

- **GIVEN** the manufactured case `ic-lower`, whose carb ratio asserts a lower
  move and none of whose meals a cause claims
- **WHEN** guidance is built
- **THEN** it serves no meal Pattern
- **AND** it selects the Carb ratio Setting with the same move

## MODIFIED Requirements

### Requirement: A scoped window serves a Pattern when its outcomes land in it

For a named or drawn clock window, the scoped Pattern roster SHALL carry, and the
findings projection SHALL serve as a row, exactly the `remain_pattern` Patterns
whose outcomes land in that window. An Exposure-family Pattern lands there when
its outcome-anchored count in the window is above zero and at least one of those
outcomes belongs to it, whether or not it is admitted. The harm-band Pattern,
"Overnight lows with no insulin on board", lands
there when the window overlaps the Harm signal's 00:00–06:00 band and its band
count of source nights is above zero; it SHALL keep the k and n counted over the
whole band, and in a scoped window its count sentence SHALL name the band. Whether
a Pattern row carries a chart coordinate, and so a case file, SHALL remain the
chartability predicate's alone and SHALL NOT decide membership. The browser-gate
findings mirror SHALL serve the same rows from the server's frozen scoped roster.

#### Scenario: The Overnight window serves the overnight-lows Pattern

- **GIVEN** the manufactured case `basal-recurring-low-lower`
- **WHEN** the findings projection publishes the 00:00–06:00 window
- **THEN** `pattern:overnight_lows_no_iob` is served with the k, n, admission
  route and Priority of its whole-day row, `window_scope` "window" and no chart
- **AND** its count sentence reads "2 of 30 nights ran low between 00:00 and
  06:00"

#### Scenario: A window reaching part of the band serves the band counts

- **GIVEN** the same case
- **WHEN** the findings projection publishes 02:00–05:00
- **THEN** the overnight-lows Pattern is served with its whole-band k and n and
  the sentence naming the band

#### Scenario: A window clear of the band serves no overnight-lows Pattern

- **GIVEN** the same case
- **WHEN** the findings projection publishes 14:00–21:00
- **THEN** neither its rows nor its published roster carry the overnight-lows
  Pattern

#### Scenario: Setting-staged and unadmitted Patterns join a scoped window

- **GIVEN** the findings-fixture projection
- **WHEN** it publishes the explicit 00:00–24:00 scope
- **THEN** it serves every whole-day Pattern row whose k is above zero, Lows
  after correcting highs among them, and not Lows after meals, whose k is zero
- **AND** every rate-lever cause row carries the same `claimed_by` as in the
  whole day, and every `claimed_by` names a served Pattern row
