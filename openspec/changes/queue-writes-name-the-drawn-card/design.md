# Design: Queue writes name the card they were made on (#702)

Base: `692-4-low-events-card-build` at 1b3bec70 (PR #701), which holds the
Day-write forget lists and the test this change inverts.

## Facts

What each Queue and Changes write sends, what the engine checks, and what it
records. Lines are at 1b3bec70.

| Write | What identifies the drawn card in the payload | What the engine checks | What it records | Can it record something other than what was drawn? |
|---|---|---|---|---|
| **Done** | `subject` only. `input_revision` and `analysis_generation` come from `guidance()` read when the write is sent (`frontend/ui/app/live.js:636-641`), not from the Queue answer the card was drawn from | the subject's request is complete (`api.py:1746`, `1568-1586`); `input_revision` equals the store's (`api.py:1668`); the source's revision equals the store's (`api.py:1670`); `subject` and `analysis_generation` equal the *current* source's (`selected_source`, `api.py:1728-1735`); the candidate is an admitted Setting, not snoozed or waiting (`api.py:1750-1752`) | the current candidate's action rows as Plan items (`guidance.done_items`, `guidance.py:509-524`), with the current candidate as decision context (`api.py:1762-1766`) | **Yes.** Reproduced below |
| **Undo** | `applied_at`, from the acknowledgment in the `guidance()` read made when sent (`live.js:643-649`) | `input_revision` (`api.py:1668`); the Plan exists and is open (`api.py:1798-1803`) | a withdrawal of that Plan (`api.py:1804-1806`) | **No suggestion is recorded.** It withdraws the subject's one open Plan (ADR 518 rule 2), which is the one the drawn card waits on unless a sync closed it, which is refused as `nonpending_plan` |
| **Snooze** | `subject` (path). `generation` comes from `guidance()` read when sent (`live.js:630-633`) | `generation` equals the current `analysis_generation` (`api.py:1065-1067`); the subject is served (`api.py:1068-1070`) | a preference whose baseline is the *current* candidate's state (`baseline_for`, `guidance.py:527-530`; `_state`, `guidance.py:306-322`: a Setting's canonical action rows) | **Yes.** It sets aside, until the suggestion changes, a suggestion the person never saw |
| **Restore** | `subject` only (`live.js:634`) | the subject is stored or a preference subject (`api.py:1086-1091`) | deletes the subject's preference (`api.py:1092-1093`) | **No.** Nothing about the suggestion is recorded |
| **Focus (pin)** | `subject`, and `lever` for a cause. `pattern_key` (or a habit's `lever`) comes from the candidate in the `guidance()` read when sent, `analysis_generation` from that read, `input_revision` from a `focus()` read when sent (`live.js:653-665`) | Pattern membership and scoped readiness (`api.py:1849-1900`); admission (`api.py:1902`); `subject` and `analysis_generation` against the current source (`selected_source`, `api.py:1911`, `1913`); `input_revision` (`api.py:1668`) | a Focus on the drawn subject and lever, with the *current* candidate as decision context (`api.py:1916-1921`) | **Yes, its decision context.** The watched subject and lever are the drawn ones. No Setting move is recorded |
| **End (Changes)** | `admission.active_id` and `input_revision` from the drawn Changes answer (`live.js:788-796`) | the identity is the active change (`api.py:1933`); a Trial's `input_revision` (`api.py:1668`), and that it is mature (`api.py:1935`) | the ending of that identity (`api.py:1937-1939`) | **No.** It is addressed by the drawn identity and already sends drawn tokens |
| **Trial steps** | The app sends none but End. `finishTrial` is the only Trial write the client exposes (`frontend/data.js:198-199`); the late conclusion endpoint (`api.py:1954`) has no app caller | n/a | n/a | n/a |

Three further facts shape the fix.

1. **The guidance lands in the Queue's answers before the rest of its read.**
   `guidance()` writes the flattened candidates into
   `answers.queue.wearer.guidance` as soon as its read lands
   (`live.js:228-241`). `queue()` writes the findings, the analysis and the
   case files only when every read lands (`live.js:346-375`). Any redraw in
   between draws a card from two reads. The red test below prints this: the
   card's analysis slot draws 1.10 while the guidance candidate it holds already
   says 1.20.
2. **The Setting card does not print the value a Done records.** The card's
   suggested value is the 30 d analysis slot's or block's `recommended`
   (`frontend/ui/queue-model.ts:298-311`, `358-370`). The app reads
   `/api/analyze` with no window (`frontend/data.js:169`, `live.js:245`). That
   is the unpooled 30 d fixed result (`api.py:814-819`). A Done records the
   guidance candidate's action, which is built from the pooled canonical
   analysis (`api.py:496-505`, `514`). The two are separate reads, which can
   land at different revisions while a sync lands. They are also separate
   analyses. Theory: they print different values for a basal slot whose setting
   changed inside the window, where pooling moves the estimate
   (`api.py:794-798`). That is the state after a Done is programmed. Task 1.6
   proves or refutes it.
3. **Every follow-up write changes `analysis_generation`.** It is
   `guidance:{findings generation}:r{input revision}` (`api.py:603`). The
   findings generation is the cache's incarnation and version (`api.py:565`,
   `result_cache.py:102-104`). Every follow-up write bumps the version
   (`follow_up_written`, `api.py:392-404`, `371-376`) and advances the input
   revision. A token from a read made before the person's own previous write
   is always refused. The surfaces requirement "Queue writes made in a burst
   each save on a fresh guidance read" (`openspec/specs/surfaces/spec.md:4412`)
   depends on this.

