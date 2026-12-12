# Design: Queue writes name the card they were made on (#702)

Plan base: `692-4-low-events-card-build` at 1b3bec70 (PR #701). That commit
holds the Day-write forget lists and the test this change inverts. The build
branches from `origin/main` after #701 merges.

## Facts

What each Queue and Changes write sends, what the engine checks, and what it
records. Lines are at 1b3bec70.

| Write | What identifies the drawn card in the payload | What the engine checks | What it records | Can it record something other than what was drawn? |
|---|---|---|---|---|
| **Done** | `subject` only. `input_revision` and `analysis_generation` come from `guidance()` read when the write is sent (`frontend/ui/app/live.js:636-641`), not from the Queue answer the card was drawn from | the request is complete (`api.py:1746`, `1568-1586`); `input_revision` equals the store's (`api.py:1668`); the source's revision equals the store's (`api.py:1670`); `subject` and `analysis_generation` equal the *current* source's (`selected_source`, `api.py:1728-1735`); the candidate is an admitted Setting, not snoozed or waiting (`api.py:1750-1752`) | the current candidate's action rows as Plan items (`guidance.done_items`, `guidance.py:509-524`), with the current candidate as decision context (`api.py:1762-1766`) | **Yes.** Reproduced below |
| **Undo** | `applied_at`, from the acknowledgment in the `guidance()` read made when sent (`live.js:643-649`) | `input_revision` (`api.py:1668`); the Plan exists and is open (`api.py:1798-1803`) | a withdrawal of that Plan (`api.py:1804-1806`) | **No suggestion is recorded.** It withdraws the subject's one open Plan (ADR 518 rule 2). Reading at send time is required: an Undo pressed before its Done is answered has no acknowledgment until the Done lands (`surfaces/spec.md:4735`) |
| **Snooze** | `subject` (path). `generation` comes from `guidance()` read when sent (`live.js:630-633`) | `generation` equals the current `analysis_generation` (`api.py:1065-1067`); the subject is served (`api.py:1068-1070`) | a preference whose baseline is the *current* candidate's state (`baseline_for`, `guidance.py:527-530`; `_state`, `guidance.py:306-322`) | **Yes.** It sets aside, until the suggestion changes, a suggestion the person never saw |
| **Restore** | `subject` only (`live.js:634`) | the subject is stored or is a preference subject (`api.py:1086-1091`) | deletes the subject's preference (`api.py:1092-1093`) | **No.** Nothing about the suggestion is recorded |
| **Focus (pin)** | `subject`, and `lever` for a cause. `pattern_key` (or a habit's `lever`) comes from the candidate in the `guidance()` read when sent; `analysis_generation` from that read; `input_revision` from a `focus()` read when sent (`live.js:653-665`) | Pattern membership and scoped readiness (`api.py:1849-1900`); admission (`api.py:1902`); `subject` and `analysis_generation` against the current source (`selected_source`, `api.py:1911`, `1913`); `input_revision` (`api.py:1668`) | a Focus on the drawn subject and lever, with the *current* candidate as decision context (`api.py:1916-1921`) | **Yes, its decision context.** No Setting move is recorded |
| **End (Changes)** | `admission.active_id` and `input_revision` from the drawn Changes answer (`live.js:788-796`) | the identity is the active change (`api.py:1933`); a Trial's `input_revision` (`api.py:1668`) and its maturity (`api.py:1935`) | the ending of that identity (`api.py:1937-1939`) | **No.** It is addressed by the drawn identity and already sends drawn tokens |
| **Trial steps** | The app sends none but End. `finishTrial` is the client's only Trial write (`frontend/data.js:198-199`); the late conclusion endpoint (`api.py:1954`) has no app caller | n/a | n/a | n/a |

Five further facts shape the fix.

1. **The guidance lands in the Queue's answers before the rest of its read.**
   `guidance()` writes the flattened candidates into
   `answers.queue.wearer.guidance` as soon as its read lands
   (`live.js:228-241`). `queue()` writes the findings, the analysis and the
   case files only when every read lands (`live.js:346-375`). A redraw in
   between draws a card from two reads. The red run below prints this: the
   analysis slot draws 1.10 while the guidance candidate already says 1.20.
2. **The Setting card does not print the value a Done records, and the two
   come from different analyses.** The card's suggested value, estimate, range,
   count and dots are the 30 d analysis slot's or block's
   (`frontend/ui/queue-model.ts:298-317`, `358-377`). The app reads
   `/api/analyze` with no parameters (`frontend/data.js:169`, `live.js:245`).
   That is the **unpooled** 30 d fixed result (`api.py:814-819`). A Done
   records the guidance candidate's action, which is built from the **pooled**
   canonical analysis (`api.py:496-505`, `514`; served at `api.py:806-811`).
   Pooling folds a changed basal slot's agreeing pre-edit nights into its
   estimate (`api.py:794-798`). So the two can differ for a slot whose setting
   changed inside the window, which is the state right after a Done is
   programmed. Task 2.1 proves this from analyzer output. The pooled 30 d
   analysis is already on the warm roster (`api.py:2028`, `analyze-pooled`)
   and kept across follow-up writes (its key starts `analyze`,
   `_RECORDED_DATA_RESULTS`, `api.py:181-190`).
3. **Every follow-up write changes `analysis_generation`.** It is
   `guidance:{findings generation}:r{input revision}` (`api.py:603`). The
   findings generation is the cache's incarnation and version (`api.py:565`,
   `result_cache.py:102-104`). Every follow-up write bumps the version
   (`follow_up_written`, `api.py:392-404`, `371-376`) and advances the input
   revision. The burst requirement (`openspec/specs/surfaces/spec.md:4412`)
   depends on each write reading afresh.
4. **The Snooze baseline does not cover everything a Done records.**
   `_state` keeps a Setting's canonical action rows (`guidance.py:306-309`).
   `_canonical_actions` keeps parameter, start, end, direction, units and
   recommended, and drops `member_start_mins` (`guidance.py:75-91`).
   `done_items` records one item per member start, and for a carb ratio its
   block bounds and member starts (`guidance.py:509-524`). Two suggestions with
   one baseline can therefore record different Plan items.
5. **A habit candidate never coexists with a Pattern that owns it.** The
   guidance drops every habit a Pattern's roster owns (`guidance.py:298-302`).
   So the Pattern branch of a habit pin (`api.py:1905-1909`) is reached only
   when the sent habit subject has no current candidate of its own.

### What the card shows of a Done's other slots (ADR 518, pre-existing)

One Done per Setting card records every action row of the subject's candidate
(ADR 518 rule 1, `guidance.py:509-524`). For basal, that is every staged slot of
every staged block across the day. What the Queue shows today:

- the basal card is drawn on the earliest staged block only
  (`queue-model.ts:433-441`);
- its time block is that findings row's span, start to end
  (`queue-model.ts:293-305`; `SettingCard.tsx:82`; `QueueRow.tsx:147-148`);
- its current, suggested, estimate, range, Nights and dots are the block's
  *first slot's* only (`queue-model.ts:297-317`; `SettingCard.tsx:88-94`;
  `QueueRow.tsx:78-82`);
