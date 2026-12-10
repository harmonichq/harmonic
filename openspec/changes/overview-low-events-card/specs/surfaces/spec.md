## ADDED Requirements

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
new answer lands. A Day write SHALL NOT make the Queue send a Setting write on
guidance other than the one its drawn card came from.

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
- **THEN** the Done carries the guidance the drawn card came from, so the
  engine refuses it as stale rather than record another suggestion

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

## MODIFIED Requirements

### Requirement: The Overview shows an Insulin summary and a Bolus review for its window

The Overview SHALL show the Insulin summary and the Bolus review for the window it
is switched to, below Meal size, reading the served insulin answer for that window.
On desktop the two SHALL share one row with the low events card, which stands
first, the row sized to its own content, and the rows of the basal estimate and
Meal size SHALL keep their one height; from a 1120 px viewport the three SHALL
stand side by side, and from 768 to 1119 px the two insulin cards SHALL keep a
half of the row each, one height with each other, under the low events card. On
the phone they SHALL stack after the low events card, Insulin summary first. A
window not yet read SHALL show the cards' skeletons, and a store with no
delivery their "No data". The app SHALL read the answer again after a write as
it reads the Overview's other cards.

#### Scenario: The cards follow the window switch

- **GIVEN** the Overview on the showcase at 14 days
- **WHEN** the person switches to 90 days
- **THEN** the cards print the served 90-day figures

#### Scenario: The insulin row does not stretch the rows above it

- **GIVEN** the Overview on desktop with the wearer's answers
- **WHEN** it renders
- **THEN** the basal estimate and Meal size rows are one height, and the insulin
  row is as tall as its tallest card's content

#### Scenario: No delivery

- **GIVEN** a store with no delivery
- **WHEN** the Overview renders
- **THEN** both cards show "No data"