### The red test

`frontend/ui/app/live.js` at 1b3bec70, driven by the existing fake-client
idiom. The Queue draws a basal card at 1.10 from a guidance read the engine
served while a sync landed (labelled, `analysis_generation`
`guidance:1:3:before:6:r7`). The engine then serves 1.20 under
`guidance:1:4:r8`. The findings read stalls, so the Queue's composed read
cannot land. A Done is pressed on the 1.10 card.

```
catch-up drawn suggestion: 1.1 | drawn guidance candidate action: 1.2 | Done sent: {"subject":"setting:basal_rate","request_id":"…","input_revision":8,"analysis_generation":"guidance:1:4:r8"}
✖ catch-up: a Done pressed while the Queue still draws its earlier card is sent on that card's guidance (#702)
Retry drawn suggestion: 1.1 | drawn guidance candidate action: 1.2 | Done sent: {"subject":"setting:basal_rate","request_id":"…","input_revision":8,"analysis_generation":"guidance:1:4:r8"}
✖ Retry: a Done pressed while the Queue still draws its earlier card is sent on that card's guidance (#702)
  + actual - expected
  + 'guidance:1:4:r8'
  - 'guidance:1:3:before:6:r7'
```

The Done is sent on the new read's tokens on both paths. Those are exactly the
tokens the engine checks (`api.py:1668`, `1670`, `1730`), so it is accepted
and records `done_items` of the 1.20 candidate. The Day-write path is covered
today only because #701 stopped forgetting the guidance on a Day write.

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
  engine's existing generation check then refuses a superseded card.
  - *Where the guarantee lives.* The engine refuses, but whether a refusal
    happens depends on which tokens the app chose to send. The engine cannot
    tell a drawn token from a fresh one, and a token that changes on every
    write cannot mean "this suggestion". The guarantee is a frontend gate with
    a server-side refusal behind it: the shape AGENTS.md records as recurring.
  - *Cost.* Small in the engine (nothing) and in the app (read tokens from the
    composed answer). It breaks the write-then-redraw flow. Every follow-up
    write changes `analysis_generation` (Fact 3), so the second of two writes
    made before the first's redraw is always refused. That contradicts the
    burst requirement (`surfaces/spec.md:4412`). Restoring the burst means
    sending the tokens of the Queue as redrawn after the previous write. That
    reopens the hole for a write made behind another one across a sync: the
    redrawn card is not the one pressed.
- **(b) The engine names each suggestion and compares it.** Every guidance
  candidate carries a state token: a digest of `baseline_for(candidate)`, the
  comparison version and the suggestion's state, which is already the identity
  a Snooze records and resurfaces on (`guidance.py:306-322`, `527-530`). A
  Done, a Snooze and a Focus send the drawn card's token beside the fresh
  concurrency tokens they send today. The engine refuses as `stale_source`
  when the token of the current candidate *for the sent subject* differs.
  - *Where the guarantee lives.* The engine compares what it is about to
    record with what the app says was drawn. The app passes an opaque value
    back and decides nothing.
  - *Cost.* One digest beside `baseline_for`, stamped on every candidate the
    guidance serves. One required field and one comparison in three endpoints.
    Every backend test that posts a Done, a Snooze or a durable pin sends the
    token (about 78 call lines across `tests/test_api.py`,
    `test_setting_done.py`, `test_guidance_api.py`, `test_durable_follow_up.py`,
    `test_read_beside_a_sync.py` and others, mostly through their helpers).
    The fixtures regenerate where the generator keeps whole candidates.
  - *Behaviour.* The token is unchanged by follow-up writes: a Snooze, Done,
    Undo or Focus changes no suggestion's state. Bursts save as today. A sync
    that moves the suggestion changes the token, and a sync that does not move
    it does not refuse. A deploy that changes the suggestion for the same data
    changes the token too, through the comparison version or the state.