- there is no drill-down for a Setting. The drill-down states are the
  Pattern's and the habit's (`queue-model.ts:386-388`);
- only after the Done, Changes' "Waiting for pump" row lists each recorded
  block with current → suggested (lock §4.2, the Waiting for pump ListGroup;
  `acknowledgment.blocks[]`).

This change does not alter that. The display question goes to the operator
separately (proposal, "Open questions").

### The red test

This is `frontend/ui/app/live.js` at 1b3bec70, driven the way the existing
fake-client tests drive it. The setup:

- the Queue draws a basal card at 1.10 from guidance the engine served while a
  sync was landing (`guidance:1:3:before:6:r7`);
- the engine now serves 1.20 under `guidance:1:4:r8`;
- the findings read stalls, so the Queue's composed read cannot land;
- a Done is pressed on the 1.10 card.

```
catch-up drawn suggestion: 1.1 | drawn guidance candidate action: 1.2 | Done sent: {"subject":"setting:basal_rate","request_id":"…","input_revision":8,"analysis_generation":"guidance:1:4:r8"}
✖ catch-up: a Done pressed while the Queue still draws its earlier card is sent on that card's guidance (#702)
Retry drawn suggestion: 1.1 | drawn guidance candidate action: 1.2 | Done sent: {"subject":"setting:basal_rate","request_id":"…","input_revision":8,"analysis_generation":"guidance:1:4:r8"}
✖ Retry: a Done pressed while the Queue still draws its earlier card is sent on that card's guidance (#702)
  + actual - expected
  + 'guidance:1:4:r8'
  - 'guidance:1:3:before:6:r7'
```

