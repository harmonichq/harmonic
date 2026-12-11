# Behavioral layer

## Purpose

The behavioral layer detects *actionable patterns* — habits and mistakes the user can change — distinct from *settings parameters* (basal, ISF, I:C, target). A behavioral pattern is a decision point in how someone uses their pump (when they bolus, how they treat lows, how they respond to highs), while settings parameters are configuration values the pump enforces automatically. The layer segments the timeline into episodes, attributes each to a single cause from a closed taxonomy, and surfaces ranked patterns so a user sees their most-impactful behavioral opportunities.

## Requirements

### Requirement: Patterns are detected by instance classifiers that judge one behavior at a time.

The system SHALL satisfy the following:

Each behavioral classifier (late bolus, missed meal, carb undercount, etc.) is a pure function that inspects *one concrete occurrence* — "is this meal bolus late?" — and returns a judgment, a one-line reason, and an honesty tier. The scenario engine layers these instance verdicts into episodes and groups episodes by lever into lever patterns. Without an admitted sequence candidate it attributes each episode to its earliest actionable driver; sequence competition uses the observed-impact rule below. A single dinner that trips several classifiers becomes one attributed episode, with losing explanations retained as evidence rather than separate attributed counts.

#### Scenario: Patterns are detected by instance classifiers that judge one behavior at a time.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

For an episode with an admitted High-carb sequence or Repeat eating candidate,
the shared evaluation SHALL retain every matched explanation and select the largest
candidate observed impact under the following requirements instead of the earliest
driver. Without such a candidate, the existing attribution rule SHALL remain.

### Requirement: A pattern asserts only when enough evidence backs it.

The system SHALL satisfy the following:

Before a detector can assert a behavioral lever in an episode, three gates must open: the behavior must produce a matched verdict (not just a near-miss), the verdict must rest on sufficiently firm evidence (observed, not inferred from absence), and the downstream lever must clear its own eligibility bar. Eight silence reasons name why an instance did *not* assert — insufficient data, no trigger, under threshold, an upstream cause already explains it, a high baseline, an earlier bolus owns the rise, an announced meal owns a low's rebound, or the outcome never arrived in time. The silence reason is machine-readable; the human detail still carries the numbers. When an episode finds no assertable lever, it generates no pattern contribution and produces a silence reason instead.

#### Scenario: A pattern asserts only when enough evidence backs it.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: Behavioral and settings levers rank on a single 0–100 Priority axis.

The system SHALL satisfy the following:

Both flavors compose Priority identically as `100 · √(impact · recurrence)`, a geometric mean where one weak factor drags the score low. Behavioral impact is the hypo-weighted effect size of the bad outcome (0–1 range); settings impact is insulin-unit currency — basal and I:C changes priced through a shared soft-saturation curve so a 0.3 U/day move reads the same impact whether it moves basal or the carb ratio. Recurrence is a Wilson lower bound that fuses "how often" and "how sure" into one unified confidence-adjusted rate, measured over each lever's own exposure denominator (meals for meal levers, lows for low levers, correction pairs for stacking, etc.). Because behavioral and settings impact live on the same axis without a hard ceiling, a strong recurring habit can outrank a thin setting change.

#### Scenario: Behavioral and settings levers rank on a single 0–100 Priority axis.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: Exposure and Cause are different lists; the layer names both.

The system SHALL satisfy the following:

Exposure is the outcome family an episode lands in — "all meals," "all lows," "all correction pairs," "all highs" — paired to each lever by its nature (a meal lever like carb undercount exposes against meals; a low lever like over-treated low exposes against lows). A Pattern groups episodes by their attributed Lever and scores against that lever's recurrence population, which the evidence-population policy below owns and which is the same as its Exposure family for every lever but one. Cause is an internal construct for attribution — the early driver logic that picks the one lever each episode will carry — but a Cause is never surfaced as something a user changes. The recommendation always flows from the attributed Lever, never from the internal cause reasoning.

#### Scenario: Exposure and Cause are different lists; the layer names both.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: One policy owns each lever's complete evidence populations.

The system SHALL satisfy the following:

A single backend policy declares, per behavioral lever, the population its
recurrence is denominated on and the noun that names it, the population its event
comparison baselines against and that population's served name, the
occurrence-to-comparison anchor and comparison window, whether the comparison
crosses populations, and the lever's unique-occurrence identity. Recurrence and
comparison are distinct concepts and the policy keeps them distinct; for ordinary
levers both derive from the same Exposure opportunities.

A lever's recurrence population is therefore a policy-owned concept rather than
its Exposure family. "Meal bolus fell short" recurs over completed meals — meals (a
first carb bolus plus its same-meal top-ups, ADR 470) with at least one member
whose completion is Completed, insulin above zero and carbs at or above the anchor
minimum — because its claim is about a meal dose, not about the high that
followed. Only such a meal can implicate it, so its attributed count is a subset
of its denominator by construction rather than by a clamp, and several highs
implicating one meal count once at the pattern gate, in the occurrence list, in
the attributed count and in ranking, represented by their worst episode.

"Missed / unannounced meal" is the only lever whose comparison crosses
populations: it recurs over highs and compares against completed carb-bolus
meals. Every other lever compares within its own population, and the three
ordinary meal levers name theirs "other meal opportunities" because that
population admits every meal, cancelled and insulin-free boluses included.

The served case file publishes the recurrence population's noun and the
cross-population flag, so no consumer infers either from a lever's name.

#### Scenario: One policy owns each lever's complete evidence populations.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

#### Scenario: A split meal is one completed meal

- **GIVEN** a synthetic store with a 45 g completed meal bolus and a 20 g completed
  top-up ten minutes later
- **WHEN** Meal bolus fell short's recurrence population and the completed
  carb-bolus comparison population are built
- **THEN** each holds one meal for the pair, identified by the first bolus

### Requirement: One canonical opportunity population owns every Finding case file.

The system SHALL satisfy the following:

The layer builds identity-bearing opportunities for the four declared Exposure
families: meals, sub-70 runs, adjacent correction pairs, and >250 runs. A meal
opportunity is one meal: a first carb bolus at or over the meal floor plus every
later one within the 30-minute same-meal grace measured from it, never chained,
identified by its first bolus and carrying every member (ADR 470). Exposure
counts and Finding case files consume those same opportunity objects. Every
attributed Lever instance must associate with one opportunity in the population
its policy declares; a caused-low split associates its rebound High back to the source Low.
If an attribution cannot be associated without inventing membership, that Finding
is withheld rather than published as inspectable.

A case-file population owns its denominator, attributed count, verdict counts,
complete Occurrence roster, clock membership, selection, and event projection.
Clock membership uses the Finding-relative outcome time, including the linked
rebound time for a caused Low. Event alignment publishes matched, nearly-matched,
and named comparison populations from the same prepared case file; it never
substitutes the broader Explore feed. Correction-cluster and High projections use
this same contract without changing classifier thresholds or support floors.

For an eligible Low, one projection-facing rebound judgment owns the guarded
scan, tiered firing bar, and 20 mg/dL near floor used by both Findings and Event
comparison. A fired rebound is matched; a rebound inside the near band is under
threshold; an observed rebound below the near floor is no trigger; and an absent
guarded peak is insufficient data. Findings maps that judgment row-relatively to
fired, near miss, clean or no data, with a competing attributed Lever producing
outranked. The case file preserves its five Finding verdict counts independently
from its three-population event comparison. The comparison names the matched,
nearly-matched and comparison counts and the count of roster Occurrences outside
the comparison, without recasting the Finding verdict account. Outside the
comparison counts the roster Occurrences in none of the three cohorts and is always
served, zero included. When the comparison is drawn from the case file's own
population, the three cohorts partition the roster: matched, nearly matched and
comparison add up to the denominator and nothing is outside the comparison. Only a
cross-population comparison can leave roster Occurrences outside it; there matched,
nearly matched and outside the comparison add up to the denominator. The case file
serves no count that repeats a cohort under another name.