- **(c) The app sends the drawn suggestion's values**, and the engine compares
  them with its action rows. This is as strong as (b), but it puts dose
  numbers in a request ADR 518 deliberately kept value-free, and it makes the
  app the source of the values compared. Rejected.

**Decision.** (b). Its extra mechanism over (a) is one digest of an identity
the engine already computes and records. (a) is cheaper only by leaving the
guarantee in the app's token choice and breaking bursts. The admitted risk is a
recorded dose-setting move that differs from the one read, and (b) is the
smallest change that makes the engine refuse exactly that.

**Rules.**

1. *The token is the suggestion's baseline, digested.* SHA-256 over the
   canonical JSON of `baseline_for(candidate)` (sorted keys, no whitespace),
   served as `state_token` on every candidate in every guidance answer,
   predecessors included. It is computed in one place, beside `baseline_for`.
   No reader re-derives it.
2. *The engine compares against the sent subject's candidate.* A Done, a
   Snooze and a durable Focus require `state_token` (422 without it). The
   engine looks up the current candidate whose `subject` is the sent subject
   and refuses as `stale_source` (409, the existing message "The findings
   changed since this page was read.") when its token differs. For a habit
   Focus that resolves to its Pattern's candidate (`api.py:1905-1909`), the
   comparison is still against the habit's own candidate, the card drawn. The
   generation and revision checks stay as they are.
3. *The token travels from the card, not from a read.* The Queue screen passes
   the token of the card it drew with each Done, Snooze and Focus. The adapter
   holds it with the write and sends it, even when the write is sent after
   another. A Retry sends, for each held refusal, the token of the card the
   composed Queue draws when Retry is pressed. That card is the redrawn one the
   refusal left on screen, and it is what Retry is pressed on. Undo sends the
   `applied_at` of the drawn card's acknowledgment. Restore sends nothing new.
4. *The composed Queue is one answer.* The guidance lands in
   `answers.queue.wearer` only with the findings, the analysis and the case
   files of the same composed read. The flattening moves from `guidance()`
   into `queue()`.
5. *The card prints the value the token covers.* The Setting card's suggested
   value is the guidance candidate's action `recommended` for the block the
   card shows. Its estimate, range, count and dots stay the analysis slot's or
   block's, whose nights they plot. Pending open question 1.
6. *The app never compares tokens.* No frontend code reads a token except to
   pass it on. A test pins that the adapter sends it verbatim.

**Consequences.** A write against a superseded card is refused and the Queue
redraws. A Day write can now forget the Queue's and Changes' reads (tasks 4.x),
which #701 held back. The guidance answer grows by one string per candidate.

### Why the screen passes the token

The adapter could snapshot the token from its composed answer at the moment a
write is made. The composed answer, though, changes in a promise callback, and
the screen redraws on React's next render. A press that lands in between would
snapshot the new card's token while the old card is on screen. The screen's
write handler closes over the card it rendered, so a token passed from there
is the drawn one with no window. The cost is one argument on three write
props, whose Storybook fakes ignore it.

## The Day writes (#701's held refresh)

`ANSWER_CHANGES` and `CARB_CHANGES` (`live.js:62-64`) gain the Queue's reads
(`queue`, `findings`, `guidance`, `focus`; `analyze` is already there) and
Changes' (`changes`, `trials`). A Prompt answer and a carb write change what
each reads: the findings, the guidance and the Focus list's pinnable Patterns
read the analysis, and the Trial roster's comparisons read the meals and the
Carb log. Neither write reads them back itself. The Queue and Changes read
them when next shown, drawn as they were until then. A Done pressed before
the Queue reads again carries the drawn card's token, so the engine refuses it
if the write moved the suggestion. The comment at `live.js:54-61` and #701's
design note are superseded. Changes' answer is forgotten, not dropped:
Changes keeps drawing it until its read lands, unlike after a Queue write
(ADR 610).

## Open questions for the operator

1. The Setting card prints its suggested value from the analysis beside the
   card, not from the suggestion a Done records. Rule 5 would print the
   recorded suggestion instead: same words, same place, one number traced to
   another served field. The lock's §4.2 says every number but the time block
   is the analysis slot's. Should the card print the suggestion a Done
   records? If task 1.6 shows the two never differ on the showcase or the case
   stores, the question still stands for the window where they are read at
   different revisions.
