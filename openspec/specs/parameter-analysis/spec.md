# Parameter analysis

## Purpose

Harmonic estimates two tunable dosing parameters: basal (the schedule) and I:C
(the grams of carb one unit covers). Neither is ever logged by the pump, so both
are *inferred* from glucose response, and this capability owns that inference:
which stretches of history are admissible evidence, what the estimate and its
interval mean, and whether an estimate has earned the right to move a deliverable
schedule. ISF (insulin sensitivity factor) is not estimated; it is only the
dose-stamped conversion input that the pump's own programmed value supplies.

It does not own the basal schedule, basal's caps, floors, or `Status`, or the
reconstruction of insulin activity — it consumes the last of these as the
bolus-and-basal activity curve every calculation here is measured against. It
does own the analyzer-local I:C eligibility decisions that are stamped
onto its result rows for every downstream consumer.

## Requirements

### Requirement: The Carb log is an exclusion signal only

The system SHALL satisfy the following:

The manual Carb log — user-entered unbolused carbs, in practice a rescue log — is
threaded into the analysis purely to de-bias basal's clean minutes. It scales
how long a span stays masked and nothing else. It is never a modelling input, never
converted into a synthetic bolus, and its COB is never re-fit from CGM shape:
inferring absorption from the glucose curve would launder the very residual the
clean-minute filter exists to exclude.

#### Scenario: A rescue is logged overnight

- **GIVEN** a night in which the user logged rescue carbs
- **WHEN** basal's clean minutes are taken for that night
- **THEN** the minutes under that entry's decayed COB are excluded, and the entry
  contributes no dose, no carb term, and no adjustment to the basal number

### Requirement: I:C is measured from closed meal-run ledgers

The system SHALL satisfy the following:

The I:C unit of evidence is a **meal run**: a maximal chain of qualifying meals
whose consecutive boluses sit no further apart than the isolation window. The run
closes once, at full accounting DIA after its last bolus, when every member's
insulin is spent. Its balance sheet totals carbs covered (member carbs plus
attributable rescue grams) against the insulin the carbs truly demanded (member
boluses at face value, post-meal corrections weighted by how much had acted at
the read, the acted Control-IQ basal delta versus programmed, and the
insulin-equivalent of glucose travelled from the run's starting value). The
implied ratio is carbs over that denominator. Because isolation is welded to the
outcome read, a run's outcome can never be contaminated by a following meal.
Prior-bolus IOB is deliberately not credited to a run: isolation is one-sided, so
that residual usually belongs to earlier carbs and crediting it would double-book
them.

#### Scenario: A meal chains into a later one

- **GIVEN** two qualifying meals bolused closer together than the isolation window
- **WHEN** the ledger is built
- **THEN** they close as one run read after the second bolus, rather than the
  first meal being discarded for lack of isolation

#### Scenario: The outcome confirms a hypo deep enough to empty the ledger

- **GIVEN** a run whose glucose-travel term drives its insulin denominator to or
  below zero
- **WHEN** the run is assembled
- **THEN** the denominator is floored and the run is marked directional-only: it
  remains over-coverage evidence and harm-gating input, and it is excluded from
  the numeric pool rather than pooled behind an assumed denominator

### Requirement: The carb-ratio block is the unit that decides; segments are display

The system SHALL satisfy the following:

A **block** is a maximal contiguous group of programmed I:C segments sharing one
value, on the circular day — the thing the user can actually edit, since adjacent
segments carrying the same ratio move together on the pump, and the thing the
meals can speak about, since no evidence distinguishes two adjacent segments
holding the same value. A flat profile degenerates to one whole-day block. Blocks
are measured over a fixed trailing 90 days, independent of the request's window,
because the run ledger starves at shorter spans; every quantity a block decision
reads — its lows, its rescues, its impact denominator, its recurrence channels —
uses that same span, and mixing a count from one span with a divisor from the
other is a defect. Per-segment rows survive as request-windowed pump-lane display
only, naming their owning block, and never assert a move.

A run lying wholly inside a block speaks for that block alone. A run whose meals
were dosed on either side of a boundary speaks for both, and is credited to each
by the share of the run's carbs that block owns. Splitting one such run's own
ratio pro rata would carry no information — the pieces just restate the whole —
so the blocks are fitted jointly instead: all runs, lone and chained, enter one
carb-weighted fit of inverse ratios on per-block share, and each block reads its
ratio off the fitted mixture. What informs it is the contrast between runs owning
different shares of the same blocks, which is why a block where every meal chains
into a neighbour can now be measured at all.

A chained run counts toward the block's support floor by that same ownership
share, so whole runs and fractional ownership sum to the floor together. A run
that barely touches a block cannot unlock it, and a block built entirely of
chained evidence is no longer condemned to report itself unmeasurable when it has
plenty to say.

#### Scenario: The carb-ratio block is the unit that decides; segments are display

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: Retired I:C history requires proved schedule membership

The system SHALL satisfy the following:

A retired I:C regime is measurable only from closed meal runs whose entire
membership is proved against the append-only settings snapshots in force at the
time. A dose stamp proves the ratio delivered but not the block that owned it, so
the analyzer admits a historical run only when it starts after the first applicable
snapshot, ends before the next active-profile or schedule change, every member lies
inside one historical block, and every member carries the same canonical stamped
ratio as that block. No latest-schedule fallback, pre-snapshot inference, or
cross-boundary reassignment is permitted.

An ever-publishable history identity consists of its proved circular block span and
past ratio. It remains in the analyzer-owned catalog as `active` while a non-null
90-day estimate exists and the span maps to exactly one current programmed value;
it becomes `aged_out` when that estimate is null, and `unavailable` when the proof
remains valid but zero or multiple current programmed values overlap the historical
span. Only `active` history is projected as visible measurement evidence. No
history lifecycle can assert a current move.

#### Scenario: A run crosses a detected schedule change

- **GIVEN** a closed meal run whose first member precedes an I:C schedule change
- **AND** whose outcome or another member lands at or after that change
- **WHEN** historical membership is proved
- **THEN** the run belongs to no historical regime, even when every dose stamp has
  the same numeric ratio

#### Scenario: One historical span now overlaps two current values

- **GIVEN** an ever-publishable retired regime with a non-null 90-day estimate
- **WHEN** its proved span overlaps more than one value in the current I:C schedule
- **THEN** its lifecycle is `unavailable`, `programmed_now` is withheld, and no
  projection may choose one of those values for display

### Requirement: Historical event evidence preserves the whole meal run

The system SHALL satisfy the following:

The event evidence for a retired regime copies the analyzer-published run roster.
Each run is anchored at its first member bolus, carries every later member as a
minute offset, begins at its analyzer-owned pre-run CGM bound, and continues through
the analyzer-owned outcome bound after its last member. A multi-meal run is one
indivisible observation: selecting it may emphasize the run but never filters its
members, changes the roster, or shortens the series.

#### Scenario: A historical run contains several meal boluses

- **GIVEN** one published history run with multiple chained members
- **WHEN** the event evidence is projected and that run is selected
- **THEN** every member marker, the complete CGM bounds, and the final outcome remain
  present, while the full history population is unchanged

### Requirement: One predicate decides whether a block's ratio may move anything

The system SHALL satisfy the following:

`ic_asserts_move` is **the** I:C eligibility decision. Every condition lives
inside it, and it is stamped onto the block from the evidence the analyzer just
assembled. Ranking, the consolidated deliverable profile, and Plan staging all
read that one flag and re-derive nothing. All of the following must hold:

1. the block's state is numeric — still collecting, below the run floor, or
   unmeasurable alone can never assert, whatever the other flags say;
2. the pool clears the supported-run floor the safety layer defines;
3. the clustered interval excludes the block's programmed value;
4. the regime bracket — the full-window reading against the reading from meals
   actually dosed under the currently programmed value — does not straddle the
   programmed value, and its on-regime side is not empty;
5. the recommendation names a real move off the current value.

**Any hold on an I:C move belongs in this predicate and nowhere else.** A second
gate elsewhere is how the system previously delivered a ratio for a block the
ranker was holding: with the eligibility split across a consumer-side check and a
producer-side one, each fix patched only one of them and the other kept injecting
the move underneath. Each condition is also recorded individually alongside the
verdict, so a surface can say *which* one is holding without re-implementing it.

#### Scenario: Evidence disagrees with the setting but a gate holds

- **GIVEN** a numeric block whose interval excludes the programmed value
- **WHEN** the regime bracket still straddles that value, or a meal-attributed low
  withholds a tighter move
- **THEN** the block asserts no move, its number and interval remain visible, and
  the reason it is held is carried for display verbatim from the annotation the
  gate already set — never recomputed by the consumer

#### Scenario: A tighter ratio is proposed while a meal-owned low is on record

- **GIVEN** a block whose recommendation would tighten the ratio, meaning more
  insulin per carb
- **WHEN** any meal-attributed printed low or pre-empted low exists anywhere on
  the carb-ratio arm
- **THEN** the move is withheld and the block is held at its current value — the
  insulin lands in a body, not in a time slot, so a low in one part of the day is
  a real reason not to dose another part harder. A *looser* move is judged only
  against the block's own lows, since it moves toward less insulin.

### Requirement: Scatter is reported as carb counting, not as a ratio

The system SHALL satisfy the following:

Under-bolusing a meal is ambiguous between a weak ratio and undercounted carbs;
consistency separates them. When enough closed runs exist but the whole-day
pooled ratio's interval is wide, the analysis declines to recommend a ratio and
emits a carb-counting Finding instead — no single ratio settles out, so a steadier
counting habit is the lever, not the setting. A tight interval does not fire it.

#### Scenario: Plenty of meals, no stable ratio

- **GIVEN** a pool that clears the minimum run count
- **WHEN** its pooled interval is wide
- **THEN** a medium-severity carb-counting Finding is raised with the individual
  meals as its occurrences, and no ratio change is recommended from it

### Requirement: A recommendation moves half the gap and is capped

The system SHALL satisfy the following:

Where a parameter change is recommended at all, it moves halfway from the
programmed value toward the measured target, then is clamped to ±20% of the
programmed value. Half-gap converges without the reversals a full-step chase
produces: the next window re-measures and prices the next half-gap rather than
overshooting. The step is priced once here; ranking never scales it a second
time. Floors on how much evidence a move requires are the safety layer's, read
from there rather than restated.

#### Scenario: A recommendation moves half the gap and is capped

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: Meals that cannot be attributed leave the numeric pool without leaving the record

The system SHALL satisfy the following:

Evidence that cannot carry a numeric claim is demoted, not deleted. A meal or run
whose start carries more than the identifiability floor of reconstructed action
from earlier carb-bearing boluses is contaminated; one whose preceding
insulin-action span could not be reconstructed is unknown, never clean; a bolus
the pump did not finish delivering, and any immediately truncated re-issue of it,
cannot carry a ledger at all. Correction-only prehistory never disqualifies a
meal. Demoted evidence still counts as coverage, still gates, and is still shown
with the reason it is excluded and how many identifiable meals are still needed.

#### Scenario: Meals that cannot be attributed leave the numeric pool without leaving the record

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: The analysis names what it refuses to assert

The system SHALL satisfy the following:

Several silences are deliberate and must survive refactoring:

- **No correction-factor estimate and no correction-factor advice.** No passive
  method identifies ISF under Control-IQ (ADR 564), and Harmonic assigns no
  experiment to identify it.
- **No dynamic COB anywhere.** Carb absorption is a static forward decay from the
  logged amount; re-fitting it from CGM shape would absorb the glucose residual the analysis attributes to insulin.
- **No pooled ratio behind a fabricated denominator.** A run that crosses a block
  boundary may enter numeric pooling only through the joint inverse-ratio fit, which
  assigns each block its carb-share ownership. Effective support remains whole runs
  plus fractional carb-share ownership, with the floor unchanged at eight.
- **No mean of per-meal ratios.** A whole-run pool divides total carbs by total
  insulin; the joint cross-block fit instead pools each run's inverse-ratio
  response against its carb-share ownership. Neither averages meal ratios, which
  would overweight small meals and bias the number high.

#### Scenario: The analysis names what it refuses to assert

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: A candidate I:C estimator is admitted by evidence, never by plausibility

The system SHALL satisfy the following:

No alternative I:C estimator influences a recommendation until it has cleared two
bars, in order. The bars judge a candidate only through the same interface the
engine uses, and read every verdict off engine-stamped block output — state, the
assertion verdict, and the recorded eligibility conditions. A bar that re-derives
an eligibility condition can drift silently away from the engine it is meant to
certify, so it is a defect rather than a convenience.

The shipped ledger is run through both bars as the calibration check. An
incumbent that fails a bar means the bar is wrong.

#### Scenario: A candidate I:C estimator is admitted by evidence, never by plausibility

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: The entry bar recovers known ratios and stays silent on placebo

The system SHALL satisfy the following:

A candidate is run over synthetic meal histories whose correct ratio is known in
advance, and over placebo histories built to carry no ratio signal. It must
recover every known ratio the bar gates on — the block's interval covering the
true value and its point estimate within one display step of it — and it must
produce no finding on any placebo.

Not every known-ratio history gates every estimator. A history whose meal runs
chain across a block boundary gates any candidate that claims to credit them and
stays exploratory for the whole-run reference, which is not built to recover it;
a history dosed at the programmed ratio is placebo-shaped by definition and is
exploratory for everything. An exploratory history is generated and reported, and
decides no admission. When the shipped ledger
does not recover an exploratory history, the engine-stamped reason is recorded
rather than tuned away, because a generator adjusted until it goes green has
stopped being evidence.

Placebo silence is strict: a numeric block whose measured band excludes the
programmed ratio disqualifies the candidate even when the block asserts no move,
because a confident wrong finding is the failure this bar exists to catch. A
finding anywhere in a set outranks vacuity in that set's verdict.

Silence only counts as evidence when the block reached a scoreable state. A
placebo whose block never became numeric with its evidence floor met is reported
vacuous, and vacuous does not pass. A bar run that scored nothing at all fails
rather than reporting a pass, because a green gate that ran zero assertions is
indistinguishable from a gate that was never wired up.

Placebo histories dose meals exactly at the programmed ratio and carry zero-mean,
dose-independent glucose outcome noise at a realistic ISF. Dose jitter and low ISF
are not signal-free: pooling is convex in carbs over insulin, so either turns
zero-mean noise into a biased confident finding. A placebo the shipped ledger
cannot pass is a defect in the placebo, never grounds for loosening the bar.

#### Scenario: The entry bar recovers known ratios and stays silent on placebo

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: The real-data bar measures agreement, not truth, and refuses what it cannot judge

The system SHALL satisfy the following:

On real history a single held ratio offers no contrast, so no held-out score can
establish that one estimator is closer to the truth than another. The real-data
bar instead replays a stable era: a stretch during which one I:C schedule
was programmed and held, and over which the shipped ledger's final pool meets its
evidence floor. A candidate estimating from successive earlier cutoffs must reach
the shipped ledger's own final answer no later than the ledger reaches it, with a
final interval no wider, using strictly more meals. The shipped ledger replayed
against itself is expected to agree trivially, and is exempt from the
more-meals clause.

The analysis path windows event streams at each cutoff but reads the programmed
schedule from the latest snapshot, so a replay must not treat every window as
judgeable. A window is refused, naming the failed precondition, when the snapshot
log does not cover it, when any I:C or ISF schedule change appears from the
window's start through the latest snapshot, or when the shipped ledger's final
block does not meet its evidence floor. The schedule check reads the whole tail
pairwise rather than comparing endpoints, because a change that reverted leaves
the endpoints equal while placing a second regime inside the window. A refusal is
a legitimate outcome that names why, never a score.

#### Scenario: The real-data bar measures agreement, not truth, and refuses what it cannot judge

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: Replay output carries counts, deltas, and verdicts only

The system SHALL satisfy the following:

What a replay renders is counts, deltas, and verdicts. It never renders a meal
row, a glucose value, or a ratio — an estimate is a ratio value. The bar runs
against one person's own history, and anything a gate prints can become public.

The guarantee holds against the candidate as well as the harness: candidate
output produced during replay is suppressed, and a failure is reported by kind
rather than by echoing the data that caused it, so neither a candidate that
prints its arguments nor one that raises carrying them can leak through.

#### Scenario: Replay output carries counts, deltas, and verdicts only

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: The basal analyzer stamps per-night glucose evidence on the night roster

For each night in a basal slot's night roster, the analyzer SHALL stamp, beside
the existing rate facts: `glucose_mean`, the mean of every CGM reading in the
half-open window [slot start, slot end); `glucose_entry` and `glucose_exit`,
the reading nearest each window boundary within the analyzer's staleness cap,
null when none qualifies; and `glucose_trace`, the night's CGM readings from 60
minutes before slot start through slot end as a sparse list of `{t, minute,
bg}` points — `t` the absolute wall-clock timestamp, `minute` relative to slot
start and negative across the lead, the case file's `detail.glucose` fields —
where a lead point before midnight carries the prior date in `t`. Per
slot, the analyzer SHALL stamp `roster_glucose_mean` unconditionally: the mean
of the per-night `glucose_mean` values, each roster night counting once, nights
with a null mean excluded, and null when no night has a mean — an empty roster
included, which SHALL keep serving a complete payload. A roster night without usable in-window CGM SHALL serve null glucose
facts and SHALL remain in the roster. The projection SHALL copy these facts
verbatim, SHALL fail closed when `roster_glucose_mean` is absent from a payload
that carries a night roster, and SHALL derive nothing; no safety verdict,
membership decision, or support floor SHALL change on account of glucose
evidence.

#### Scenario: A night's divergence is readable against the roster norm

- **WHEN** the night-evidence payload serves a slot whose roster nights carry
  in-window glucose means and the slot carries its roster-level mean
- **THEN** each night's mean and the roster norm are in the same units, the
  norm counting every night once

#### Scenario: A gappy night serves a null mean without leaving the roster

- **GIVEN** a roster night whose CGM sits only in the staleness-capped lead,
  with no reading inside the slot window itself
- **WHEN** the analyzer stamps glucose evidence
- **THEN** that night's `glucose_mean` is null and `roster_glucose_mean`
  excludes it
- **AND** `glucose_entry`, `glucose_exit` and `glucose_trace` follow their own
  rules — served where a qualifying reading exists, null or empty where none
  does
- **AND** the night remains in the roster and in every count it appears in
  today

#### Scenario: The last slot of the day reaches midnight

- **GIVEN** a roster night on the 23:30 slot
- **WHEN** the analyzer stamps glucose evidence
- **THEN** the window is [23:30, next-day 00:00): `glucose_mean` covers those
  readings and `glucose_exit` may resolve to the next day's 00:00 reading
- **AND** no slot's window is empty by construction

#### Scenario: The trace is drawable by the shipped trace path

- **WHEN** a roster night carries its CGM trace
- **THEN** the trace is a sparse list of `{t, minute, bg}` points — absolute
  wall-clock `t`, `minute` relative to slot start — spanning from 60 minutes
  before slot start through slot end
- **AND** for the midnight-adjacent slot, lead points carry the prior date in
  `t` rather than an inferred one

### Requirement: The basal analyzer names one reason for every excluded night

For each basal slot the analyzer SHALL stamp `excluded_night_reasons` beside
`excluded_night_count`: an object with exactly six integer keys, always all
present — `before_current_setting`, `below_range_or_suspended`, `above_range`,
`insulin_acting`, `carb_log` and `other` — in which every excluded night (a
source night of the slot absent from the slot's final estimate, the population
`excluded_night_count` counts) is counted exactly once, so the six values sum to
`excluded_night_count`.

An excluded night SHALL count as `before_current_setting` when it has a source
minute before the slot's setting-epoch cut and the slot's estimate did not pool
its pre-cut nights back in. Every other excluded night SHALL take the first of
these that any of its minutes in the slot meets, where its minutes are the
clean-window filter's own minutes in that slot on that night:
`below_range_or_suspended`, when a delivery segment covers the minute at zero rate
or as a manual or algorithm suspension, or the filter's glucose reading is below
the in-range window; `above_range`, when that reading is above the window;
`insulin_acting`, when bolus-only IOB at the Gate DIA is above the bolus-clear
threshold; `carb_log`, when a Carb log exclusion span covers the minute; and
`other`, when no delivery segment covers the minute, an excluded pump event is
within its margin, no glucose reading is within the staleness limit, or the slope
is untrustworthy or not flat. An excluded night none of whose minutes meets any of
these SHALL count as `other`.

Each rule predicate SHALL have one implementation, shared by the clean-window
filter and the reasons. The set of clean minutes, the estimate and its interval,
the night roster, `excluded_night_count`, `directional_support_count`, pooling
decisions, the supported-nights floor, `asserts_move`, statuses, caps and the Harm
signal SHALL be unchanged. The night-evidence projection SHALL copy
`excluded_night_reasons` verbatim, SHALL fail closed when a payload lacks it, and
SHALL derive nothing.

#### Scenario: Six causes land in six reasons and sum to the count

- **GIVEN** sixteen synthetic nights in one slot: three before the slot's setting
  cut, eight steady, one suspended at a low, one high, one under bolus insulin,
  one under a Carb log entry, and one rising steadily inside the range
- **WHEN** the analyzer runs without pooling
- **THEN** `excluded_night_reasons` counts 3 `before_current_setting` and 1 each of
  `below_range_or_suspended`, `above_range`, `insulin_acting`, `carb_log` and
  `other`
- **AND** the six values sum to the slot's `excluded_night_count` of 8

#### Scenario: A low minute outranks a high night

- **GIVEN** the same nights, with one glucose reading below range on the
  otherwise high night
- **WHEN** the analyzer runs
- **THEN** that night counts as `below_range_or_suspended` and `above_range` is 0

#### Scenario: Pooled pre-cut nights leave the setting reason

- **GIVEN** the same nights, with pooling admitting the slot's pre-cut nights
- **WHEN** the analyzer runs with pooling on
- **THEN** `before_current_setting` is 0 and the six values still sum to
  `excluded_night_count`

#### Scenario: The night-evidence payload carries the analyzer's reasons

- **WHEN** the night-evidence endpoint serves a slot
- **THEN** its `excluded_night_reasons` equals the analyzer row's
- **AND** a payload whose analyzer row lacks `excluded_night_reasons` is refused as
  incomplete rather than served without it

### Requirement: The dose-stamped ISF feeds the I:C ledger's glucose-travel term

The system SHALL satisfy the following:

Turning a meal's or a run's glucose travel into insulin units SHALL use the ISF
the pump stamped on its bolus; for a chained run, its first member's. A bolus
with no stamp SHALL use the programmed ISF segment in force at its time of day
in the latest settings snapshot captured at or before it. With neither, the
meal SHALL NOT be converted, and the ledger falls back to its correction-only
form and flags that run as unconfirmed. Harmonic estimates no ISF (ADR 564),
so no conversion has any ISF to read but the stamped or programmed one. Confirmed
and fallback runs centre differently, so whenever any run in a pool has a
readable outcome the estimate is taken from that subpopulation alone rather than
folding a mixture into one number.

#### Scenario: Each meal converts with the ISF stamped on its bolus

- **GIVEN** a synthetic store whose ISF schedule has two segments, with meals in
  each segment whose boluses carry that segment's stamp
- **WHEN** the analysis runs
- **THEN** each run's glucose travel in units is its travel divided by its own
  bolus's stamped ISF

#### Scenario: An unstamped meal converts with the segment in force as of its time

- **GIVEN** a meal bolus with no stamped ISF, after a settings snapshot whose
  schedule programs a segment at the meal's time of day, and a later snapshot
  that programs a different value there
- **WHEN** the analysis runs
- **THEN** the meal converts with the earlier snapshot's segment

#### Scenario: An unstamped meal before every snapshot is not converted

- **GIVEN** a meal bolus with no stamped ISF earlier than every settings snapshot
- **WHEN** the analysis runs
- **THEN** its run carries no glucose travel in units and reads as unconfirmed

#### Scenario: A carb-ratio result does not move with the fasting ISF estimate

- **GIVEN** two synthetic stores with the same meals, stamps, printed lows and
  meal-window basal, which differ only in their fasting nights: in one the
  overnight corrections act, in the other glucose holds flat
- **WHEN** the analysis runs over each store
- **THEN** both serve the same carb-ratio segment rows and blocks, including
  every staging verdict, and every meal with a readable outcome is converted
- **AND** neither result carries an ISF estimate

### Requirement: Harmonic does not estimate the correction factor or advise moving it

The analysis SHALL NOT estimate ISF and SHALL serve no correction-factor
estimate, recommendation, direction or staging verdict (ADR 564). No passive
method identifies ISF under Control-IQ: insulin delivery responds to glucose, so
insulin and glucose movement are confounded. Recurring correction lows are a
habit, owned by the correction habit detectors, and are not a setting signal.
Harmonic SHALL NOT replace the estimate with an experiment it assigns, such as
an engine-assigned basal Trial or a correction challenge. The programmed ISF
and each meal's dose-stamped ISF stay inputs Harmonic reads: the dose-stamped
ISF converts a meal's glucose miss into insulin (ADR 563), and the programmed
ISF is carried, unchanged, in every pump profile Harmonic shows or delivers.

#### Scenario: The analysis serves no ISF estimate

- **GIVEN** any store, including one with many clean fasting nights and
  correction boluses
- **WHEN** the analysis runs
- **THEN** its result carries no `isf` rows, no ISF tuning lever, no ISF settling
  gate and no ISF setting epoch
- **AND** its basal and carb-ratio rows are what they would be with the fasting
  nights removed

#### Scenario: Correction lows stay a habit

- **GIVEN** a window of recurring lows after corrections given over the
  calculator's insulin-on-board credit
- **WHEN** the analysis and the behavioral layer run
- **THEN** the correction habit detectors judge those lows as they did before
- **AND** no correction-factor direction or recommendation is served for them

#### Scenario: The programmed correction factor is still read

- **GIVEN** a meal bolus stamped with an ISF and a programmed ISF schedule
- **WHEN** the carb-ratio ledger converts that meal and the deliverable profile
  is built
- **THEN** the meal converts with its stamp, and the profile carries the
  programmed ISF unchanged

### Requirement: Every I:C estimate carries an interval, and a wide interval blocks assertion

The system SHALL satisfy the following:

Estimates ship as a point value, an 80% percentile-bootstrap interval, and the
sample size behind them; thin data surfaces as a wide interval and a visible `n`,
never as a blank. The resampling unit is the correlated cluster, not the raw
observation — whole meal runs for I:C — so same-night steps
and same-run meals cannot read as independent evidence. An estimate is *wide*
when its half-width exceeds a quarter of the point value, when fewer than three
observations back it, or when a clustered estimate rests on fewer than two
clusters. A wide estimate still displays; it simply cannot support a move.

#### Scenario: Many meals, one run

- **GIVEN** several meals that all belong to a single closed meal run
- **WHEN** the I:C interval is computed
- **THEN** the run is resampled as one cluster, so its meals cannot read as
  independent evidence

### Requirement: A carb-ratio block publishes why each run counts and what its ledger held

The system SHALL satisfy the following:

Every run on a block's published roster carries one pool reason from a closed set
— counted whole, counted by carb share, directional-only, prior-meal action not
separable, dosed under an earlier ratio or an uncurrent chain, no outcome read —
chosen by the fit that built the pool, together with its side of the programmed
ratio, the ledger terms that produced its ratio (member boluses, post-meal
corrections by provenance, the acted Control-IQ basal delta, the glucose-travel
insulin and attributed rescue carbs), which of its members were dosed in the
block's hours, the weight the fit gave it, how it ended against where it started
(lower, flat or higher, by a flat band published once on the block), and whether
it ended after a later meal outside the block's hours. The block publishes its
whole-run count, its fractional carb-share ownership and their effective sum; the
side's direction beside its side counts; how its counted runs ended, with an
unread count for the counted runs that have no outcome read and so no end (a block
pooling the no-outcome fallback counts every run there); a
carb-share-weighted pooled balance sheet whose quotient is published beside, and
labelled distinctly from, the fitted estimate; its asserted direction; and its
recommendation with the analyzer's own rule stated in words — half the gap from
the programmed ratio toward the estimate, capped when the step cap bound it,
rounded to the pump's step. A block that asserts no move publishes no
recommended value, no rule sentence and no direction: the analyzer's own
recommendation is unchanged, but a hold serves nothing a consumer could draw as a
move. No consumer reconstructs a reason, a side, an end, a weight, a term or a
count from the estimate, the bounds or the run identity.

#### Scenario: A lone meal whose outcome read falls in a CGM gap

- **GIVEN** N synthetic runs through the shipped estimator, one of them a lone meal
  with no CGM at its outcome read
- **WHEN** the block's roster is published
- **THEN** that run's pool reason is "no outcome read", it is not in the pool, and
  it is not marked directional-only

#### Scenario: A run's published ratio is its published terms' quotient

- **GIVEN** any published pooled run
- **WHEN** its ledger terms are summed as the meal-run ledger defines them
- **THEN** carbs covered over that sum equals the run's published ratio

#### Scenario: Each counted run's weight is its own

- **GIVEN** N synthetic runs through the shipped estimator
- **WHEN** the block's roster is published
- **THEN** each counted run's published fit weight equals the weight the fit gave
  that same run, and the fit's runs are exactly the counted runs

### Requirement: A carb-ratio block publishes the lows its harm arm attributes

The system SHALL satisfy the following:

The block's harm arm publishes its listed lows, gate, nudge, day count and
seriousness, and each low's run, its group (on a counted run, on a run not
counted, or after a bolus that is not one of these meals), its minutes after its
bolus and that bolus's carbs; the harm row adds the group counts and their total,
the median, least and greatest minutes after the bolus over exactly those lows,
and one sentence on how the lows on counted runs bear on the move. For each meal
dosed in the block's hours the block publishes the minutes to the run's next
bolus (a bolus under thirty minutes later is the same meal and is skipped) and
whether the meal is on a counted run. No route reads a meal's own glucose over
its post-meal window or tallies those readings (ADR 547). The surface prints every
sentence verbatim and composes none.

#### Scenario: A pooled chain prints a low

- **GIVEN** a manufactured block whose pooled chain rises above the band after its
  block-hours meal and later prints a low attributed to that meal
- **WHEN** the block's evidence is published
- **THEN** its harm evidence lists the low on a counted run with its minutes after
  its bolus, and its group total counts it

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