Those are the tokens the engine checks (`api.py:1668`, `1670`, `1730`), so it
accepts the Done and records `done_items` of the 1.20 candidate.

## ADR 702 — A Queue write names the suggestion its card drew, and the engine compares it

**Context.** A Done records the engine's current suggestion for a subject. It
never compares that suggestion with the one the card drew. The app is trusted
to send a read's tokens, and it sends a fresh read's (Facts). The repo's rule
is that a hold lives in the backend predicate, never in a frontend gate, and
that policy stays in its owner. The engine owns the suggestion and its
identity.

**Options.**

- **(a) The app sends the drawn read's tokens** (`analysis_generation`,
  `input_revision` from the composed Queue answer), as #702 suggests. The
  engine's existing generation check refuses a superseded card.
  - *Where the guarantee lives.* The engine cannot tell a drawn token from a
    fresh one. A token that changes on every write cannot mean "this
    suggestion". So whether a refusal happens rests on the app's choice of
    token: a frontend gate with a server refusal behind it.
  - *Cost.* Nothing in the engine and little in the app, but it breaks
    bursts. Every follow-up write changes `analysis_generation` (Fact 3), so
    the second of two writes made before the first's redraw is always
    refused, against `surfaces/spec.md:4412`. Repairing that by sending the
    redrawn card's tokens reopens the hole for a write queued behind another
    across a sync.
- **(b) The engine names each suggestion and compares it.** Every guidance
  candidate carries a state token covering everything a write on it records. A
  Done, a Snooze and a Focus send the drawn card's token beside the fresh
  concurrency tokens they send today. The engine refuses when the candidate it
  is about to record carries another token.
  - *Where the guarantee lives.* The engine compares what it is about to
    record with what the app says was drawn. The app passes an opaque value
    back.
  - *Cost.* One token function beside `baseline_for`, stamped on every
    candidate. One required field and one comparison in three endpoints, and
    one refusal code. About 78 backend test call lines send the token, mostly
    through helpers. The fixtures regenerate.
  - *Behaviour.* Follow-up writes leave every token unchanged, so bursts save
    as today. A sync that changes what a Done would record changes the token.
    A sync that changes nothing a write records does not refuse.
- **(c) The app sends the drawn suggestion's values**, and the engine compares
  them with its action rows. This is as strong as (b), but it puts dose
  numbers in a request ADR 518 kept value-free, and it makes the app the source
  of the values compared. Rejected.

**Decision.** (b). Its extra mechanism over (a) is one digest of identities
the engine already computes and records. (a) is cheaper only by leaving the
guarantee in the app's token choice and breaking bursts.

**Rules.**

1. *The token binds everything a write records.* `state_token(candidate)` is
   the SHA-256 of the canonical JSON (sorted keys, no whitespace) of
   `{"baseline": baseline_for(candidate), "items": done_items(candidate)}`.
   `items` is empty for any candidate that is not a Setting with action rows
   (`done_items` iterates `candidate["action"]`). For a Pattern or habit, Snooze
   and Focus record its
   baseline and decision context, and the baseline carries its chosen member's
   action and member-set fingerprint (`guidance.py:310-321`). A carb ratio's
   items carry `ic_block_provenance` (block bounds and member starts). It is
   stamped on every candidate in every guidance answer, predecessors included,
   except an absent row (`baseline_for` raises on one, `guidance.py:527-530`;
   no write admits one). It is computed in one place, beside `baseline_for`,
   and no reader re-derives it.