A substantial announced meal owns an eligible Low's rebound when its carb-tagged
bolus falls inclusively between ten minutes before the nadir and the nadir. The
shared judgment then returns the calm `owned_by_announced_meal` non-match before
the rebound can split into a separate Over-treated-low moment. The canonical
sub-70 Low remains in the case population as a clean comparison, including when a
prompt confirms low treatment. A meal before that interval does not suppress the
judgment, while a meal after the nadir retains its existing role as the guarded
scan boundary. This ownership rule does not suppress meal-owned levers or
independently evidenced correction levers.

#### Scenario: One canonical opportunity population owns every Finding case file.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

#### Scenario: A same-population comparison leaves nothing outside it

- **GIVEN** a Pattern case file over six synthetic meals: three claimed, one near
  miss, one with no data and one calm
- **WHEN** its event projection is served
- **THEN** matched, nearly matched and comparison add up to six
- **AND** the served count outside the comparison is zero, although the no-data
  meal is one of the comparison cohort's members

#### Scenario: A cross-population comparison counts the Highs in no cohort

- **GIVEN** a Missed / unannounced meal case file over six synthetic Highs, two
  attributed and one near miss, compared against announced meals
- **WHEN** its event projection is served
- **THEN** the served count outside the comparison is three
- **AND** matched, nearly matched and outside the comparison add up to six, while
  the announced-meal comparison count stands apart from that total

#### Scenario: A same-meal top-up is not a second meal

- **GIVEN** a synthetic store of fourteen days, each with a 45 g meal bolus and a
  20 g top-up ten minutes later, run through the real exposure and scenario
  producers
- **WHEN** the meals family and Highs after meals are served
- **THEN** the meals family holds fourteen occurrences, each at its first bolus
  with 65 g
- **AND** a top-up at exactly thirty minutes joins its meal, while one at
  thirty-five minutes stays a separate meal

### Requirement: The layer refuses to assert on insufficient evidence and surfaces why.

The system SHALL satisfy the following:

No judgment fires without a verdict grounded in data — either observed (a hard fact from the feed, like a bolus of 10 U) or inferred (shape-derived and hedged, like "likely rescue carbs, but we didn't see them"). A classifier never returns "this might maybe be late" — it returns matched=false with the specific silence reason (insufficient data / no trigger / under threshold / upstream cause / prior high baseline / owned by prior bolus / owned by announced meal / horizon expired / stayed in range). When enough clean windows exist to measure a pattern's rate via Wilson bounds, the bounds are wide enough to name the uncertainty honestly; when data is too thin, the pattern collapses behind an expander so no single rate gets fabricated from noise.

#### Scenario: The layer refuses to assert on insufficient evidence and surfaces why.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

#### Scenario: The silence taxonomy is closed at nine

- **WHEN** the Guide catalog is served
- **THEN** it lists exactly the nine silence reasons, stayed in range among them,
  each with its label, tier and body

### Requirement: Event alignment windows are per exposure family

Every Finding case file's event projection SHALL align on its policy's
per-family window, in minutes relative to the anchor: meals (−60, +300), lows
(−60, +120), correction clusters (−120, +180), highs (−150, +300). The served
`window_min` SHALL equal that window and every served cohort trace SHALL cover
no minute outside it. 

#### Scenario: A low's comparison opens one hour before the nadir

- **WHEN** a case file is prepared for a lows-family Lever with event alignment
- **THEN** its `window_min` is [-60, 120]
- **AND** no cohort trace carries a minute outside that window

#### Scenario: A correction cluster's comparison opens two hours before the pair

- **WHEN** a case file is prepared for the correction-stacking Lever with event alignment
- **THEN** its `window_min` is [-120, 180]

#### Scenario: Meals and highs are unchanged

- **WHEN** a case file is prepared for a meals-family or highs-family Lever
- **THEN** its `window_min` is [-60, 300] or [-150, 300] respectively

### Requirement: Sequence competition prices observed impact before ownership

The behavioral evaluator SHALL compute candidate observed impact before ownership,
using the existing hypo-weighted severity and normalization on bounded episodes and
the mean over unique occurrence representatives. A multi-episode sequence SHALL use
its worst member as representative. The evaluation SHALL freeze outcome geometry
before comparing candidates, retaining the existing splits, rebound terminal and
non-overlap rules. A sequence SHALL associate through the clinically significant
CGM outcome witness in its selected half-open report interval, not by nearby trigger
time or an invented meal. Missing witness SHALL withhold that association.

Contested episodes SHALL select the largest unrounded candidate impact. Repeat
eating SHALL win exact ties with High-carb sequence; other exact ties SHALL retain
the existing chronological classifier order. Candidate matches and their prices
SHALL remain inspectable after losing. Model-view outranked state and findings'
row-relative fired criterion SHALL retain their distinct meanings.

Only winning episodes SHALL contribute attributed counts. Several winning episodes
from one sequence SHALL count once for that lever. Published impact SHALL retain
the candidate price used for comparison; recurrence SHALL use the existing Wilson
lower bound on winning unique occurrences over eligible opportunities, and Priority
SHALL use the shared formula. No iterative repricing from winners or additive
counting of overlapping 4-hour/6-hour windows SHALL occur. Price SHALL describe
observed burden, never expected benefit or an inferred dose.

#### Scenario: Observed impact reverses the winner
- **GIVEN** synthetic populations with a supported sequence candidate and an existing matched explanation on one episode
- **WHEN** their independently observed candidate impacts are ordered in either direction
- **THEN** the larger-impact candidate owns the contested episode in both configurations
- **AND** both matches remain inspectable while only the winner receives its attributed count

#### Scenario: Ownership does not change its own price
- **GIVEN** several contested episodes and a multi-episode sequence
- **WHEN** the public evaluation constructs its lever patterns
- **THEN** published contender impact equals its pre-ownership price
- **AND** k does not exceed n, sequence identity is counted once, and bounded owned episodes do not double-charge outcome time

#### Scenario: Uncontested legacy attribution remains stable
- **GIVEN** no admitted sequence candidate in an episode
- **WHEN** Scenario, tally and model-view consume the evaluation
- **THEN** they preserve the existing ownership and occurrence identity for that episode

### Requirement: Sequence findings are served coherently through existing finding interfaces

The two closed behavioral levers SHALL produce server-priced lever findings and
sequence case evidence through the existing findings and preparation interfaces.
They SHALL be habit members nested under Highs after meals, not new outcome
Patterns and not members of its rate_levers. Their own producer floors and habit
admission rules SHALL govern admission without pooling support. Each SHALL retain
its sequence denominator and Priority. Highs after meals SHALL retain its meals
denominator and the union of identities from its existing rate levers.
Scenario, exposure, model-view, outcome counts and case files SHALL consume the same
evaluation rather than recompute ownership. Full-source-window prices SHALL remain
stable under a drawn clock window; scoped membership SHALL read the served outcome
witness. Finding, report and chart SHALL belong to one analysis generation and
retain the existing stale-generation retry behavior. Both levers SHALL remain
outside Plan, tuning schedules and safety-path judgment.

Each new occurrence SHALL serve `outcome_minute` from its evaluated CGM witness.
The Python window-membership reader and its JS mirror SHALL prefer that field to
static outcome-kind lookup; the new closed-set marker `sequence` SHALL require an
explicit witness and SHALL NOT fall back to the trigger when it is missing.
Legacy occurrences SHALL retain their existing membership behavior. New lever
metadata SHALL use Meals display affinity with a custom `sequences` recurrence
population; this SHALL NOT charge sequence counts to a legacy Exposure clean-rate
account. Neither new lever SHALL enter the CLI outcomes trend's behavior roster
(`summarize_trend` `behaviors`).
Legacy levers SHALL retain their existing rollup mechanism using final winning counts.

