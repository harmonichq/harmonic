## ADDED Requirements

### Requirement: The low events card prints only the served low events answer

The component library's low events card SHALL print, for one window of the
served low events answer, the window's Low count and its change against the
previous window of the same length, the confirmed rescue, explicit no and not
sure tallies, the Observed rescue coverage as days observed of days in the
window, and the window's Pre-empted lows as a count apart from the Low count.
Every number the card prints SHALL be a field of that answer, or a difference of
two printed fields. The card SHALL print no rate, no percentage and no number
divided by a rescue or answer count, and no word that reads a Low with no
answer as untreated. A window with no data SHALL show "No data". The card SHALL
carry no control.

#### Scenario: A populated window

- **GIVEN** the served low events answer for the wearer at 30 days
- **WHEN** the card renders
- **THEN** each printed value equals its served field in its format, the
  change equals the printed Low count less the printed previous count, and no
  printed text holds a percent sign

#### Scenario: Pre-empted lows stand apart

- **GIVEN** a served window with Pre-empted lows
- **WHEN** the card renders
- **THEN** the Pre-empted low count is printed apart from the Low count, and
  neither the Low count nor any tally includes it

#### Scenario: A window the Carb log never watched

- **GIVEN** a served window with 0 observed days
- **WHEN** the card renders
- **THEN** it prints 0 observed days and the served tallies, and no word on it
  names a Low as untreated

#### Scenario: No data

- **GIVEN** a store whose served window is null
- **WHEN** the card renders
- **THEN** it shows "No data" under its title and no number