2. *A mismatch is its own refusal, and the engine refuses it outright.* A Done,
   a Snooze and every Focus, durable or not, require `state_token` (422
   without it). The engine compares it with the token of the candidate it is
   about to record:
   - for a Done and a Snooze, the sent subject's;
   - for a Focus, the candidate it records as the decision context.

   It refuses when the sent subject has no current candidate. By Fact 5, that
   is the only way a habit pin reaches its Pattern branch, so a tokened pin's
   decision context is always the sent subject's own candidate. The Pattern
   branch becomes unreachable and is deleted, naming that invariant.

   A mismatch refuses with **412** and code `superseded_suggestion`, message
   "The suggestion changed since this page was read.", and records nothing. It
   is not `stale_source` (409). That code means the read was stale and sending
   again on a fresh read is safe (ADR 579). 412 is a 4xx that is no conflict,
   so the app's refused-outright rule (ADR 666, `live.js:689-692`) applies
   unchanged. Generation and revision checks stay as they are.
3. *The token travels from the card and never changes on the way.* The Queue
   screen passes the drawn card's token with each Done, Snooze and Focus. The
   adapter holds it with the write and sends it, including when the write
   waits behind another. A Retry re-sends each held write with *its own* token,
   verbatim: a Retry never re-points a write at another suggestion. Undo keeps
   reading `applied_at` at send time (Facts, Undo row). Restore sends nothing
   new.
4. *The composed Queue is one answer.* The guidance lands in
   `answers.queue.wearer` only with the findings, the analysis and the case
   files of the same composed read. The flattening moves from `guidance()` into
   `queue()`.
5. *One card, one analysis, and its printed suggestion is the recorded one.*
   The Queue reads the pooled 30 d analysis (`/api/analyze?window=30&pool=true`,
   the canonical fixed result the guidance builds from) under its own read key.
   The card's estimate, range, count and dots come from that pooled analysis.
   Its suggested value is the candidate's action `recommended` for the action
   covering the card's block start, which is the recorded item there. The
   Overview's 30 d basal estimate keeps its locked unpooled read (`analyze`).
6. *The app never compares tokens.* No frontend code reads a token except to
   pass it on.

**What the person sees on a superseded refusal.** The write's item is put back
(`live.js:755-762`) and the Queue reads again, so the card redraws with the
current suggestion. The bar reads "Not saved" with Retry: the existing locked
refused state (`NOT_SAVED_BAR`, `QueueScreen.tsx:382`; lock §2.5 and
`surfaces/spec.md:4428`). No new state is invented. Retry re-sends the held
Done with its old token. The engine refuses it outright again, so nothing is
recorded and the refusal is dropped (ADR 666). A Done on the redrawn card is a
new press with the new token. The shared bar still offers Retry while any
refusal is held. Removing Retry for this refusal alone would need a refused
state the lock does not have (open question 2).

**An open tab across a deploy.** A tab loaded from the earlier build sends no
token. Its Done, Snooze or Focus is refused 422, which the app holds as refused
outright: "Not saved" until a later write or a Retry refused again. Nothing is
recorded. Remembered answers are never read under another build
(`memory.js`; `live.test.js:1311`), so a reload draws tokened answers.

**Why the screen passes the token.** The adapter could snapshot the token from
its composed answer when a write is made. But the composed answer changes in a
promise callback, and the screen redraws on React's next render. A press in
between would take the new card's token while the old card is on screen. The
screen's handler closes over the card it rendered. `QueueWrites.done(subject)`
and `snooze(subject)` gain a trailing `token`. `pin(subject, lever?)`
(`QueueScreen.tsx:152`, `live.js:772`; positional at both, while the client's
`pinFocus` takes the request object, `data.js:210`) gains a trailing `token`,
which the adapter puts in the `pinFocus` object.