#### Scenario: Analyzer output reaches a scoped finding
- **GIVEN** sufficient synthetic sequences evaluated through the public analyzer interface
- **WHEN** the corresponding outcome witness falls inside a clock window while its trigger is outside
- **THEN** the finding includes the winning occurrence in that window with the source-window Priority
- **AND** its sequence identity and counts agree across the served interfaces

#### Scenario: A new behavioral finding cannot stage
- **GIVEN** either new lever is supported and ranked first
- **WHEN** its finding, catalog metadata and Plan inputs are inspected
- **THEN** there is no pump-setting mapping, staged item, schedule move or safety assertion from it

#### Scenario: Opposite-direction witnesses share the served membership rule
- **GIVEN** supported synthetic sequence occurrences with both low and high outcome witnesses inside a drawn window and their triggers outside
- **WHEN** Python findings and its JS mirror decide membership
- **THEN** both directions belong to the witness window
- **AND** removing a required sequence witness withholds membership instead of using the trigger

#### Scenario: Sequence counts do not masquerade as meal clean-rate counts
- **GIVEN** a sequence owns several episodes while legacy levers retain other winning occurrences
- **WHEN** clean-rate accounts and the CLI outcomes trend's behavior roster (`summarize_trend` `behaviors`) are produced
- **THEN** sequence counts enter neither the legacy Exposure accounts nor a new behavior-roster row
- **AND** legacy winners keep their existing rollup mechanism without converting the noun sequences to an Exposure

### Requirement: Habit associations preserve bounded episode ownership

The exposures producer SHALL associate a sequence habit member only with emitted
meal opportunities covered by its winning bounded episode. It SHALL NOT derive
targets from sequence membership, citations, nearby boluses or a chart mark.
Additive member_associations SHALL remain distinct from rate claims. Each episode
SHALL have one owner. A supported winner with no covered meal SHALL remain an
admissible habit finding without fabricating a Pattern occurrence or meal claim.
Whole-day claimed_by SHALL include served habit members and rate-lever subjects
without duplicates, preserving existing rate-only claims. Scoped queries SHALL
construct and serve a scoped Pattern population without inventing orphan
claimed_by relations. The existing nested painter, Pattern copy keys and
highs/meals chips SHALL remain.

For a named or drawn clock window, Pattern rows, membership, claimed count,
denominator, verdict counts, selected occurrence, evidence roster and rate inputs
SHALL derive from one producer-owned outcome-window population. The frontend
SHALL NOT derive membership, denominator, readiness, rate, attribution or other
clinical policy from a whole-day result. This does not prohibit viewport/chart
presentation of an already served population.

Membership SHALL use the family producer's outcome rule while preserving the
occurrence identity and full bounded episode context. For an attributed
over-treated-low Low opportunity, scope membership SHALL use its same-episode
High landing; the Low remains its exposure identity. An unattributed Low remains
a denominator opportunity under its existing rule and is not excluded merely
because it has no rebound. The producer's existing missing/thin representation
SHALL remain intact; this change SHALL NOT invent a status enum.

#### Scenario: A supported episode covers no meal opportunity

- **GIVEN** a supported sequence winner whose bounded episode covers no emitted
  meal opportunity
- **WHEN** findings and Pattern case evidence are prepared
- **THEN** the sequence cause remains nested under Highs after meals with its own
  sequence counts
- **AND** no Pattern meal occurrence, member association or rate claim is
  fabricated

#### Scenario: Covered meals are evidence without an added rate claim

- **GIVEN** a winning sequence episode covering emitted meal opportunities
- **WHEN** the parent case file is prepared
- **THEN** member_associations identify only those covered opportunities
- **AND** the parent rate and claiming-member tags retain only their existing
  rate-lever meaning

#### Scenario: A selected outcome window owns Pattern membership

- **GIVEN** synthetic opportunities with antecedents and outcomes on opposite
  sides of named, drawn, or circular half-open clock boundaries
- **WHEN** scoped Findings and a Pattern case file are served
- **THEN** every Pattern count, denominator, roster and selected occurrence uses
  the producer-owned outcome-window population
- **AND** an included outcome retains its full contributing episode evidence

#### Scenario: A rebound landing scopes a Low identity without dropping another Low

- **GIVEN** an attributed over-treated-low with a Low at 15:00 and same-episode
  rebound High at 19:00, plus an unattributed Low at 20:00
- **WHEN** the Evening and Afternoon Pattern populations are served
- **THEN** the attributed Low identity belongs to Evening rather than Afternoon
- **AND** the unattributed Low remains a denominator opportunity under its
  existing outcome rule

### Requirement: An over-treated low's fired rebound owns every High it reaches

When an eligible Low's over-treated-low judgment fires, that Low SHALL own every
real CGM High run that begins after its nadir and at or before its guarded rebound
terminal, whether the High shares the Low's Episode or falls in a later one. A #155
synthesized rebound High-moment SHALL own through its own span, from the crash
nadir to the guarded terminal. A Low whose judgment does not fire owns nothing:
under its bar, owned by an announced meal, or refuted by a `no` answer. A High run
that begins after the terminal SHALL be judged on its own. Ownership SHALL be read
from the shared evaluation's own fired judgment, and no consumer SHALL re-judge it.
Ownership SHALL be span membership: the evaluation SHALL record every owned High,
whatever its own classifiers return.

An owned High SHALL attribute neither Missed / unannounced meal nor Meal bolus fell
short, and SHALL contribute no candidate or impact price to either. Only an
outcome of either classifier that would otherwise match or be priced SHALL become a
non-match with silence reason `upstream_cause`, whose detail names the owning
Low's nadir value and time. Every non-matching exit SHALL keep its own reason and
detail. These include too little data (`insufficient_data`), a flat or slow rise,
a digestion tail or no counted meal bolus (`no_trigger`), no correction following
(`horizon_expired`), and the context gate's own verdict. Both classifiers SHALL judge the context gate under the scenario
configuration they were given.

The owning Episode's scored span SHALL reach the later of its guarded terminal and
the end of every High run it owns. It SHALL never reach past the guarded scan's
meal-bolus stop, the next substantial carb-tagged meal bolus after the nadir. It
SHALL still stop at the next Episode that bears a Lever. An owned High SHALL NOT count toward the highs "no cause detected"
total, even when its own Episode draws no Lever. It SHALL remain a non-driver
Occurrence with no attributed Lever. No staging predicate, cap, support floor,
segmentation rule, gate lookback, rebound horizon or rebound bar SHALL change.

#### Scenario: A slow rebound that splits off is not a missed meal

- **GIVEN** a synthetic window in which, on several days, a sub-70 Low rebounds
  with no bolus into a High that crosses 250 mg/dL more than 90 minutes after the
  Low run ends and before the guarded terminal
- **WHEN** the shared evaluation runs
- **THEN** each rebound is attributed Over-treated low exactly once
- **AND** no Episode attributes Missed / unannounced meal or Meal bolus fell short
  to the High, whose own Episode is silent with `upstream_cause`

#### Scenario: A slow approach to the High is still owned

- **GIVEN** a Low whose rebound climbs fast, then creeps across 250 mg/dL too slowly
  to count as a rise, more than 90 minutes after the Low run ends
- **WHEN** the shared evaluation runs and the exposures producer tallies highs
- **THEN** the High's verdicts keep `no_trigger`
- **AND** the High is recorded as owned and is not counted as uncaused

#### Scenario: A near-low rebound inside its own Episode is not a missed-meal candidate

- **GIVEN** a 72 mg/dL nadir that rebounds into a High inside the same Episode
- **WHEN** the shared evaluation runs
- **THEN** the Episode keeps Over-treated low
- **AND** no missed-meal match, candidate or impact price remains for that High

#### Scenario: A High beyond the rebound is still judged on its own

- **GIVEN** a Low whose rebound settles in range before a later unbolused rise, and
  a continuous climb that first crosses 250 mg/dL after the 180-minute horizon
- **WHEN** the shared evaluation runs
- **THEN** each of those Highs still attributes Missed / unannounced meal

