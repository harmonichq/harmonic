## ADDED Requirements

### Requirement: The Overview restructure's lock mock draws structure A from the shipped cards

Until the restructure is built on the Overview, the component library SHALL draw
it as a mock, composed only of the components the Overview ships, each reading
the served fields it reads on the Overview, framed as the app frames the
Overview, so that only the pane or the phone's page scrolls. On desktop from a
1120 px viewport it SHALL draw two columns: the window switch, the metrics and
the low events card in the first; the glucose profile and the basal estimate in
the second; then Meal size across the body, then the Insulin summary and the
Bolus review as halves of one height. At 1280 × 720 both columns SHALL end
inside the first screen with no card of theirs cut. From 768 to 1119 px the
basal estimate SHALL span the body beneath the columns, above Meal size. On the
phone it SHALL stack the summary, the low events card, the basal estimate, Meal
size, the Insulin summary and the Bolus review, in that order. The window switch
SHALL move every card's window together. From an 864 px viewport up no label,
value or title SHALL wrap and the glucose profile's legend SHALL take one line;
below it only the two wraps today's Overview has at the same widths are
allowed. The document SHALL not scroll. The mock SHALL
draw no number, word, control or state the Overview does not draw.

#### Scenario: The first screen on a laptop

- **GIVEN** the mock on the wearer's answers at 14 days
- **WHEN** it renders at 1280 × 720
- **THEN** the switch, the metrics and the low events card stand in the first
  column, the profile and the basal estimate in the second, and both columns
  end inside the pane's first screen

#### Scenario: The basal estimate drops below the columns

- **GIVEN** the mock on the wearer's answers at 14 days
- **WHEN** it renders at 1024 × 768
- **THEN** the basal estimate spans the body beneath the columns and above Meal
  size, and the profile stands beside the metrics

#### Scenario: The phone's order

- **GIVEN** the mock on the wearer's answers at 14 days
- **WHEN** it renders at 390 × 844
- **THEN** the summary, the low events card, the basal estimate, Meal size,
  the Insulin summary and the Bolus review stand one under the last, one width

#### Scenario: The window switch moves every card

- **GIVEN** the mock at 14 days
- **WHEN** the person chooses 30 days
- **THEN** the metrics, the glucose profile, the basal estimate, Meal size, the
  low events card and the insulin cards read the 30-day answers, and none reads
  the 14-day one

#### Scenario: No data

- **GIVEN** a store with no reading
- **WHEN** the mock renders
- **THEN** the low events card, the basal estimate, Meal size, the Insulin
  summary and the Bolus review each show "No data"
