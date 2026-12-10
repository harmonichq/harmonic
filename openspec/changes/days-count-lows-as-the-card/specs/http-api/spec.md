## ADDED Requirements

### Requirement: The day navigator counts each day's Lows as the low events read does

`GET /api/day-navigator` SHALL serve each day's `lows` as the number of Lows
whose nadir falls on that pump-local calendar day. A Low SHALL be the low events
read's Low: a scenario LOW anchor over the CGM with every `false-low`
excursion's readings removed, read through the one function that also serves
the read's Low count. For any window of whole calendar days, the per-day `lows`
summed over its days SHALL equal the low events read's Low count for that
window. A month's answer SHALL count every Low as a read of the whole history
would, whatever the month's read bounds, so two months serving one padded day
SHALL serve it the same count. A day with no readings SHALL serve 0 Lows. The
day's highs, time in range and curve SHALL keep their own rules. No analyzer,
Finding, staging rule or advice SHALL read the count.

#### Scenario: A Low over midnight counts once, on the day of its nadir

- **GIVEN** a run under 70 that starts at 23:40 and reaches its lowest reading at 00:20
- **WHEN** the navigator is read
- **THEN** the day after midnight carries that Low and the day before it does not

#### Scenario: The line is at or under 70, and a gap ends a Low

- **GIVEN** a dip whose lowest reading is exactly 70, a dip to 72, and a stretch under 70 with 45 minutes of no readings inside it
- **WHEN** the navigator is read
- **THEN** the dip to 70 is one Low, the dip to 72 is none, and the stretch is two Lows, each on the day of its own nadir

#### Scenario: A false low is no Low

- **GIVEN** a Low answered `false-low`
- **WHEN** the navigator is read
- **THEN** its day does not count it
- **AND** when the answer is cleared, the next read counts it again

#### Scenario: The day marks add up to the card's count

- **GIVEN** a store of at least 40 days of readings over two calendar months holding the Lows above
- **WHEN** the navigator is read for each month and the low events read at 14 and at 30 days
- **THEN** for each window and its previous window, the per-day `lows` summed over its days equal that window's Low count

#### Scenario: A month's edge changes no Low

- **GIVEN** a run at or under 70 lasting more than a day across the edge of one month's read, and a Low across the first of a month
- **WHEN** both months are read
- **THEN** the long run is one Low on the day of its nadir, and the day both months serve carries the same count in each