#### Scenario: The rebound's out-of-range time counts on the Low's Episode

- **GIVEN** a split-off owned High in an Episode that draws no Lever
- **WHEN** the Over-treated-low Episode is scored
- **THEN** its span reaches the later of the guarded terminal and the owned High
  run's end
- **AND** a later Episode that bears a Lever still bounds it
- **AND** a substantial meal bolused during the owned High ends the span no later
  than that bolus

#### Scenario: An owned High is explained, not uncaused

- **GIVEN** a window whose only High is owned by an over-treated Low and sits in an
  Episode that draws no Lever
- **WHEN** the exposures producer tallies the highs family
- **THEN** that High is not counted as uncaused and carries no attributed Lever

### Requirement: Each event cohort names the verdict-band state it holds

Every event cohort of a case file SHALL serve the verdict-band state it holds
exactly, or none. A matched cohort drawn from the Occurrences whose verdict is
`fired` SHALL name `fired`; a nearly-matched cohort SHALL name `near_miss`; a
comparison cohort, and a matched cohort limited to the attributed Occurrences of a
cross-population comparison, SHALL name none. When a cohort names a state, every
member's verdict SHALL be that state and the cohort's count SHALL equal the verdict
count for that state. Every event cohort SHALL also serve the list of band states
it holds, in the band's order (`fired`, `near_miss`, `clean`, `outranked`,
`no_data`): the one state it names, when it names one; for the comparison cohort
of a case file whose comparison is drawn from its own population, the distinct
verdicts of its members; and an empty list otherwise. The comparison cohort's
count SHALL then equal the sum of the verdict counts of the states it lists. The
cohort names, memberships and counts SHALL stay as served today.

#### Scenario: Matched is Meets criteria on a same-population case file

- **GIVEN** a synthetic Highs after meals case file with three Meets criteria and
  one Borderline meal
- **WHEN** its event projection is served
- **THEN** the Matched cohort names `fired` and holds three, the Nearly matched
  cohort names `near_miss` and holds one, and the comparison cohort names none

#### Scenario: Missed meal's Matched cohort names no band state

- **GIVEN** a synthetic Missed / unannounced meal case file
- **WHEN** its event projection is served
- **THEN** its attributed Matched cohort names none and its Nearly matched cohort
  names `near_miss`
- **AND** its Matched and comparison cohorts list no band states, and its Nearly
  matched cohort lists `near_miss`

#### Scenario: The comparison cohort lists the states it holds

- **GIVEN** a synthetic Highs after meals case file over one Meets criteria meal,
  one calm meal and one no-data meal
- **WHEN** its event projection is served
- **THEN** the Matched cohort lists `fired`, the Nearly matched cohort lists
  `near_miss`, and the comparison cohort names no single state and lists `clean`
  and `no_data`, holding two

### Requirement: A folded cause serves its count on its Pattern's population

The Pattern producer SHALL own one rule that credits each of a Pattern's claimed
Occurrences to exactly one rate lever: the first, in the Pattern's rate-lever order,
whose claims include it. The Pattern's count, a Pattern case file's per-meal
member, and a folded cause's credited count SHALL all come from that one rule over
the same window population. The findings projection SHALL serve fold sentences on
every row it folds under a Pattern. Under a Pattern that serves a count sentence, a
rate-lever cause's fold sentences SHALL lead with its credited count on the
Pattern's denominator and noun, marked as the Pattern's scope, followed by its
count sentences on any other family, marked as outside the Pattern's count, in
served order. A cause that is not one of the Pattern's rate levers SHALL serve all
its count sentences marked as outside the Pattern's count. When the Pattern serves
no count sentence, because it has no admission route or its counts are under
review, every fold sentence of every cause folded under it SHALL be marked outside
the Pattern's count and no credited count SHALL be served. Under a Pattern that
serves a count sentence, the credited counts of its folded causes SHALL add up to
the Pattern's count. A Pattern that shows no shares is exempt from that add-up:
Overnight lows with no insulin on board takes its count from harm-band nights, has
no rate levers and folds no cause. The cause's count sentences and appearances, the
Pattern's count and denominator, and the Pattern roster the projection publishes
SHALL be unchanged.

#### Scenario: A cause counted in another family still counts on the Pattern

- **GIVEN** the synthetic case where Lows after correcting highs counts 2 of 2 lows
  and its one cause, Correction stacking, appears only in correction clusters
- **WHEN** the findings projection is read for the whole day
- **THEN** Correction stacking's fold sentences lead with 2 of 2 lows in the
  Pattern's scope and follow with its correction-cluster count outside the
  Pattern's count
- **AND** its count sentences, the Pattern's count and the published roster are
  unchanged

#### Scenario: Two causes add up to the Pattern

- **GIVEN** the synthetic case where Highs after meals counts 3 of 6 meals with
  Carb undercount and Late bolus folded beneath it
- **WHEN** the findings projection is read for the whole day
- **THEN** the two causes' credited counts are on 6 meals and add up to 3

#### Scenario: A meal two causes claim is credited once

- **GIVEN** a synthetic Pattern population where one meal is claimed by two rate
  levers
- **WHEN** the Pattern's count, its case file and its folded causes are read
- **THEN** the meal is credited to the first of the two in the rate-lever order,
  the case file names that lever as its member, and the credited counts still add
  up to the Pattern's count

#### Scenario: A Pattern that serves no count credits no share

- **GIVEN** the synthetic projection fixture's whole-day window, where Lows after
  correcting highs has no admission route (1 of 5 lows, no count sentence) and folds
  Correction on active insulin and Correction stacking
- **WHEN** the findings projection is read for that window
- **THEN** every fold sentence of both causes is marked outside the Pattern's count
- **AND** none is in the Pattern's scope

#### Scenario: A Sequence habit is outside the Pattern's count

- **GIVEN** a synthetic Highs after meals Pattern with a Sequence habit folded
  beneath it
- **WHEN** the findings projection is read
- **THEN** every fold sentence of the Sequence habit is marked outside the
  Pattern's count

### Requirement: A Pattern case file's outranked meals stay outside its claimed count

A Pattern case file SHALL count as claimed exactly the Occurrences one of the
Pattern's rate levers claims, and SHALL give each of them the `fired` verdict. An
Occurrence that a member habit matched without such a claim, or whose episode
another lever drove, SHALL keep the `outranked` verdict and SHALL count among the
Occurrences not attributed to the Pattern: not attributed SHALL equal the
denominator minus claimed, which is the sum of the outranked, near-miss, no-data and
clean counts.

#### Scenario: Outranked meals are not attributed to the Pattern

- **GIVEN** a synthetic Highs after meals case file with one claimed meal, one
  meal where Late bolus matched although the meal did not drive its episode, and
  one meal Meal over-delivery drove
- **WHEN** the case file is served
- **THEN** claimed is one and equals the `fired` count
- **AND** both other meals read `outranked` and are counted in the denominator minus
  claimed

### Requirement: Case-file Occurrences serve the facts their anchor has

Every anchor object a Finding case file serves, in single-habit and Pattern case
files alike, SHALL carry its anchor bolus's delivered dose and carbs beside its
anchor glucose: a meal serves its members' summed dose and carbs, a correction
cluster serves its second correction's dose, and a low, a high and a detected
rise-onset anchor serve neither, as explicit nulls. A meal Occurrence SHALL also
serve one outcome reading taken from the Post-meal arc of its first bolus: the
Arc peak when the case file judges a high outcome, the Arc nadir when it judges a
low outcome, each with the reading's time and its minutes after the bolus. The arc
SHALL be computed by the existing Outcomes trend arc implementation over the
readings the analyzer judged, truncated at the next meal's first bolus, so a
same-meal top-up never cuts it, and SHALL serve no
outcome when that arc half has no reading or its nadir window does not qualify. No
meal or correction-cluster Occurrence SHALL serve an anchor glucose, and no
episode-level reading SHALL stand in for the arc. The exposure feed SHALL serve
each exposure Occurrence's anchor bolus dose and carbs, copied from the analyzer's
anchor, so a Pattern roster carries them without matching a bolus by time.
Verdicts, verdict counts, cohorts, denominators and claims SHALL be unchanged, and
eating-sequence case files SHALL be unchanged.

