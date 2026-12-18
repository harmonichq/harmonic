# Design: A Pattern needs an outcome to be listed (#714)

## ADR 714 — A Pattern is carried only when an outcome belongs to it

**Decision.** `build_outcome_patterns` leaves out a Pattern whose count `k` (its
family's Occurrences its rate levers claim, `credited_claims`) is zero. It is the
one place the rule lives; the scoped roster, the findings projection, guidance
candidates, case files and the app all read the roster and re-derive nothing.

**Why there.** The roster owns Pattern membership (ADR 391, ADR 467). A rule in a
reader would be a second copy of a membership fact, and the phone, the Queue and
the Insights list would each need it.

**Consequences.**

1. A carb ratio move rides on a meal Pattern only by direction (ADR 530). When no
   meal in the window ran high or low through a cause, neither meal Pattern is
   carried, and guidance serves the carb ratio Setting as itself: the same rows,
   admitted and selected the same way, as basal is (ADR 499). The advice does not
   change; only the card it rides on does.
2. A set-aside Pattern the roster no longer carries is served absent, named by
   its roster title through `subject_title`, so the set-aside list never shows a
   nameless row.
3. A Focus pinned on a Pattern reads its opportunities through
   `opportunity_readiness` on its own cohort, never through the roster, so it
   keeps comparing after its Pattern leaves the roster.
4. An unadmitted Pattern with at least one outcome is still carried, as before.
5. A Day write can now take a Pattern off the roster (a False low on its one
   outcome). A Snooze or Focus sent on that Pattern's card drawn before is
   refused as `superseded_suggestion`, as ADR 702 already requires for a subject
   with no current candidate; before, the Snooze answered 404 and the Focus 400,
   paths no Pattern could reach while every Pattern was always carried.