**Consequences.** A write against a superseded card records nothing, and the
Queue draws the current card. A Day write can forget the Queue's and Changes'
reads (piece 3), which #701 held back. Each guidance candidate grows by one
string.

## The Day writes (#701's held refresh)

`ANSWER_CHANGES` and `CARB_CHANGES` (`live.js:62-64`) gain the Queue's reads
and Changes' reads:

- the Queue's: `queue`, `findings`, `guidance`, `focus`, and piece 2's
  pooled-analysis key;
- Changes': `changes`, `trials`.

A Prompt answer and a carb write change what each of them reads. The findings,
the guidance and the Focus list's pinnable Patterns read the analysis, and the
Trial roster's comparisons read the meals and the Carb log. Neither write reads
them back itself; each tab reads them when next shown and draws what it had
until then. A Done pressed before the Queue reads again carries the drawn
card's token, so the engine refuses it if the write moved what it would
record.

Changes' answer is forgotten, not dropped: Changes keeps drawing it until its
read lands, unlike after a Queue write (ADR 610). The comment at
`live.js:54-61`, and the sentence in
`openspec/changes/overview-low-events-card/specs/surfaces/spec.md` that a Day
write does not refresh the Queue, are superseded.

As built (piece 3):

- The seven keys are one list, `DAY_FOLLOW_UP`, that both `ANSWER_CHANGES`
  and `CARB_CHANGES` end with. The pooled-analysis key is `analyze-pooled`,
  which `TOGETHER` already forgets with `guidance`. A refused Day write
  forgets them too, as it forgets the Overview's.
- The low events change was archived before this piece, so the superseded
  sentence lives in `openspec/specs/surfaces/spec.md`, in "The Overview shows
  the low events card for its window". This change's surfaces delta MODIFIES
  that requirement (task 3.4).
- On a committed store, a Carb log write and a Prompt answer other than False
  low move nothing the Queue serves. The analysis observes an entry or an
  answer only once recorded by its last reading (#467,
  `eligible_carb_entries`), and every committed store's readings end before
  the day the write is made. False low is the retroactive exception: it
  removes the excursion's readings on every read. So the contract test's real
  proof is a False low on the showcase's over-treated low, which takes away
  the one rebound Highs after treating lows counts, and the engine stops
  admitting it. A live install is no different: the analysis's endpoint is
  its last reading (`analyze` is passed no `now`), so a Carb log entry or a
  Yes, No or Not sure answer made today is observed once the next sync lands
  a later reading. Until then the Queue reads again and draws the same
  suggestion; a False low moves it at once.
- A Day write forgets answers that may still be in flight, so a read begun
  before it can land after the read made since. One rule in `once` covers
  every read (review rounds 1 and 2): each read is a `run`, which reads, and a
  `land`, which draws it and marks it behind. Only the newest read of a key
  lands. A superseded read, served or failed, lands nothing and hands its
  callers the newest read of its key, beginning one if that has been forgotten
  too, so a tab settles, is saved or fails only with the read made since. Only
  the newest read's failure forgets its key. A composed read, the Queue's or
  Changes', reads each part through its own key, so it lands with the newest
  read of each; a part read again after it landed, while the composed read is
  still reading, has it composed again; the Queue takes that snapshot as it
  begins its parts, since it awaits five, and Changes once its one part, the
  roster, lands. A composed read is marked from any labelled part it drew, not
  only from its case files or detail, so a part read again current elsewhere
  cannot clear the composed screen's mark; its own catch-up forgets the
  composed key and composes it again. A composed read superseded before its
  case files or detail reads none. The Queue's re-run is always the plain read,
  never a write's read composed with its held roster. A restored Pattern's
  case file is read outside `once`, so it is merged only while the Queue holds
  none for that Pattern.