#### Scenario: Meal rows carry the meal and its peak

- **GIVEN** a synthetic store with N completed carb boluses and CGM after each,
  run through the real analyzer, exposure builder and case-file preparation
- **WHEN** a meal-family case file that judges a high outcome is read, from a
  single habit and from a Highs after meals Pattern
- **THEN** every row serves its bolus's dose and carbs and a null anchor glucose
- **AND** a row whose arc has a reading serves the Arc peak with its time and
  minutes after the bolus, equal to the Outcomes trend arc for that meal
- **AND** the verdict counts and claims equal those served before the change

#### Scenario: A low-outcome meal case file reads the nadir

- **GIVEN** the same store
- **WHEN** the Meal over-delivery case file is read
- **THEN** each row whose arc nadir qualifies serves the Arc nadir, never the
  peak, and a row whose nadir window does not qualify serves no outcome

#### Scenario: Correction clusters serve their dose

- **GIVEN** a synthetic store with adjacent user corrections
- **WHEN** the Correction stacking case file is read
- **THEN** every row serves its second correction's dose, null carbs, a null
  anchor glucose and no outcome

#### Scenario: A rise-onset anchor carries explicit nulls

- **GIVEN** a Missed / unannounced meal case file with an attributed High
- **WHEN** its event projection and that Occurrence's selection are read
- **THEN** the row's comparison anchor and the selected detail's anchor serve
  null dose and null carbs

#### Scenario: A split meal's row reads its peak through the top-up

- **GIVEN** a synthetic store of fourteen days, each with a 45 g meal bolus, a 20 g
  top-up ten minutes later and a rise to 360
- **WHEN** the Highs after meals case file is read
- **THEN** it serves fourteen rows, each with 65 g and the Arc peak of 360 read
  past the top-up

### Requirement: A selected case-file Occurrence serves why it was judged

A selected Occurrence's case-file detail SHALL serve a reason built from the claim
account and verdict states its roster row was built from, and SHALL never disagree
with the row's served verdict. The reason's cause SHALL be present exactly when
the row is claimed in the case file's claim account and SHALL name the claimant:
the case lever for a claimed single-habit row, the served member habit for a
claimed Pattern row. It SHALL carry the claimant's title and the attributed
narrative text the analyzer published for that claim, or an empty text when the
claimant did not drive the Occurrence's episode. The reason SHALL carry one habit
entry per habit the roster judged for the row with exactly the verdict the roster
assigned: a single-habit row's one entry carries the row's verdict; a Pattern
row's entries carry each habit's row-relative state, mapped from fired to
outranked on an unclaimed row as the roster maps it, with the claimant's entry
fired on a claimed row. Each entry SHALL carry the classifier's recorded sentence
at that anchor only when that recorded verdict reads as the entry's verdict (or
as fired for an entry an unclaimed Pattern row maps to outranked), and a null
sentence otherwise. On a claimed row, the claimant's entry SHALL carry a null
sentence when its recorded sentence is the cause's text, so the reason serves that
sentence once, as the cause's text. A correction cluster SHALL be judged by its
Correction stacking verdict. The Missed / unannounced meal comparison's
announced-meal detail SHALL serve its bolus's dose and carbs, its Arc peak, and a
reason with no cause and no habit entries.

#### Scenario: A meal claimed by Meal bolus short inside a Pattern

- **GIVEN** analyzer output in which Meal bolus short claims a meal that belongs
  to a chartable Highs after meals Pattern roster
- **WHEN** that Occurrence is selected in the Pattern case file
- **THEN** its reason names the Meal bolus short cause, with the exposure text
  only when Meal bolus short drove that meal's episode and an empty text otherwise
- **AND** its habit entries carry the Pattern's per-habit states and no sentence
  that reads otherwise

#### Scenario: Every reason agrees with its row

- **GIVEN** single-habit and Pattern case files prepared from analyzer output
- **WHEN** every Occurrence of each is selected
- **THEN** a cause is present exactly on claimed rows and names the claimant
- **AND** a single-habit row's verdict equals its one entry's verdict, an
  unclaimed Pattern row's verdict is its highest-precedence entry or clean when it
  has none, and a claimed row is fired
- **AND** every served sentence's recorded verdict reads as its entry's verdict

#### Scenario: A claimed row serves its sentence once

- **GIVEN** analyzer output in which a claimant's recorded sentence at the claimed
  anchor is also its attributed narrative, as for Carb undercount, Over-treated
  low, Correction on active insulin, Correction stacking and Missed / unannounced
  meal
- **WHEN** a claimed Occurrence is selected in a single-habit case file and in a
  Pattern case file
- **THEN** the cause carries that sentence as its text
- **AND** the claimant's habit entry carries a null sentence, and no habit entry's
  sentence equals the cause's text

### Requirement: The findings projection serves each count-bearing row's count sentences

The findings projection SHALL serve count sentences in the form
`n of d noun outcome`, each with its count, denominator, noun and outcome words
served as their own values alongside the whole sentence. A Pattern row that
carries a count and a denominator SHALL serve exactly one, its outcome words
keyed by the Pattern's own served key. A Cause row SHALL serve one per family
appearance it already serves, in the served appearance order and never merged
into a total, each outcome keyed by the Cause's own lever together with that
appearance's family. The outcome words SHALL come from one closed table owned by
the projection. Two Patterns or two Causes that share a family SHALL be able to
serve different outcomes. A Pattern key, or a lever-and-family pair the
projection can emit, that has no entry SHALL fail the projection's tests rather
than serve a sentence without an outcome. A row whose counts are under review,
or that carries no denominator, SHALL serve no count sentence and SHALL keep its
existing served status words. Each sentence SHALL use the same count, denominator
and noun the row already serves, window-local where the row's counts are. No
staging, tier, rank, verdict or priority value, and no served `headline`, SHALL
change.

#### Scenario: A cause row serves its outcome per appearance

- **GIVEN** a synthetic store whose window holds a Cause row appearing in two
  families
- **WHEN** the findings projection is read for that window
- **THEN** the row serves two count sentences in appearance order, each with the
  count, denominator and noun of its own appearance, followed by that lever's
  outcome words for that family
- **AND** the row's tier, rank, priority, register and headline are unchanged

#### Scenario: Opposite outcomes in one family stay apart

- **GIVEN** the projection's closed sets of Pattern keys and of lever-and-family
  pairs
- **WHEN** the outcome table is compared with those sets
- **THEN** every member has exactly one entry, the two Patterns counted in meals
  serve different outcome words, and the fixture-only browser mirror answers the
  same sentences window for window

### Requirement: A Carb-log prompt asks about eating only at a rise no over-treated low owns

The Carb-log prompt queue SHALL raise no "did you eat here?" prompt for a High
that the shared evaluation records as owned by an over-treated low's rebound,
whatever the missed-meal classifier returns for it. The queue SHALL read that
ownership from the shared evaluation walk over the queue's own window, under the
same scenario configuration and the same low-prompt answers the Scenario
evaluation reads, including their endpoint rule. It SHALL NOT judge a low, a
rebound or ownership itself. A High that no low owns SHALL be judged exactly as
before. Every sub-70 low SHALL keep its own "did you treat this low?" prompt. A
low refuted by a `no` answer owns nothing, so its rebound High SHALL be judged on
its own. When an eating-sequence candidate wins an Episode and the shared
evaluation rebuilds that Episode's attribution, the rebuilt attribution SHALL keep
the Episode's owned Highs, as it keeps the Episode's anchor verdicts. No detector,
staging predicate, cap, support floor, segmentation rule, rebound horizon, bar or
meal stop, or context-gate default SHALL change.

