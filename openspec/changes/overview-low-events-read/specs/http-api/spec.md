## ADDED Requirements

### Requirement: The Overview's low events are one fixed read per window

`GET /api/explore/low-events?days=N`, for N in 14, 30 and 90, SHALL serve, over
the last N pump-local calendar days ending at the start of the day after the
newest CGM day: the count of Lows whose nadir falls in the window; the same
count over the N days just before it; the low-prompt answers anchored in the
window and recorded by its end, as counts of confirmed rescue, explicit no and
not sure; the window's Observed rescue coverage as observed days beside window
days; and the count of Pre-empted lows in the window. A Low SHALL be a
scenario LOW anchor over the CGM with every `false-low` excursion's readings
removed. The three windows SHALL be one fixed result keyed by the recorded-data
revision, warmed by the roster, each read serving its own window. Every served
figure SHALL be a count or a window bound. No field SHALL divide by a count of
rescues, answers or Lows, and none SHALL count Lows that carry no answer. The
previous window SHALL serve its Low count only, null when it holds no reading. A
store with no readings SHALL serve a null window and null figures. Any other
`days` SHALL be refused with 400. The read SHALL advise nothing, and no analyzer,
Finding or Queue item SHALL read it.

#### Scenario: A Low is a run at or under 70, counted once at its nadir

- **GIVEN** readings with a dip whose nadir is exactly 70, a dip to 72, a run under 70 that crosses the 14-day window's opening midnight with its nadir after it, and a run under 70 with a 45-minute stretch of no readings inside it
- **WHEN** the read is asked at 14 days
- **THEN** the dip to 70 is one Low, the dip to 72 is none, the run over the opening is one Low in the window and none in the previous window, and the run with the gap is two Lows

#### Scenario: A false low is no Low

- **GIVEN** a Low answered `false-low`
- **WHEN** the read is asked
- **THEN** that Low is in neither count, and no answer kind counts its answer

#### Scenario: Only low-prompt answers recorded by the window's end are counted

- **GIVEN** low-prompt answers `carbs`, `no` and `not-sure` anchored in the 14-day window, a `no` anchored in it but recorded after its end, and a missed-meal answer anchored in it
- **WHEN** the read is asked at 14 days
- **THEN** confirmed rescue, explicit no and not sure are each 1

#### Scenario: Coverage counts the days the log was recording

- **GIVEN** a store whose first carb-log row was recorded 3 days and 6 hours before the window's end
- **WHEN** the read is asked at 14 and at 30 days
- **THEN** each serves 3 observed days, beside 14 and 30 window days

#### Scenario: A rescue with no printed low nearby is a Pre-empted low

- **GIVEN** a manual carb entry with no reading at or under 75 within 30 minutes, a manual entry beside a 66 nadir, a low-prompt entry, and a manual entry recorded after the window's end
- **WHEN** the read is asked
- **THEN** the Pre-empted low count is 1, and the Low count is unchanged by any of them

#### Scenario: A previous window with no reading has no Low count

- **GIVEN** a store of 40 days of readings
- **WHEN** the read is asked at 30 days
- **THEN** the previous window serves 10 reading days and its Lows; asked at 90 days, the previous window serves 0 reading days and Lows null

#### Scenario: A write answers the predecessor, a restart computes nothing

- **GIVEN** the read served at every window
- **WHEN** a prompt answer is written, and later the server restarts
- **THEN** the next read at each window answers at once with `input_data_age` until the worker has recomputed it, and after the restart every window answers from the derived-results file without computing
