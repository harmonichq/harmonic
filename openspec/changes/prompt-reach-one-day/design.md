# Design: ask about a low or a missed meal for one day (#693)

## ADR 693 — A prompt is asked for 24 hours on the data clock, derived from the same seven days

**Context.** `pending_prompts.PROMPT_WINDOW_DAYS = 7` does two jobs.
`build_pending_prompts` reads the bolus, CGM and basal events of
`[now − 7 days, now]`, derives every candidate from them (the shared
evaluation walk for rebound ownership, the missed-meal classifier, the
low-prompt answers that walk reads), and `pending_prompts` then drops every
candidate anchored before `now − 7 days`. `now` is
`store.latest_cgm_or_basal_timestamp()`, the newest event, not the wall clock,
so a catch-up or demo store still surfaces its recent prompts. The window is
already rolling: nothing in it is a calendar day.

Measured on the committed synthetic stores (not real data), narrowing the
constant to one day leaves every store the app job serves with no prompt: the
showcase's five lows are all more than 24 hours before its last reading
(2024-06-26 to 2024-06-29 22:00, last reading 2024-06-30), and so are
`pattern-correction-fold`'s two lows and its rise, `pattern-correction-collapse`'s
five lows and `behavioral-missed-meal`'s two rises. The component library's
wearer stores serve none either: their prompted lows sit on 2025-05-20 to
2025-05-24 and their unbolused lunches on 2025-05-21 and 2025-05-23, against a
last reading of 2025-05-25 23:55. With the read narrowed too, six backend
tests fail (four in `test_pending_prompts.py`, one each in
`test_prompt_answer_reconcile.py` and `test_fetch_beside_follow_up_reconcile.py`),
all because their prompts sit more than a day back.

The library's fixture lever was measured the same way, on stores
`ui_patient.materialize` builds with the logging recipe off. Cut at 82.875 days
(2025-05-24 21:00), the wearer's last day holds exactly its two prompted lows,
22:35 and 18:55, and a cut at 83 days holds one. Consecutive unbolused lunches
never put two rises inside one day, from 74 to 83 (lunch onsets sit a day apart
and each rise peaks after its onset). A lunch and a dinner unbolused on day 81,
cut at the end of that day, leave two rises (14:15 and 19:55) and one low
(22:30) inside the last day.

**Decision.**

1. A candidate is asked while `now − 24 hours ≤ anchor_t ≤ now`, closed at
   both ends as the seven-day window is. `now` stays the newest CGM or basal
   event. A rolling 24 hours, not today and yesterday: the window was never
   calendar-based, and a calendar rule would give an event at 00:05 almost
   two days and one at 23:55 one day.
2. The derivation read stays seven days. The reach the queue asks for and the
   context it derives from are two facts. Narrowing the read to one day would
   put an edge a day back, inside the history every prompt in the day depends
   on: a bolus or an owning low just before the edge would go unread, a rise
   after it would be asked about, and a low run crossing it would anchor at a
   different nadir than its own, which the answered-match tolerance does not
   absorb. Keeping the read means a prompt inside the day is the same prompt,
   with the same anchor, as today. The read costs what it costs today.
3. The data clock stays. A wall-clock day would empty the queue of a store
   whose sync is a day behind, which is the case `now` was chosen for. The
   answered grace stays on the wall clock, as #165 decided, because
   `answered_at` is wall-clock time.
4. Stored rows are untouched and the answer endpoint gains no window check.
   An answer in flight when its prompt expires is saved, so the live
   adapter's held answers (ADR 677) never meet a refusal the person did not
   cause.

5. The library's fixtures keep every stored answer and every block but the
   Rises. A recipe answer picks its prompt from the queue at the seven-day
   reach, which with the derivation read unchanged is exactly today's list.
   The Day Prompts read two dedicated stores, cut where the measurements above
   put the counts the stories step through, and the shared wearer is not
   changed.

**Consequences.** Fewer events are labelled over time, and the labels feed the
analysis: `false-low` flags drop excursions from every analysis, `no` answers
refute a low's rebound ownership, low-prompt carb entries exclude treated
lows from basal clean minutes and carb ratio meals, and the Overview's low
events tallies count answers. None of that changes for the rows already
stored. The library's fixture recipe and the app job's contract coverage move
so they still serve Prompts (tasks 3 and 4).