#### Scenario: A slow rebound after a sub-70 low raises only the low's prompt

- **GIVEN** a synthetic day on which a sub-70 low rebounds, with no bolus, into a
  High whose 250 mg/dL crossing comes more than 90 minutes after the nadir
- **WHEN** the prompt queue derives its candidates
- **THEN** it raises one "did you treat this low?" prompt at the nadir
- **AND** it raises no "did you eat here?" prompt for the High

#### Scenario: A near-low's rebound raises no prompt

- **GIVEN** a 72 mg/dL nadir that rebounds into a High, within 90 minutes of the
  nadir or later
- **WHEN** the prompt queue derives its candidates
- **THEN** it raises no prompt for the near-low or for the High

#### Scenario: A refuted low's rebound High is asked about

- **GIVEN** the slow rebound above and a `no` answer to its low's prompt that was
  recorded by the queue's endpoint
- **WHEN** the prompt queue derives its candidates
- **THEN** it raises a "did you eat here?" prompt at the High's onset

#### Scenario: A sequence-won Episode keeps its ownership record

- **GIVEN** a synthetic week in which a High-carb sequence finding is supported and
  its candidate wins the Episode of a High that an over-treated near-low owns
- **WHEN** the shared evaluation runs and the prompt queue derives its candidates
- **THEN** that Episode's attribution still records the High as owned
- **AND** the queue raises no "did you eat here?" prompt for it

#### Scenario: A rise beyond the rebound is still asked about

- **GIVEN** a sub-70 low whose rebound settles in range before a later unbolused
  rise crosses 250 mg/dL
- **WHEN** the prompt queue derives its candidates
- **THEN** it raises a "did you eat here?" prompt at that rise's onset

### Requirement: Every classifier judges the context gate under its scenario configuration

Every behavioral classifier that consults the shared context gate SHALL judge it
under the scenario configuration it was given, never under the gate's defaults,
so a changed gate low line or lookback reaches its verdict. This includes late
bolus and carb undercount.

#### Scenario: A configured gate moves the late-bolus and carb-undercount verdicts

- **GIVEN** a from-flat pre-bolus rise whose only low reading sits outside the
  default gate but inside a configured lookback or under a configured low line
- **WHEN** the late-bolus or carb-undercount classifier judges the meal under that
  configuration
- **THEN** the context gate explains the rise and the classifier does not match,
  with silence reason `upstream_cause`
- **AND** under the default configuration the same meal still matches

### Requirement: Every reader-facing definition of upstream cause names both of its sources

