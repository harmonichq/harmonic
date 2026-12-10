## ADDED Requirements

### Requirement: The low events card prints only the served low events answer

The component library's low events card SHALL print, for one window of the
served low events answer (`/api/explore/low-events?days=N`), the window's Low
count and its change against the previous window of the same length, fewer
Lows drawn as the good way; one count of the confirmed rescue tally and the
Lows a hand-logged Carb log entry covers, summed; the explicit no and not sure
tallies; and the window's Pre-empted lows as a count apart from the Low count.
Where the window's observed days are 0, it SHALL print "–" and no number in
place of the summed count, the two tallies and the Pre-empted lows. Every
number the card prints SHALL be a field of that answer, or a sum or difference
of its fields. The card SHALL print no rate,
no percentage, no number divided by a rescue or answer count, no remainder of
Lows with no record, and no word that reads a Low with no answer as untreated.
It SHALL draw no change and print no previous count against a previous window
whose Low count is null or that is only partly recorded.
A null window SHALL show "No data". The card SHALL carry no control.

#### Scenario: A populated window

- **GIVEN** the served low events answer for `wearer-rescue-log` at 14 days
- **WHEN** the card renders
- **THEN** each printed value equals its served field in its format, the
  change equals the served Low count less the served previous count, the
  confirmed rescues and the carb-logged Lows are printed as one count, their
  sum, and no printed text holds a percent sign

#### Scenario: Pre-empted lows stand apart

- **GIVEN** the served answer for `wearer-rescue-log` at 14 days, whose
  Pre-empted low count is above zero
- **WHEN** the card renders
- **THEN** the Pre-empted low count is printed apart from the Low count, and
  neither the Low count nor any tally includes it

#### Scenario: A window the Carb log never watched

- **GIVEN** the served answer for `wearer` at 30 days, with Lows and 0 observed
  days
- **WHEN** the card renders
- **THEN** it prints the Low count, and "–" with no number for the summed
  count, the two tallies and the Pre-empted lows; no 0 stands for them, and
  no word on it names a Low as untreated

#### Scenario: A previous window with no Low count

- **GIVEN** a served answer whose previous Low count is null
- **WHEN** the card renders
- **THEN** it prints the window's Low count with no change, and no previous
  count of 0

#### Scenario: A partly recorded previous window

- **GIVEN** a served answer whose previous window holds fewer reading days than
  days, and more than none
- **WHEN** the card renders
- **THEN** it draws no change and prints no previous count

#### Scenario: No data

- **GIVEN** a store whose served window is null
- **WHEN** the card renders
- **THEN** it shows "No data" under its title and no number
