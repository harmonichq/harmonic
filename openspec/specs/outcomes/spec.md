# Outcomes

## Purpose

The outcomes layer surfaces two stories side by side: *how the user is doing right now* (the glycemic panel and clean rates over a selected flat window) and *whether a recent setting or behavior change is working* (a watched Trial or Focus, and trend series showing pre-change and post-change. It is independent of Harmonic's own analysis; it reads the glycemic data and the scenario engine's own lever attribution to show observed glycemic quality and whether changes are tracking in the right direction.

## Requirements

### Requirement: Outcome summary reports glycemic metrics and derived clean rates over a single flat window.

The system SHALL satisfy the following:

The summary is one snapshot over a user-selected window (14, 30, or 90 days) — not a trend, not indexed to prior windows. It reports two layers. *Metrics* are the 2019 consensus glycemic panel: Time in Range (70–180 mg/dL), Time Below Range at two levels (<70 and <54), Time Above Range at two levels (>180 and >250), mean glucose, GMI (A1c-analog), and coefficient of variation. The panel is honest about data quality: when coverage falls below the consensus gate (≥14 days AND ≥70% CGM active), it computes over the *real* span and labels the shortfall as "12 days @ 61%" rather than fabricating a representative number. *Clean rates* are derived "wins" — the fraction of each behavioral exposure (meals, lows, correction clusters, highs) that drew *no* negative lever attribution, inverse to the pattern rates. Clean rates carry Wilson confidence intervals so a thin meal count surfaces a wide range instead of a false precision.

#### Scenario: Outcome summary reports glycemic metrics and derived clean rates over a single flat window.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: Watching a change means auto-detecting a Trial or pinning a Focus, moving through phases until resolution.

The system SHALL satisfy the following:

A **Trial** is a pump-programmable setting (basal slot, ISF, I:C, target, or whole-profile) the user has changed and the system auto-detects from the settings reads or the dense feed. A change the settings reads show (an active-profile switch, or an in-place edit of the active profile) is a Trial whether or not a Plan proposed it, because a change made on the pump is authoritative (ADR 500). A detected pump change ends any open Trial outside its own Edit as `superseded` and any active Focus as `trial_preempted`, and becomes the active Trial. A **Focus** is a behavioral lever the user pins by hand. Both enter a *Maturing* phase while post-change data accrues, then *complete* and are ready to judge. The app enforces exactly one active watched change: a Trial takes precedence, and launching one mid-Focus preempts and drops the Focus (the drop is real — the user re-pins if the intent still holds). Resolution happens when the Trial completes post-data accrual or when the user resolves the Focus manually.

#### Scenario: Watching a change means auto-detecting a Trial or pinning a Focus, moving through phases until resolution.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: Verdict availability is gated on data accrual, not model sufficiency.

The system SHALL satisfy the following:

A Trial is *Maturing* while the target metric's post-change **data-day** accrual is incomplete — not calendar days, but actual data days. An I:C trial (target = post-meal arc) matures on meal days; a TIR trial on CGM days. A meal-less stretch keeps the Trial maturing rather than prematurely trusting a delta the data cannot support. The Trial requires a **fixed 14 data days**, independent of any trend or analysis window a caller selects. Maturity accrues only within the Trial's own period, which ends 14 days after the change when its 14 data days are in by then, otherwise at the close of the date its 14th data day lands, otherwise at the end of its 28-day watch window. Data landing after that period cannot complete it, and every surface reads the same count for the same change. Once the required data days are observed, the Trial moves to *complete* and is ready for a before/after read — the verdict that the change helped (or didn't) can only be formed then. A Trial that reaches the end of its watch window short of them takes the ending that window records. A Focus has no data gate; its adherence is tracked by re-running the same behavioral detector that raised the lever, and its outcome reads off the existing clean-rate series.

#### Scenario: Verdict availability is gated on data accrual, not model sufficiency.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

#### Scenario: A sparse Trial keeps counting past its fourteenth day

- **GIVEN** a block-bound carb ratio Trial with in-block meals on nine dates in the
  14 days after its change and on five more dates after them
- **WHEN** the roster is read after the last of those dates
- **THEN** the Trial is complete with `days_elapsed` 14
- **AND** its Trial period ends at the close of the date of its 14th data day, and a
  later meal feeds neither its count nor its evidence

#### Scenario: A Trial counts nothing past its watch window

- **GIVEN** a retained Trial short of 14 data days with a meal after the change plus
  28 days
- **WHEN** the roster is read after that meal
- **THEN** the meal is not counted and the Trial period ends at the change plus 28 days

### Requirement: Trend series show rolling-window glycemic and behavioral movement, with documented uncertainty bounds.

The system SHALL satisfy the following:

The trend is a sequence of equal-width windows (index-aligned oldest to newest) tiling the full selected span. It is `summarize_trend`'s payload, rendered by the CLI's `outcomes-trend` command; `/api/outcomes/trend` serves none of these series, only the watched change. For each window, the payload carries one row per glycemic metric (TIR, TBR, post-meal arc peak/nadir) and one per behavioral exposure (clean rate of meals, lows, etc.). A reader may see that "pre-bolusing improved by 2 meals" or "overnight lows trended down" — the relative direction and the series shape. What a reader *cannot* infer: that the absolute glycemic target is now "good" (no baseline to compare against), or that a setting change *caused* the observed movement (correlation, not causation). The app stamps this limitation explicitly: "Observed movement does not establish that the setting caused it."

#### Scenario: Trend series show rolling-window glycemic and behavioral movement, with documented uncertainty bounds.

- **WHEN** the capability evaluates the behavior described by this requirement
- **THEN** the stated behavior applies

### Requirement: Every retained change record ends by one rule

At every reconcile, after recording the changes it newly detects, the system
SHALL evaluate every retained Trial record whose saved ending carries no kind.
It SHALL evaluate them oldest detected change first, then by record id,
including the admission frontier record. For each record the system SHALL
record the first of these that applies:

- `reverted`, effective at the detector's reversal of the record's change;
- `superseded`, effective at the earliest change the reconcile detects that is
  strictly later than the record's change, is not in the record's own Edit, and
  is earlier than the end of its watch window, which is the change plus 28 days;
- `expired_unreviewed`, effective at the end of the watch window, once the
  reconcile's data instant has reached it.

An Edit is the existing grouping of retained records that landed within a day
of each other, as read over the retained records of the reconcile that records
the ending. The rule SHALL read it from that one grouping and SHALL NOT add
another. A later regrouping SHALL NOT change a saved ending. A record meeting none of these SHALL stay open. The rule SHALL NOT replace a
saved ending, reopen an ended record, promote a record to the watch, move the
admission frontier, change a Focus preemption, or change a recorded Plan's
receipt or verdict. It SHALL NOT add an ending kind or an open state. An ending's
recorded time SHALL be the reconcile's time.

#### Scenario: Changes older than the watch window all end on one reconcile

- **GIVEN** a synthetic store with four detected correction-factor changes, each
  more than 28 days after the one before, and no retained record yet
- **WHEN** it is reconciled once through the public reconcile path
- **THEN** each of the four records ends `expired_unreviewed`, effective 28 days
  after its own change
- **AND** no retained record is left without an ending

#### Scenario: A later change inside the window supersedes an older record

- **GIVEN** two detected carb-ratio changes nine days apart, both first recorded
  by one reconcile after both windows have passed
- **WHEN** the reconcile runs
- **THEN** the older record ends `superseded`, effective at the later change's
  detected time
- **AND** the later record ends `expired_unreviewed` at the end of its own window

#### Scenario: A later change of another setting supersedes too

- **GIVEN** a detected correction-factor change and a detected carb-ratio change
  ten days later, both first recorded by one reconcile
- **WHEN** the reconcile runs
- **THEN** the correction-factor record ends `superseded`, effective at the
  carb-ratio change's detected time, as the live watch does

#### Scenario: A multi-slot edit's records never supersede each other

- **GIVEN** a detected basal edit that moves the 01:00 and 03:00 slots on one
  day, and a detected change to the 05:00 slot ten days later, all first
  recorded by one reconcile after every window has passed
- **WHEN** the reconcile runs
- **THEN** the 01:00 and 03:00 records both end `superseded`, effective at the
  05:00 change's detected time
- **AND** neither ends at the other's detected time

#### Scenario: A change that settles later does not reopen an ending

- **GIVEN** a correction-factor profile switch on 05-11 at 20:00, a carb-ratio
  edit known only from doses stamped from 05-12, and a target profile switch on
  05-13 at 06:00
- **WHEN** reconciles run at 05-13 07:00 and 05-13 19:00
- **THEN** the first ends the correction-factor record `superseded`, effective
  05-13 06:00, when the two switches sit in separate Edits
- **AND** after the second, the carb-ratio change has settled and the three
  records read as one Edit, and the correction-factor ending is unchanged

#### Scenario: A reversal comes before supersession

- **GIVEN** an open retained record whose change the detector reports reverted,
  and a later detected change inside its window after the reversal
- **WHEN** a reconcile runs
- **THEN** the record ends `reverted`, effective at the reversal

#### Scenario: A record inside its window stays open

- **GIVEN** a retained record whose watch window has not passed at the
  reconcile's data instant, with no later detected change and no reversal
- **WHEN** a reconcile runs
- **THEN** the record keeps an ending with no kind

#### Scenario: A second reconcile changes no saved ending

- **GIVEN** a store whose records were ended by one reconcile
- **WHEN** a second reconcile runs over the same and newer inputs
- **THEN** every saved ending, its effective time, recorded time and assessment
  are unchanged

#### Scenario: A Plan receipt is unchanged by the ending rule

- **GIVEN** a recorded Plan reconciled to an older retained record, with later
  detected changes that end that record
- **WHEN** the reconcile runs
- **THEN** the Plan's receipt and both records' reconciliation fields are the
  ones the reconcile recorded before this change

### Requirement: An ending's saved assessment reads evidence only up to its ending instant

Every Trial ending a reconcile records (`reverted`, `superseded`,
`expired_unreviewed`) SHALL save its assessment with its data cutoff equal to the
ending's effective instant. When the record's retained comparison context is
available and its source pump read was captured after that instant, the saved
assessment SHALL be unavailable with reason `context_after_ending`. No
comparison SHALL be computed for it. A context whose source pump read was
captured at or before the instant SHALL be used as it is. The unavailable
assessment SHALL be built by the comparison's own unavailable envelope, with
the record's retained context and that reason. A saved After period that ends
at a next relevant setting run the comparison reads at or before the cutoff
SHALL carry the end reason `next_relevant_setting_change`, including when that
run starts exactly at the cutoff. A pump read captured at the change is such a
run. A later change known only from dose-stamped boluses is not a settled run
at the cut. Its period, like a period with no next relevant change, SHALL keep
`data_tail`, and the record's ending SHALL still be `superseded`. The
comparison's periods, values and readiness criteria, and the record's retained
context, SHALL NOT change.

#### Scenario: An expiry recorded after the fact reads data to its own instant

- **GIVEN** a retained record whose watch window ended three days before the
  reconcile's data instant, with a retained context from a pump read before the
  window ended
- **WHEN** the reconcile records its `expired_unreviewed` ending
- **THEN** the saved assessment's data cutoff is the end of the watch window, not
  the reconcile's data instant

#### Scenario: A context read after the ending leaves the assessment unavailable

- **GIVEN** an older detected change first recorded by a reconcile whose latest
  pump read is later than the change's ending instant
- **WHEN** the reconcile records its ending
- **THEN** the saved assessment is unavailable with reason `context_after_ending`
- **AND** its data cutoff is the ending instant

#### Scenario: A pump-read supersession says its period ends at that change

- **GIVEN** two correction-factor changes nine days apart, each captured by a pump
  read at the change, one pump read before both, and one reconcile after both
  windows have passed
- **WHEN** the reconcile records the older record's `superseded` ending and the
  later record's `expired_unreviewed` ending
- **THEN** the older record's saved After period ends at the later change's time
  with end reason `next_relevant_setting_change`
- **AND** the later record's saved After period ends with end reason `data_tail`

#### Scenario: A dose-detected supersession reads data through that change

- **GIVEN** two carb-ratio changes nine days apart, known only from dose-stamped
  boluses, one pump read before both, and one reconcile after both windows have
  passed
- **WHEN** the reconcile records the older record's ending
- **THEN** the older record ends `superseded` at the later change's time
- **AND** its saved After period ends at that time with end reason `data_tail`

#### Scenario: A context read before the ending is used

- **GIVEN** an older record whose retained context comes from a pump read captured
  before the later change that supersedes it
- **WHEN** the reconcile records its `superseded` ending
- **THEN** the saved assessment is computed with that context and its After
  period reads data to the superseding change's instant

### Requirement: A reassessment of an ended Trial reads evidence only up to its ending instant

A requested Retained context or Current policy reassessment of a Trial record
whose ending carries a kind SHALL be computed with its data cutoff at the
ending's effective instant, or at the read's own data instant if that is
earlier. Its Before and Trial periods SHALL NOT extend past that cutoff. A
Current policy reassessment SHALL capture its context from the pump read as of
that cutoff. A retained context that is available and whose source pump read
was captured after the cutoff, or that names no source pump read, SHALL answer
unavailable with reason `context_after_ending` through the comparison's own
unavailable envelope, for a saved ending and a Retained reassessment alike. A
reassessment of a record with no ending SHALL read to the data tail as before.

#### Scenario: A superseded record's reassessments stop at its ending

- **GIVEN** the `c4-ic` case, whose older carb-ratio record ended superseded at a
  later detected change
- **WHEN** that record is read with a Retained context and then a Current policy
  reassessment
- **THEN** each reassessment's Trial period ends at or before the record's ending
  instant

#### Scenario: A late-context record answers Current policy and refuses Retained

- **GIVEN** the `c4-isf-late-read` case, whose record's saved ending is
  unavailable with reason `context_after_ending`
- **WHEN** that record is read with each reassessment
- **THEN** the Current policy reassessment is available with both periods, its
  Trial period ends at or before the ending, and its context's source pump read
  was captured at or before the ending
- **AND** the Retained context reassessment is unavailable with reason
  `context_after_ending`

#### Scenario: An open record still reads to the data tail

- **GIVEN** a record with no ending
- **WHEN** it is read with a Retained context reassessment
- **THEN** its Trial period ends at the data tail

### Requirement: A retained comparison context stays readable across Harmonic updates

A retained comparison context SHALL carry its context version, the comparison's
policy stamp and the scenario configuration, and SHALL NOT carry a hash of the
installed source files. The comparison SHALL refuse a retained context with
reason `unsupported_retained_execution` only when its context version, policy
stamp or scenario configuration differs from the running comparison's. A
context saved with a source-file hash SHALL be read with that field ignored. The
store SHALL accept an available comparison context without a source-file hash.

#### Scenario: A context captured before an unrelated code change is read

- **GIVEN** a retained context whose source-file hash differs from what the
  running build would compute, or that carries none
- **WHEN** the record is read with a Retained context reassessment
- **THEN** the reassessment is available

#### Scenario: A changed comparison policy is still refused

- **GIVEN** a retained context whose policy stamp or scenario configuration
  differs from the running comparison's
- **WHEN** the record is read with a Retained context reassessment
- **THEN** it is unavailable with reason `unsupported_retained_execution`

### Requirement: A saved ending keeps its clock envelope

An ending the reconcile or a reader saves SHALL keep its comparison's clock bins
for both periods (`views.before.clock` and `views.after.clock`) on its saved
assessment, and SHALL keep no other part of the comparison's views. An ending
saved before this requirement SHALL keep what it saved.

#### Scenario: A reconciled ending saves both clock envelopes

- **GIVEN** a retained Trial record that a reconcile ends with an available
  assessment
- **WHEN** its saved ending is read back
- **THEN** its assessment carries the Before and Trial clock bins the comparison
  computed, and no other view

### Requirement: A delivery-detected change is dated at its new value's first observation

A Trial detected from dose-stamped boluses SHALL start at the first bolus of its
first settled day that carries the new value, and a basal slot Trial detected
from the delivery feed SHALL start at the first sample of its first settled day
that carries the new rate. The settled-day reduction SHALL be unchanged. A
delivery-detected change SHALL keep an existing retained record, its change time
and its id, only when the record's parameter, slot and block match, its before
and after values match wherever it carries them, and its change time equals, to
the second, the date the earlier dating gives the change: the first observation
of its first settled day, or for a whole-profile change the latest of its parts'
such dates, computed from the same data. Each retained record SHALL be kept by
one change at most. A record whose change time is a pump-read change instant,
reverted ones included, SHALL NOT be kept by a delivery-detected change. A
kept record's comparison SHALL find its setting history, and its reversal SHALL
still be detected. A change a pump read supplies (an active-profile switch or an
in-place edit of the active profile) SHALL keep its read's instant. A dose or
delivery observation of the same move after the read before that one is that
change, not a second one; a slotted observation is that change only inside the
block the reads show moving. A pump read SHALL NOT record a change a retained
record already holds under the delivery dating. No retained record SHALL be rewritten. The analyzer's setting epochs SHALL be unchanged.

#### Scenario: A mid-morning edit is dated at the first bolus carrying it

- **GIVEN** a correction-factor and carb-ratio edit made mid-morning, where the
  day's first bolus carries the old values and later boluses the new ones
- **WHEN** the Trial is read
- **THEN** its change time is the first bolus carrying the new values

#### Scenario: Two whole-profile switches on one day are two records

- **GIVEN** a whole-profile switch recorded at 08:00 and a second whole-profile
  switch read at 18:00 the same day
- **WHEN** a reconcile runs
- **THEN** there are two records, one at each switch's read

#### Scenario: Two whole-profile changes seen only in delivery history on one day are two records

- **GIVEN** a whole-profile change seen only in delivery history recorded at
  06:00, and a second whole-profile change seen only in delivery history at
  20:00 the same day, derived by a later reconcile
- **WHEN** that reconcile runs
- **THEN** there are two records, at 06:00 and at 20:00, and the 06:00 record
  keeps its time and id

#### Scenario: An in-place edit after a reverted switch is a record of its own

- **GIVEN** a whole-profile switch recorded at 08:00 and walked back at 10:00, and
  an in-place edit of basal and target seen only in delivery history at 20:30
  the same day
- **WHEN** a later reconcile runs
- **THEN** the edit is a record of its own at 20:30, and the switch's record keeps
  its 08:00 time

#### Scenario: A record off the earlier dating's date is not kept

- **GIVEN** a retained correction-factor record dated at 09:00 on a day whose
  first bolus, at 08:00, still carried the old value, and a change first seen at
  12:30
- **WHEN** a reconcile runs
- **THEN** the change is a record of its own at 12:30, and the 09:00 record is
  unchanged

#### Scenario: A record saved under the old dating stays one record

- **GIVEN** a retained record dated at the day's first observation of its change
  day, before this requirement, which is exactly the date the earlier dating
  gives the change
- **WHEN** a reconcile runs and the record is read with a Retained context
  reassessment
- **THEN** there is still one record for the change, with its id and change time
  unchanged, and its reassessment does not answer
  `missing_continuous_setting_history`

### Requirement: A Trial matched to a Plan serves the Plan's decision

A Trial record whose reconciliation receipt names a Plan SHALL serve that Plan's
decision context as its original context when that context is available, and its
observed context otherwise.

#### Scenario: A matched Trial names its Plan's decision

- **GIVEN** a Trial record matched to a Plan whose decision context is available
- **WHEN** the record is read
- **THEN** its original context is the Plan's decision context, with its action

### Requirement: A correction-factor Trial shows its outcomes and advises nothing

A correction-factor edit the wearer makes on the pump SHALL still be detected
and watched as a Trial (ADR 564 rule 4), because Harmonic watches every change
made on the pump, whether or not it proposed the change. The Trial SHALL serve
what a target edit's Trial serves: In range as its target metric, the generic
coverage readiness, and each outcome's before, after, interval and assessment
state, which the result reads as better, worse or unclear. It SHALL serve no
recommendation, direction or advice to keep, revert or change the correction
factor, and no Queue card or guidance concern SHALL follow from its result:
the wearer decides what to do with it. It SHALL read no fasting-step population
and no fasting-window readiness, because Harmonic serves no correction-factor
estimate. Its comparison SHALL read the whole of each period, as a target
edit's does, and SHALL NOT be cut to Rest windows or serve the basal Trial's
Rest windows with a low. A Trial record retained before ADR 564 SHALL read without error on
every surface that lists Trials.

#### Scenario: An ISF-only edit on the pump

- **GIVEN** a settings read whose only change is the correction factor
- **WHEN** watched changes are detected
- **THEN** a correction-factor Trial is opened with In range as its target
  metric, and its readiness counts coverage-qualified informative dates
- **AND** its comparison serves no fasting steps, reads every hour of each
  period, and serves the same outcomes a target Trial serves
- **AND** once it matures, its result is the target metric's assessment state
  and nothing about the correction factor is recommended

#### Scenario: A matured correction-factor Trial queues nothing

- **GIVEN** a matured correction-factor Trial whose In range worsened
- **WHEN** guidance is served
- **THEN** no candidate concerns the correction factor

#### Scenario: A retained correction-factor Trial

- **GIVEN** a retained `isf-all-*` Trial record
- **WHEN** the Trial roster, the Trials verification read and the watched change
  are served
- **THEN** each serves the Trial without error

### Requirement: A change made on the pump is a Trial whether or not a Plan proposed it

Each pair of consecutive settings reads whose active profile differs SHALL be one
pump change: an active-profile switch, read as the outgoing profile in the later
read against the incoming one, or an in-place edit of the active profile, read
across the two reads. An edit to an inactive profile, and an in-place edit that
moves no value, SHALL NOT be a pump change.
A pump change confined to one setting SHALL be one targeted Trial per time block
it moved, each block's before and after read off the two reads; a block over the
whole day SHALL carry no slot. A carb-ratio Trial SHALL own its block's arc and
member starts, and a basal Trial its block's arc, as its identity and cohort. A pump change of two or more settings,
or one whose outgoing profile the later read no longer holds, SHALL be one
whole-profile Trial. Every such Trial SHALL be dated at the later read. An applied
Plan SHALL NOT be required; an applied Plan group that uniquely matches a
carb-ratio change SHALL only supply its member starts. A pump change whose
blocks exactly undo the preceding pump change's, inside the maturing window,
SHALL close both. No analyzer's staging verdict SHALL change.

#### Scenario: A carb-ratio block switch with no Plan is the active Trial

- **GIVEN** a synthetic store whose two reads switch to a profile that moves only
  the 12:00–15:00 carb ratio from 5.0 to 4.4, with no Plan recorded
- **WHEN** ingestion reconciliation runs
- **THEN** one carb-ratio Trial at 12:00, from 5.0 to 4.4 and dated at the later
  read, is the active watched change, bound to the 12:00–15:00 block

#### Scenario: An in-place edit of the active profile is a Trial

- **GIVEN** two reads of one active profile whose 06:00–09:00 basal rate moves
  from 0.6 to 0.75
- **WHEN** ingestion reconciliation runs
- **THEN** one basal Trial at 06:00 from 0.6 to 0.75, dated at the later read, is
  the active watched change

#### Scenario: A change of two settings is one whole-profile Trial

- **GIVEN** two reads, by switch or in-place edit, that move basal and the
  correction factor together
- **WHEN** ingestion reconciliation runs
- **THEN** one whole-profile Trial dated at the later read is the active watched
  change

#### Scenario: A pump change ends the active Trial

- **GIVEN** an active basal Trial and, five days later, a read whose in-place
  edit moves the 12:00 carb ratio
- **WHEN** ingestion reconciliation runs
- **THEN** the basal record ends `superseded`, effective at that read, and the
  carb-ratio Trial is the active watched change

#### Scenario: A pump change ends the active Focus

- **GIVEN** an active Focus and a later read whose in-place edit moves the 12:00
  carb ratio
- **WHEN** ingestion reconciliation runs
- **THEN** the Focus ends `trial_preempted`, effective at that read, and the
  carb-ratio Trial is the active watched change

#### Scenario: A walk-back still closes both

- **GIVEN** a carb-ratio block change recorded as the active Trial, by switch or
  in-place edit, and a read two days later that restores the earlier schedule
- **WHEN** ingestion reconciliation runs
- **THEN** the record ends `reverted`, effective at the restoring read, no second
  Trial is recorded, and no change is active

#### Scenario: A delivery observation of the change before its read is the same Trial

- **GIVEN** a delivery feed that carries a basal edit from 06:00, and the 09:00
  read that first shows it
- **WHEN** ingestion reconciliation runs
- **THEN** there is one Trial, dated at the 09:00 read

#### Scenario: A delivery observation outside the changed block stays its own Trial

- **GIVEN** a read that shows only the 06:00–09:00 basal block moving, and a
  delivery feed that also shows 18:00 moving by the same values
- **WHEN** ingestion reconciliation runs
- **THEN** the 18:00 movement is recorded apart from the 06:00 Trial

#### Scenario: A change already recorded from delivery is not recorded twice

- **GIVEN** an edit recorded at its first delivery observation by a reconcile
  without the read that shows it
- **WHEN** that read arrives and ingestion reconciliation runs
- **THEN** no further record is added

### Requirement: A basal Trial is measured across the whole block its change moved

A basal Trial whose pump change moved a block shorter than the whole day SHALL
read every comparison outcome (time in range, time below range, time above
range, Rest windows with a low), its readiness count of qualifying clean nights
per slot, and the setting history bounding its periods over every slot of that
block, across midnight when the block wraps, and not over its starting slot
alone. Its served Trial evidence SHALL read time in range and time below range
over the block's readings. Its id SHALL be the slotted id a basal pump change
already had. A retained basal record saved at a pump change without a block
SHALL keep its id, SHALL NOT be rewritten, and SHALL be measured over the block
the two settings reads either side of its own change show moving from its slot.
A basal Trial's maturity and meal context SHALL stay unchanged. A whole-day
change and a whole-profile Trial SHALL be read as before. Each served Trial SHALL
carry the block it is measured across as `block`, `[start_min, end_min]` (a
retained record without one is served with the block its two reads show), or
null when it has none, so a reader can tell a time block inside the Trial's block
from one outside it rather than comparing starting slots.

#### Scenario: Lows late in the block are read into the target metric

- **GIVEN** a synthetic store whose two reads lower the 02:00–05:00 basal rate,
  with readings low from 04:00 to 05:00 every night before the change and none
  after
- **WHEN** the Trial's comparison is read
- **THEN** time below range reads 33.3% before and 0% after, over every reading
  from 02:00 to 05:00
- **AND** readiness counts the six slots from 02:00 to 04:30

#### Scenario: A block across midnight is read on both sides of it

- **GIVEN** two reads that lower the 22:00–02:00 basal rate, with readings low
  from 01:00 to 02:00 every night before the change
- **WHEN** the Trial's comparison is read
- **THEN** time below range reads 25% before, and readiness counts the slots
  from 22:00 to 01:30

#### Scenario: A record saved without its block keeps its id and is read across it

- **GIVEN** a retained basal record at a pump change that carries no block
- **WHEN** a reconcile runs and the Trial's comparison is read
- **THEN** the record keeps its id and carries no block, and its comparison
  reads the block its two reads show moving

#### Scenario: The served Trial names its block

- **GIVEN** two reads that lower the 02:00–05:00 basal rate, or a retained record
  of that change saved without its block
- **WHEN** the Trials are read
- **THEN** the Trial is served with `block` `[120, 300]`, and a 22:00–02:00 change
  with `[1320, 120]`

### Requirement: A basal change seen only in delivery history is one Trial per changed block

A basal change seen only in delivery history, with no two settings reads either
side of it, SHALL be one Trial per contiguous block of slots that moved between
the same two rates, each slot first delivering the new rate within a day of its
neighbour, across midnight when the block wraps. That Trial SHALL carry the
wrap-aware block, SHALL be measured across it as a basal Trial read from two
settings reads is, and SHALL be dated, identified and read through its first
slot. A change over every slot SHALL be one whole-day Trial with no slot and no
block.

Per-slot records an earlier build saved for one such change SHALL NOT be
rewritten, and the change SHALL NOT be recorded again. They SHALL be served as
one Trial over the block they form together, under the record carrying the
person's own finish, else a late conclusion, else the block's first slot; a
hidden record's id SHALL open that Trial, and the admission an earlier build gave
a hidden record SHALL be that Trial's. No analyzer's staging verdict SHALL
change.

#### Scenario: A delivery-only change across a block is one Trial

- **GIVEN** a synthetic case store whose basal feed alone lowers the 02:00–05:00
  rate, first delivering it at 02:00, with readings low from 04:00 to 05:00 every
  night before the change and none after
- **WHEN** ingestion reconciliation runs and the Trial roster is read
- **THEN** there is one Trial, at slot 02:00, with block 120–300, and one record
- **AND** its comparison reads time below range 33.3% before and 0% after, and
  readiness counts the six slots from 02:00 to 04:30

#### Scenario: A delivery-only block across midnight is one Trial

- **GIVEN** a basal feed that alone lowers the 22:00–02:00 rate
- **WHEN** the Trial roster is read
- **THEN** there is one Trial at slot 22:00 with block 1320–120, and readiness
  counts the slots from 22:00 to 01:30

#### Scenario: A delivery-only change to every slot is one whole-day Trial

- **GIVEN** a basal feed that alone lowers the rate in every slot at once
- **WHEN** the Trial roster is read
- **THEN** there is one Trial with no slot and no block, read over every slot

#### Scenario: Per-slot records of one change are served as one Trial

- **GIVEN** the six per-slot records an earlier build saved for that 02:00–05:00
  change, the 04:30 one finished by the person and the other five open
- **WHEN** ingestion reconciliation runs and the Trial roster is read
- **THEN** there is one Trial, the 04:30 record, with block 120–300 and its saved
  ending, and the store still holds exactly those six records unchanged
- **AND** the 02:00 record's id opens that same Trial

#### Scenario: An open per-slot change is served from its block's first slot

- **GIVEN** the six per-slot records of that change, all open, with the earlier
  build's admission on the 04:30 record
- **WHEN** the Trial roster is read
- **THEN** there is one Trial, the 02:00 record, with block 120–300, and it is
  the active Trial the person can finish