The Guide's silence article, served from the catalog, and the Glossary's Quiet
entry SHALL define upstream cause (the Quiet stretch's "explained" count) by both
of its sources: an observable recent low or defensive suspend that explains the
move, and the rebound of an over-treated low that owns the rise. Neither SHALL
describe it as the context gate alone. No label, evidence tier, order or other
entry of either SHALL change.

#### Scenario: The catalog serves both sources

- **WHEN** the catalog is read
- **THEN** its `upstream_cause` silence reason's body names a recent low or
  defensive suspend and an over-treated low's rebound

#### Scenario: The Glossary's Quiet entry names both sources

- **WHEN** the Glossary's Episode Log group is read
- **THEN** the Quiet entry's "explained" count names a recent low or defensive
  suspend and an over-treated low's rebound

### Requirement: A Pattern case file judges only the habit members in its rate family

A Pattern case file SHALL judge each roster row, and each selected Occurrence's
reason, by exactly the Pattern's habit members whose lever's rate family is the
Pattern's own rate family, where a lever's rate family is its evidence-population
policy's closed recurrence account. A member outside that family — a Sequence
habit, which has no rate family, or Correction stacking, which is counted over
correction clusters, under Lows after correcting highs — SHALL contribute no state
to a row's verdict and no habit entry to a reason, while it MAY still claim a row as
one of the Pattern's rate levers and be named as that row's cause. The fixture-only
Pattern case-file mirror the browser gates read SHALL apply the same rule, reading
each lever's rate family from a table its fixture generator freezes from that same
policy, and SHALL be held to the Python case producer by that producer's frozen
answers for rosters that admit an out-of-family member.

#### Scenario: An out-of-family member is judged by neither side

- **GIVEN** the browser-gate inputs with one added scenario Pattern for Correction
  stacking, whose real roster then carries `habit:correction_stacking` under Lows
  after correcting highs, and likewise one for High-carb sequence under Highs after
  meals
- **WHEN** the Python case producer and the fixture-only mirror each serve that
  Pattern's clock case, whole and selected at its first Occurrence
- **THEN** both serve the same verdict counts and the same verdict and member for
  every row, in order
- **AND** both selected reasons carry habit entries for in-family levers only —
  Correction on active insulin; Carb undercount and Late bolus — and are equal

#### Scenario: The mirror's family table is the policy's

- **GIVEN** the committed event-comparison capture
- **WHEN** its lever rate-family table is regenerated from the evidence-population
  policy
- **THEN** it carries one entry per Lever, equal to that Lever's rate family or
  null, and its drift check fails when the committed table differs

### Requirement: Manufactured browser-gate rows carry only shapes their producer can serve

Every exposure Occurrence the Diagnose workstation fixture generator manufactures
SHALL carry only what the real exposure feed can serve for its family: the anchor
kind and label the episode view serves for that family (low · Low, meal · Meal
bolus, high · High, correction · Correction); exactly the classifier verdicts the
attribution step judges at that anchor kind (a low: Over-treated low and Correction
on active insulin; a meal: Carb undercount, Late bolus and Meal over-delivery; a
high: Missed / unannounced meal and Meal bolus fell short; a correction: Correction
stacking, and only as its episode's stacking dose or last correction); each silence
reason from the closed silence-reason set; a claim only by a lever the attribution
step can drive from that anchor kind, so a correction row is claimed by Correction
stacking and never by Correction on active insulin, which only a low drives; on a
claimed row, its claiming lever's verdict matched, with that verdict's sentence as
the row's cause text, and every other judged classifier unmatched; on an unclaimed
row, every judged classifier unmatched and no cause text; and on a High, an anchor
glucose at or above the high-anchor threshold. A manufactured case-file member its
lever claims SHALL carry its recorded sentence as its cause text, as the producer's
attribution does. The event-comparison capture's comparison rows SHALL judge at each
anchor only the classifiers the attribution step judges at that anchor kind. Each
row's identity, time, date, dose, carbs, worst reading and state SHALL be
unchanged, and so SHALL the Pattern roster. The findings projection SHALL move only
as the unchanged projection reads these rows: the claimed rows' verdict bands, and
the rows, appearances, chips, counts and sentences the correction rows' Correction
stacking claim moves, each recorded in the change's design.

#### Scenario: Every manufactured row is a servable shape

- **GIVEN** the committed workstation payload
- **WHEN** each of its exposure Occurrences is read
- **THEN** its kind, label and judged classifier set are its family's
- **AND** no verdict names a classifier that is not a Lever or a silence reason
  outside the closed set
- **AND** a claimed row's claiming lever is one its anchor kind can drive, and that
  lever's verdict reads matched with its detail equal to the row's text
- **AND** a High's anchor glucose reaches the high-anchor threshold

#### Scenario: The projection moves only as the rows require

- **GIVEN** the workstation payload before and after its rows took these shapes
- **WHEN** the findings projection is served in the whole day and every browser
  window
- **THEN** the Pattern roster, and every row other than Late bolus, Missed /
  unannounced meal, Over-treated low, Correction on active insulin and Correction
  stacking, keep their membership, order, sentences and headline
- **AND** in the whole day Late bolus reads 2 fired where it read 2 outranked,
  Missed / unannounced meal 3 fired where it read 3 outranked, and Over-treated low
  15 fired and 3 outranked where it read 18 and 0
- **AND** in the whole day Correction on active insulin appears in lows only, with
  3 episodes, 3 fired and 15 outranked, and a Correction stacking row follows it,
  showing up in 2 of 2 correction clusters

#### Scenario: A claimed meal's cause reads as its own lever

- **GIVEN** the Highs after meals clock case the projection fixture freezes
- **WHEN** its claimed meal is selected
- **THEN** its anchor kind is meal and its cause text is the Late bolus sentence

### Requirement: The browser-gate findings mirror serves the server's scoped Pattern list or fails

For every scoped window the browser gates request of the fixture findings mirror,
the gates SHALL supply the server's own Pattern roster for that window and the
server's own Pattern case files for each Pattern the server charts there, frozen by
the projection fixture generator from the same browser inputs as the whole-day
roster. The mirror SHALL then serve the server's Pattern rows, folded causes, counts
and chip counts for that window, and the fixture Pattern case-file mirror SHALL
answer those Patterns' scoped case files exactly as frozen. A scoped request for a
window with no frozen roster, a scoped Pattern case file that is not frozen, or a
selection inside a scoped Pattern case file SHALL fail naming what is missing,
never answer from the whole day or with no Patterns.

#### Scenario: A scoped browser window carries the server's Patterns

- **GIVEN** the browser-gate payload and the 00:00–06:00, 02:15–04:45 and
  12:00–18:00 windows
- **WHEN** the mirror projects each window through the browser population
- **THEN** its Pattern rows, folded causes, counts and chip counts equal the
  server's for that window
- **AND** each scoped Pattern row's prepared header carries the frozen scoped case
  file's summary and verdict counts

#### Scenario: Any other scoped request fails by name

- **GIVEN** the browser-gate payload
- **WHEN** the mirror is asked for an unfrozen window, or the Pattern mirror for an
  unfrozen scoped case file or a scoped selection
- **THEN** each request fails with an error naming the missing window or coordinate

### Requirement: The browser-gate test desk projects the server's own inputs

The browser gates SHALL project their findings queue from the same inputs the
frozen Pattern rosters are built from: the analysis with its tuning levers, the
scenarios, the analysis generation, and the payload's exposures without
alteration. The fixture findings mirror's answer SHALL then equal the server's
projection of those inputs byte for byte, row order included, in the whole day and
in each frozen scoped window, and the desk suite's analysis and scenarios reads
SHALL serve those same frozen inputs.

#### Scenario: The test desk's queue is the server's, in order

- **GIVEN** the browser-gate payload and the frozen browser inputs
- **WHEN** the mirror projects the whole day and each frozen scoped window through
  the browser population
- **THEN** each answer equals the server's frozen projection of the same inputs
  byte for byte, row order included
- **AND** in the whole day Basal 07:00 (basal:420-450), Over-treated low, Late bolus and Correction
  on active insulin carry their server prices (39, 28, 18 and 20), and the queue
  leads with Basal 07:00 (basal:420-450), then Over-treated low, then the Patterns

### Requirement: A scoped window serves a Pattern when its outcomes land in it

For a named or drawn clock window, the scoped Pattern roster SHALL carry, and the
findings projection SHALL serve as a row, exactly the `remain_pattern` Patterns
whose outcomes land in that window. An Exposure-family Pattern lands there when
its outcome-anchored count in the window is above zero, whether or not it is
admitted. The harm-band Pattern, "Overnight lows with no insulin on board", lands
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
- **THEN** it serves every whole-day Pattern row whose n is above zero, Lows
  after meals and Lows after correcting highs among them
- **AND** every rate-lever cause row carries the same `claimed_by` as in the
  whole day, and every `claimed_by` names a served Pattern row

### Requirement: The findings queue serves one urgency ranking

The findings projection SHALL present the one urgency ranking without giving a
Priority two ranked positions. A Pattern served with admission route
`setting_staging` SHALL carry `anchored_by`, the id of the first served, priced,
asserting row of its setting's parameter in queue order (for the harm-band
Pattern, only such a row whose span starts inside the 00:00–06:00 band, the rule
that admits it), and SHALL
sort directly after that row, its claimed causes directly after it. With no such
row served it SHALL carry no anchor. Its Priority SHALL remain the Pattern producer's.

The served tiers SHALL be bands of the ranking: the leading run of priced,
top-level asserting rows is `next_in_line`, every later priced top-level row is
`worth_a_look`, an anchored Pattern takes its anchor's tier, a claimed cause keeps
`worth_a_look` when priced, and every unpriced row is `noted`. Among unpriced
ranked rows, asserting rows SHALL sort before findings.

Each row SHALL carry `rank_note`: "Ranked with its setting" on an anchored
Pattern; "Ranked on all N days", N the analysis window, on a priced top-level
Pattern or Cause row in a scoped window; null otherwise. No Priority, Priority
input, Pattern price, support floor, staging predicate or cap SHALL change.

#### Scenario: A Pattern admitted through its setting shares its setting's position

- **GIVEN** the findings-fixture projection's whole day
- **WHEN** the queue is published
- **THEN** Highs after meals and Lows after meals carry `anchored_by` "ic:720" and
  follow it, and the overnight-lows Pattern carries `anchored_by` "basal:30-90"
  and follows it, each with `rank_note` "Ranked with its setting"
- **AND** every top-level `next_in_line` row precedes every top-level
  `worth_a_look` row

#### Scenario: A scoped window says the rank is taken from all 30 days

- **GIVEN** the findings-fixture projection's 14:00–21:00 window
- **WHEN** the queue is published
- **THEN** `finding:over_treated_low` carries `rank_note` "Ranked on all 30 days"
- **AND** no setting row carries a `rank_note`

#### Scenario: A setting-admitted Pattern whose setting is outside the window ranks alone

- **GIVEN** the findings-fixture projection's 06:00–11:00 window, which serves
  no asserting carb-ratio row
- **WHEN** the queue is published
- **THEN** Highs after meals carries no anchor and `rank_note` "Ranked on all 30
  days"

#### Scenario: The overnight Pattern sits beneath the basal run that admitted it

- **GIVEN** the findings-fixture inputs with 00:30–01:30 quiet and a supported
  basal raise over 05:30–06:30, which starts inside the band and crosses 06:00
- **WHEN** the whole-day queue is published
- **THEN** the overnight-lows Pattern carries `anchored_by` "basal:330-390" and
  `rank_note` "Ranked with its setting"

#### Scenario: The overnight Pattern never anchors beneath a daytime basal row

- **GIVEN** the findings-fixture inputs with 05:30 quiet and a supported 06:30
  basal raise
- **WHEN** the findings projection publishes 05:00–08:00
- **THEN** the overnight-lows Pattern carries no anchor and `rank_note` "Ranked
  on all 30 days"

#### Scenario: An asserting row that cannot stage sorts before the unranked findings

- **GIVEN** the findings-fixture inputs with the direction-only
  correction-factor weaken and no Pattern roster, so two unpriced causes with one
  episode each are top-level rows
- **WHEN** the whole-day queue is published
- **THEN** the correction-factor row, unpriced, sorts before both causes

### Requirement: A meal is its first carb bolus plus its same-meal top-ups

Every meal counter SHALL read one meal-identity rule. A carb bolus at or over the
meal floor (`anchor_meal_min_carbs`) that is not already a member opens a meal, and
every later such bolus at most `carb_undercount_same_meal_grace_min` (30 minutes)
after that first bolus joins it; the grace is measured from the first bolus and
never chained, and a bolus exactly at the grace is a member. Carb-free boluses and
carb boluses under the floor are never members. A meal's anchor time and identity
SHALL be its first bolus's, so a one-bolus meal's identity does not move. Its
judged carbs SHALL be the sum over its members the pump completed (or over every
member when none completed), its dose the sum of every member's delivered insulin,
and its carb ratio the first member's stamp. The meal opportunities, the completed
carb-bolus population, the meal classifiers, Meal over-delivery's suspend
ownership, Meal bolus short's implicated meal, the Post-meal arc's meal set and
truncation, the Trial and watched-change meal cohorts, the follow-up comparison and
the time-of-day meal count SHALL all read it, and no other module SHALL
re-implement it. Eating windows, the workstation's pooled 12 g meal track and the
carb-ratio analyzer's meal and run ledgers SHALL be unchanged.

#### Scenario: Two halves of one meal are judged as one meal

- **GIVEN** a synthetic store of fourteen days, each with a 45 g / 4.5 U meal
  bolus, a 20 g / 2 U top-up ten minutes later and a rise to a peak of 210
- **WHEN** the real exposure, scenario and Pattern producers run
- **THEN** Highs after meals serves 0 of 14 and no meal occurrence lists Carb
  undercount, as it does for the same meal dosed once as 65 g / 6.5 U

#### Scenario: A cancelled leg and its re-issue count their carbs once

- **GIVEN** a cancelled 45 g carb leg that delivered part of its dose and a
  completed 45 g re-issue two minutes later
- **WHEN** they are grouped into meals
- **THEN** they form one meal with 45 g and the insulin both delivered

#### Scenario: Meal over-delivery's suspend belongs to the meal

- **GIVEN** a split meal followed by a Control-IQ suspend and a near-low
- **WHEN** the scenario producers run
- **THEN** Lows after meals holds one meal opportunity for it, and Meal
  over-delivery judges the suspend for that meal, never for its top-up

### Requirement: Late bolus claims a meal only when it ran above the range line

Late bolus SHALL match a meal only when, after its pre-bolus slope, context gate,
prior-carb-bolus and start-level checks would match, the meal's Arc peak is above
the 180 mg/dL range line. The Arc peak SHALL be the one peak definition the
Post-meal arc uses: the highest CGM reading in (first bolus, first bolus + 3 h],
cut at the next meal's first bolus, computed by the one shared implementation. A
peak at or under the line SHALL return the calm silence reason `stayed_in_range`
(tier Observed), which reads clean and never near miss; a peak window with no
reading SHALL return `insufficient_data`. Highs after meals' count, the Late bolus
Finding, its Cause row's count sentence and its advice SHALL all read that one
verdict, and no frontend gate SHALL re-derive it.

#### Scenario: Meals that stayed in range are not claimed

- **GIVEN** a synthetic 30-day store of fourteen meals that climb 2 mg/dL/min to
  160 at the bolus, read 165 once and fall, with no low, suspend or earlier carb
  bolus
- **WHEN** the real exposure and Pattern producers run
- **THEN** Highs after meals serves 0 of 14 and no meal occurrence lists Late bolus
- **AND** the same climb with a post-bolus peak of 240 still fires Late bolus on
  every meal and counts toward the Pattern

#### Scenario: A claimed row prints the peak its verdict judged

- **GIVEN** a synthetic store whose meals carry a top-up inside the same-meal grace
- **WHEN** a meal-family case file that judges a high outcome is read
- **THEN** every fired row serves an Arc peak above the range line, the same
  reading its verdict judged

### Requirement: Carb undercount converts a meal's rise with that meal's dose-stamped ISF

The system SHALL satisfy the following:

The carb-undercount classifier turns a meal's rise into the insulin it implies
by dividing it by an ISF. That ISF SHALL be the one stamped on the meal's first
bolus; without a stamp, the programmed ISF segment in force at its time of day
in the latest settings snapshot captured at or before it; with neither, the
meal SHALL be left unjudged. Harmonic estimates no ISF (ADR 564), and no reader
of the scenario engine SHALL supply one.

#### Scenario: A carb undercount is judged with its own segment's ISF

- **GIVEN** a synthetic store whose ISF schedule has two segments, and a meal
  whose rise is a carb undercount at its own segment's stamped ISF but not at
  the other segment's
- **WHEN** the scenario engine attributes the meal
- **THEN** it is attributed to carb undercount

#### Scenario: Attribution does not move with the fasting ISF estimate

- **GIVEN** two synthetic stores that differ only in their fasting nights: in
  one the overnight corrections act, in the other glucose holds flat
- **WHEN** the scenario engine runs over each
- **THEN** both serve the same carb-undercount attribution

### Requirement: A Pattern serves its causes largest harm first

Each claimed Occurrence in the exposures feed SHALL serve, for every lever that
claims it, the severity of the episode that lever's claim came from: the
hypo-weighted time outside range the scenario engine scores for that episode,
the largest when one lever claims it from more than one episode. The Pattern
producer SHALL own one rule that orders a Pattern's causes, its rate levers with
a share, by the summed severity of the Occurrences credited to each, largest
first, ties in rate-lever order. Crediting SHALL be unchanged: each claimed
Occurrence is still credited to the first rate lever, in rate-lever order, that
claims it, and only the served order moves. The findings projection SHALL serve
a Pattern's shares in that order wherever it serves them: on the row of a habit
the Pattern is served as, and on every Pattern row that serves a count
sentence, in the same entry shape. A Pattern row that serves no count sentence
SHALL serve no shares. Every served share SHALL say whether its cause is
`pinnable`: one of the Pattern's pinnable habit members, decided by the one
predicate the Focus endpoint admits a sent lever by, and nothing else. The
Pattern case file's per-cause traces SHALL come in
the same order, from the same rule over the same window population.

#### Scenario: A Pattern served as its habit serves its causes by severity

- **GIVEN** the `pattern-correction-collapse` QA case, where Lows after
  correcting highs is served as Correction on active insulin, credited two lows,
  while Correction stacking, first in rate-lever order, is credited one
- **WHEN** the findings projection is read for the whole day
- **THEN** the habit row's served shares are Correction on active insulin (2)
  then Correction stacking (1)
- **AND** Correction on active insulin is `pinnable` and Correction stacking,
  credited but no member of the Pattern, is not

#### Scenario: A meal Pattern serves its causes on its own row

- **GIVEN** the `pattern-meal-two-causes` QA case, where Highs after meals keeps
  its row with Carb undercount credited four meals of milder rises and Late
  bolus three of longer highs
- **WHEN** the findings projection is read for the whole day
- **THEN** the Pattern row serves its shares as Late bolus (3) then Carb
  undercount (4), adding up to the Pattern's count of 7, both `pinnable`
- **AND** the Pattern's count, denominator and published roster are unchanged

#### Scenario: A doubly claimed meal is still credited in roster order

- **GIVEN** a synthetic Pattern population where one meal is claimed by both
  rate levers and the second lever's claims are the more severe
- **WHEN** the shares are read
- **THEN** that meal counts once, to the first lever in rate-lever order, and
  only that lever's claim severity sums into its place in the order

### Requirement: A Pattern case file serves each cause's own trace

Every Pattern case file SHALL serve, beside its pooled trace, one trace per
cause, in the served cause order, each naming its cause's subject. A cause's
trace SHALL draw that cause's credited Occurrences exactly as the Pattern's own
episodes are drawn: the same start and minutes, the same bins, the same
ten-minute lead, and its episodes' readings when it draws eight or fewer. Every
cause SHALL be drawn against the Pattern's one Typical, which is not served
again. A cause's trace SHALL draw no Occurrence credited to another cause, and
the causes' traces together SHALL draw the anchors the Pattern's trace draws.

#### Scenario: Each meal cause is drawn from its own meals

- **GIVEN** the `pattern-meal-two-causes` QA case
- **WHEN** its Highs after meals case file is read
- **THEN** it serves Late bolus's trace then Carb undercount's, drawing that
  cause's three and four meals at their boluses with each meal's readings
- **AND** the occurrences each trace draws are the occurrences whose member is
  that cause, and Typical is the Pattern's one

#### Scenario: Each correction cause is drawn from the doses its lows followed

- **GIVEN** the `pattern-correction-collapse` QA case
- **WHEN** its Lows after correcting highs case file is read
- **THEN** Correction on active insulin's trace starts at the two 20:00
  corrections its lows followed and Correction stacking's at the one 14:40
  stacking dose, in that order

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
