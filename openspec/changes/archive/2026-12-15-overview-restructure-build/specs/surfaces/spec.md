## ADDED Requirements

### Requirement: The Overview shows the low events card for its window in its two columns

The Overview SHALL show the low events card for the window it is switched to,
reading the served low events answer for that window, at its own content's
height. On desktop from a 1120 px viewport the Overview SHALL stand in two
columns: the window switch, the metrics and then the card in the first; the
glucose profile, level with the switch, and then the basal estimate in the
second; each part 24 px under the one before it. At 1280 × 720 both columns
SHALL end inside the first screen with no card of theirs cut, except while the
Overview is stale. From 768 to 1119 px the card SHALL span the body under the
switch, the metrics and the profile, above the basal estimate, which spans the
body above Meal size. On the phone the card SHALL stand first after the
summary, above the basal estimate. No title, label or value in the card SHALL
wrap, and the document SHALL not scroll, at any width from 768 px up; from an
864 px viewport nothing on the Overview SHALL wrap and the glucose profile's
legend SHALL take one line. A window not yet read SHALL show the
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

#### Scenario: Two columns to the fold on a laptop

- **GIVEN** the Overview on desktop with the wearer's answers at 14 days
- **WHEN** it renders at 1280 × 720
- **THEN** the switch, the metrics and the card stand in the first column, the
  profile and the basal estimate in the second, both columns end inside the
  pane's first screen, nothing wraps and only the pane scrolls

#### Scenario: Across the body below 1120 px

- **GIVEN** the Overview on desktop with the wearer's answers at 14 days
- **WHEN** it renders at 1024 × 768
- **THEN** the profile stands beside the metrics, and the card and then the
  basal estimate each span the body beneath them, above Meal size

#### Scenario: The phone's order

- **GIVEN** the Overview on the phone with the wearer's answers at 14 days
- **WHEN** it renders at 390 × 844
- **THEN** the summary, the card, the basal estimate, Meal size, the Insulin
  summary and the Bolus review stand one under the last, one width

#### Scenario: An earlier answer is not drawn as current

- **GIVEN** the low events answer for the window shown carries the age of an
  earlier answer
- **WHEN** the Overview draws it
- **THEN** the Overview is marked stale, and it is read again until the answer
  is current

### Requirement: The Overview shows an Insulin summary and a Bolus review as halves beneath Meal size

The Overview SHALL show the Insulin summary and the Bolus review for the window it
is switched to, below Meal size, reading the served insulin answer for that window.
On desktop Meal size SHALL span the body at its own content's height, 24 px
under the taller of the two columns from a 1120 px viewport and under the basal
estimate from 768 to 1119 px, and the two SHALL stand beneath it as halves of
one row, 24 px apart, one height with each other, the row as tall as its taller
card's content. On the phone they SHALL stack after Meal size, Insulin summary
first. A
window not yet read SHALL show the cards' skeletons, and a store with no
delivery their "No data". The app SHALL read the answer again after a write as
it reads the Overview's other cards.

#### Scenario: The cards follow the window switch

- **GIVEN** the Overview on the showcase at 14 days
- **WHEN** the person switches to 90 days
- **THEN** the cards print the served 90-day figures

#### Scenario: The halves beneath Meal size

- **GIVEN** the Overview on desktop with the wearer's answers
- **WHEN** it renders at 1280 × 720 and at 768 × 1024
- **THEN** Meal size spans the body at its own content's height, and the two
  cards stand beneath it side by side, one height, as tall as the taller one's
  content

#### Scenario: No delivery

- **GIVEN** a store with no delivery
- **WHEN** the Overview renders
- **THEN** both cards show "No data"

## REMOVED Requirements

### Requirement: The Overview shows the low events card for its window

**Reason**: Its placement, first in a row with the Insulin summary and the Bolus
review, is superseded by the Overview restructure locked 2026-12-12 (#694, ADR
694). Every other rule in it stands unchanged in "The Overview shows the low events card for its window in its two columns".

**Migration**: None for readers or writes; the card reads the same answer.

### Requirement: The Overview shows an Insulin summary and a Bolus review for its window

**Reason**: Its placement, one row with the low events card, the rows above at
one height, is superseded by the Overview restructure locked 2026-12-12 (#694,
ADR 694). Every other rule in it stands unchanged in "The Overview shows an Insulin summary and a Bolus review as halves beneath Meal size".

**Migration**: None for readers or writes; the cards read the same answer.

### Requirement: The Overview restructure's lock mock draws structure A from the shipped cards

**Reason**: The restructure is built on the Overview (#694, piece 2), so the
component library no longer draws it as a mock: `Screens/Overview` draws the
shipped screen in structure A, and the mock's stories and CSS are deleted.

**Migration**: The structure's placement lives in the two requirements above,
and the mock's plays run on `Screens/Overview` under the same story names.
