# AGENTS.md — Harmonic

Local, advisory tuning of basal and carb ratio from a pump wearer's own
data. Self-contained: the data lands in a local SQLite file, the
model runs on that file, and nothing is sent anywhere. Harmonic works with
Tandem pumps using Control-IQ technology, reading from Tandem Source; it is an
independent project, not affiliated with Tandem Diabetes Care.

This file is the contributor and agent brief. `CLAUDE.md` is a symlink to it —
one document, whatever tool is reading.

## How work is merged

profile: reviewed

Every pull request is read and merged by a human. Nothing reaches `main`
unattended, and that is not a formality: Harmonic's output is **advisory
insulin-dosing guidance**, so a change that is plausible but wrong can
misadvise a real dose. Automated agents may open pull requests here; they do
not merge them.

The bare `profile:` line above is machine-read — keep it lowercase, at column
0, value unadorned.

Code contributions are not solicited (the licence is PolyForm Noncommercial
1.0.0 — source-available, and sole ownership is deliberate). Bug reports and
feature requests on the issue tracker are welcome, and are the point of a
public tracker.

## Install, test, run

**Install.** [uv](https://docs.astral.sh/uv/), then:

```sh
uv sync --frozen --extra api --extra sync
npm ci && npm run build
```

The core — store, model, CLI — is deliberately stdlib-only. The `sync` extra
adds the live pull; the `api` extra adds the HTTP API and the web UI.

**Run.** `uv run harmonic serve` starts the API and the web UI on one port.
`README.md` has the full command set and the Docker path.

**The pull-request gate.** The backend runs over a built app, so build it first:

```sh
npm ci && npm run build                    # required before the backend and the smoke test
uv run python -m pytest                    # backend, stdlib unittest over the built app
node --test 'frontend/**/*.test.js'        # the dependency-free frontend tests
npm run test:ui                            # the component library's Storybook suite
uv run python scripts/smoke_app.py         # the server serves the built app and an API answer
# the app job: the live adapter's contract tests and the one browser smoke test
uv run python scripts/smoke_app.py --then sh -c 'node --test frontend/app.browser.test.mjs && node --test frontend/ui/app/live.contract.test.mjs'
uv run python scripts/smoke_app.py --case c3-trial --then node --test frontend/ui/app/live.contract.test.mjs
uv run python scripts/smoke_app.py --case c3-ic-trial --then node --test frontend/ui/app/live.contract.test.mjs
uv run python scripts/smoke_app.py --case pattern-correction-fold --then node --test frontend/ui/app/live.contract.test.mjs
uv run python scripts/smoke_app.py --case basal-and-carb-ratio-lower --then node --test frontend/ui/app/live.contract.test.mjs
uv run python scripts/smoke_app.py --case pattern-correction-collapse --then node --test frontend/ui/app/live.contract.test.mjs
uv run python scripts/smoke_app.py --case behavioral-missed-meal --then node --test frontend/ui/app/live.contract.test.mjs
uv run python scripts/smoke_app.py --case pattern-meal-two-causes --then node --test frontend/ui/app/live.contract.test.mjs
uv run python scripts/smoke_app.py --case prompt-last-day --then node --test frontend/ui/app/live.contract.test.mjs
uv run python scripts/smoke_app.py --case basal-lower-after-edit --then node --test frontend/ui/app/live.contract.test.mjs
npx --yes @fission-ai/openspec@1.14.0 validate --all --strict # OpenSpec requirements and changes
python3 scripts/check_adr_numbers.py       # decision-record naming guard
python3 scripts/check_owned_identifiers.py # product-name guard
python3 scripts/check_public_allowlist.py  # publishable-tree guard
t=$(mktemp -d) && python3 scripts/build_public_tree.py "$t" && \
  python3 scripts/check_public_links.py "$t" && python3 scripts/scan_public_tree.py "$t"  # public-tree scan
```

**The Storybook suite is the frontend gate** (#495). `npm run test:ui`
type-checks `frontend/ui`, builds its Storybook and renders every story in
Chromium, after its play, against the prechecks in `frontend/ui/prechecks.js`:
no sentence, only allowed words, one size per control role, one primary, every
number traced to the served field it prints, and nothing scrolling but a page.
It then walks each story with the keyboard (#582, ADR 582): every tap target
reached by Tab with a role and a name, a visible focus, Tab in reading order,
each sheet or popover taking focus, holding Tab inside it while open (marked
modal only when nothing beside it takes a tap), closing on Escape and returning
focus to its trigger, a 44 px phone target, a pinned bar keeping
its own taps, and a status in a live region; and checks the colour tokens'
contrast once. An exemption lives in that file's allowlists, with its reason.
The gate probes under `frontend/ui/gate/` draw each defect on purpose and
fail if the walk stops finding it; a new walk rule ships with its probe, and a
new probe joins the runner's list (`GATE_PROBES`), which fails the run when a
listed probe is not built.
Its Playwright comes from `PLAYWRIGHT_MODULE`, or, unset, from
`scripts/ensure_browser_gate_env.py`, which provisions one cached copy. A missing
driver or build fails closed, naming what is missing.

**The smoke test** (`scripts/smoke_app.py`) boots the one permitted offline
serve below — the synthetic QA store, `--no-fetch`, an empty token — and asks it
for `/`, the app's script, a tab's page path and `/api/status`. The image's own
smoke step runs the same probe against the container with `--url`.

**The sign-in check runs only in CI** (#534, ADR 534). CI's `sign-in` job serves
the same synthetic QA store with `--no-fetch`, sign-in configured against a real
Authelia whose certificate authority it trusts through `SSL_CERT_FILE` alone, and
`tests/sign_in/proof.py` signs a synthetic user in to Harmonic, reads a data
endpoint with the session, and has a tampered callback refused. It needs a
container runtime, so it is not part of the local gate; `tests/test_sign_in.py`
proves the server's own rules locally against a stand-in provider.

**The app against the engine: contract tests and one smoke, no ledgers** (#475,
ADR 475). The desk's frozen behaviour ledgers and browser replays are gone. In
their place, `smoke_app.py --then CMD` warms the scratch store's derived cache
through the server's own warm roster, boots the same serve and runs CMD against
it (`HARMONIC_URL`, `HARMONIC_CASE`); `--case NAME` serves a QA case store the
generator emits instead of the showcase.

- `frontend/ui/app/live.contract.test.mjs` reads the engine's real answers
  through the app's one client and the live adapter, in Node with no browser,
  and asserts each of the five tabs' screen models against literal values per
  store. The showcase covers every tab; `c3-trial` adds an active Trial,
  `c3-ic-trial` a maturing carb ratio Trial an earlier release retained (#554),
  `pattern-correction-fold` Day findings of five kinds,
  `basal-and-carb-ratio-lower` a queued carb ratio, `pattern-correction-collapse` a Pattern served as its
  one habit, with its case file, and a multi-cause drill-down whose Correction
  stacking cannot be focused (ADR 594), `behavioral-missed-meal` a standalone
  habit's card, pinned into a Focus on the habit itself and ended (ADR 528),
  `pattern-meal-two-causes` a Pattern that keeps its row with two causes,
  served largest harm first with each one's trace (ADR 593): its card opens
  the drill-down, and a Focus on its Late bolus cause watches that cause until
  it is ended (ADR 594), and `prompt-last-day` Day's Prompts' one-day reach: a
  low and a rise inside its last day are asked about, and a rise whose onset
  is just over the day, and a low before it, are not (ADR 693), and
  `basal-lower-after-edit` a basal slot reprogrammed inside the window, where
  the pooled and unpooled analyses differ: its Setting card prints the pooled
  analysis, and the suggestion it prints is the value its Done records
  (ADR 702 rule 5). The showcase
  and `pattern-correction-fold` hold their Prompts more than a day back, so
  they assert none. The Overview's Low events card is asserted on three: the
  showcase's rise against a previous window of none and its windows that draw
  no change, `c3-trial`'s no Lows, and `pattern-correction-fold`'s rise
  against a previous count above zero (#692). The showcase ends with a Day
  write: a False low through the adapter, after which a Snooze on the card
  drawn before it is refused and the Queue draws the engine's new answer
  (#702). A new screen-model fact is asserted here.
- `frontend/app.browser.test.mjs` is the one browser smoke test: the built app
  opens each of its five tabs once at 1440×900, and each draws its primary
  content with no skeleton and no Unavailable. Its context sends
  `Connection: close` (#507). It also holds the one check of the app's own
  shell, which no story loads: on a 390×844 phone, Log carbs and the Settings
  password sheet rise without the document ever scrolling, and at 844×340 the
  rail's last item and a pane's end can still be brought on screen (ADR 682). It is not where behaviour is tested; the
  Storybook suite and the contract tests are.

Both run in CI's `app` job, hand-listed. On the showcase they run one after
the other, the browser smoke first, as two `node --test` runs: the contract
test's Day write starts a recompute that would draw a tab stale under the
smoke, and one `node --test` runs its files side by side, in its own order.
They fail closed without a serve, and
the browser smoke fails closed without a driver. Their files are deliberately
outside the fast gate's `*.test.js` glob, because they need a server.

The backend job also runs five **drift checks**, so a committed
generator-authored artifact can never silently diverge from its generator. Four
are listed below; the component library's fixture generator reads inputs the
public tree excludes (the redesign lock and the QA store), so its `--check`
command lives in `.github/workflows/ci.yml`:

```sh
uv run python scripts/gen_chart_builder_fixtures.py --check
uv run python scripts/gen_qa_e2e_db.py --check
uv run python scripts/gen_findings_projection_fixtures.py --check
uv run python scripts/gen_missed_meal_comparison_fixtures.py --check
```

Every committed fixture in this repository is synthetic, and the contamination
scan will not let one ship unless it carries a provenance stamp from that scan's
closed set. Most carry a `_generated_by` + `_note` pair. The `authorized` +
`synthetic` pair is honoured only for a path `scripts/public_scan_config.txt`
names one by one, and it names none since the Diagnose demo set went (ADR 547). If you add
a fixture, add its generator and its `--check` step in the same change — a
fixture without a generator is how real data gets committed.

**Run only what a change touches; run each whole suite once, before the push.**
While iterating, run the stories a change touches (`UI_STORY=<id part>` narrows
`node scripts/ui-stories.mjs check` after `npm run build-storybook`) and the
backend test files it touches; one contract-test case is one `--case` run. Run
each complete suite exactly once per push, on the commit that will be pushed. Connor, 2026-09-10: "I spend all my life
waiting for replays and ledgers and CI to run" — this rule is the answer, not a
suggestion.

**A sandboxed agent cannot launch Chromium — escalate, do not diagnose.** Under
a seatbelt sandbox (Codex `workspace-write`, and anything else built on
`sandbox-exec`), the Storybook suite and the browser smoke die at launch with
`bootstrap_check_in org.chromium.Chromium.MachPortRendezvousServer.<pid>:
Permission denied (1100)`, surfacing as `browserType.launch: Target page,
context or browser has been closed`. That is the sandbox refusing Chromium's
Mach service registration, not a defect in the suite, the driver or the change
under test. Re-run the same command with escalated permissions; it passes.
There is no narrower fix: `--no-sandbox` and `--single-process` are Chromium's
own sandbox, not the outer one. Never report either as failing, and never
edit code to chase it, from a sandboxed run.

## The data boundary

Harmonic is built and tested against **synthetic fixtures**. Where a change
genuinely needs real-shaped evidence, ground it against **a local snapshot of
your own database — never a published one, and never a live pull.**

- **Never commit `tconnect-data/` or `.env`.** Both are gitignored. They hold
  one person's glucose and insulin history, and their pump-vendor credentials.
  No real patient data is ever committed to this repository.
- **Open a snapshot read-only.** `Store.open_readonly` leaves the file alone;
  plain `Store.open` writes WAL sidecars and migration DDL into it.
- **Never run normal `harmonic serve` or any `harmonic fetch` in automated
  work.** Normal startup fires a live OAuth login against the vendor (possibly
  2FA) and pulls real data; it cannot be exercised headless. There is exactly
  one permitted offline serve: the QA copy-then-serve command below for UI
  design and the smoke test. `--no-fetch` and the empty token are mandatory. The QA
  database is generated entirely by `scripts/gen_qa_e2e_db.py`:

  ```sh
  scratch="${TMPDIR:-/tmp}/harmonic-qa-e2e.sqlite"
  rm -f "$scratch" "$scratch-wal" "$scratch-shm" "$scratch.derived.sqlite"
  cp mockups/qa-e2e.synthetic/harmonic.sqlite "$scratch"
  npm ci && npm run build
  uv run harmonic serve --no-fetch --token '' --db "$scratch" --port 8765
  ```

  
  Exercise every other model path through tests and fixtures instead.

  For UI revision rounds, that same no-fetch serve of the built app is the
  safe surface for the live screens, beside the component library's Storybook
  for their locked states (#495).
- **Committed fixtures come from a committed generator**, and carry a
  provenance stamp saying so. Do not hand-write a fixture out of real data, and
  do not paste real values into a test.
- CI logs are public. Anything a gate prints, it prints to the world.

### Maintaining QA coverage eras

When an analyzer state or Finding changes:

1. Start with a manufactured `QaCase` recipe in `scripts/qa_e2e_cases.py`.
2. Materialize it and run `execute_case`; copy its complete serialized analyzer,
   queue, support, rest-window, history, behavioral, verdict-tally,
   finding-title, and uncaused-high row dump into literal `QaExpectation` values. Never derive an
   expected row or verdict from analyzer or projection output at assertion time.
3. Run the catalog-generated `test_case_<case name with hyphens replaced by
   underscores>` test.
4. Re-measure all five existing budgets without raising their limits: committed
   showcase size ≤25 MiB, showcase drift ≤30 s, focused QA suite ≤150 s,
   slowest generated case ≤30 s, and full pytest ≤2.5× the recorded chunk-1
   baseline (recorded in the active QA change's coverage appendix). A breach stops the work without changing the committed showcase.

To inspect one case through the production APIs, emit its uncommitted case store
(the generator reconciles an emitted case store as a sync leaves one, so its serve
admits a Focus as a synced install's does; the committed showcase is not
reconciled, #594):

```sh
uv run python scripts/gen_qa_e2e_db.py --case <name> --out <scratch path>
```

Use that path as the `cp` source in the QA copy-then-serve command above; keep
`--no-fetch` and `--token ''`. Never commit an emitted case store. Use the
showcase for whole-app layout, dense chronology, navigation, and mixed-state
composition. Use a named case store for one exact analyzer or Finding state,
including for isolated chart layout or interaction.

## Layout

- `ciq_autotune/store.py` — the local SQLite store (idempotent upserts,
  wall-clock time model). The Python package path is unchanged from before the
  project was named Harmonic; it is an internal identifier, not a product name.
- `ciq_autotune/sync.py` — `pull_from_tconnect`, the live pull (it paginates
  windows longer than 31 days, which the vendor rejects).
- `ciq_autotune/tandemsource_map.py` — typed Tandem Source events to store
  rows. Deliberately **dependency-free** (dispatches on `type(ev).__name__`,
  reads raw attributes) so the core imports without the `sync` extra. Keep it
  that way.
- `ciq_autotune/insulin.py` — reconstructed bolus insulin-on-board.
- `ciq_autotune/model.py` — the clean-window filter used by basal, backtest,
  and report.
- `ciq_autotune/analyzers/` — basal, carb ratio (I:C), and the behavioral
  detectors. Nothing estimates the correction factor (ADR 564). One versioned `AnalysisResult` comes out.
- `ciq_autotune/safety.py` — the caps and the support floors. Read "Safety
  invariants" below before changing anything here.
- `ciq_autotune/credentials.py` — encrypted credential storage, DB-first with a
  one-time `.env` fallback that seeds the table.
- `ciq_autotune/fetch_loop.py` — the hourly background fetch loop `serve` runs.
- `ciq_autotune/result_cache.py` — the in-process cache the heavy read
  endpoints answer from.
- `ciq_autotune/api.py` — the HTTP API (`api` extra), which also serves the one
  built shell on the same port: `frontend/dist/index.html` at `/` (the Queue)
  and the other four tabs' page paths, with its fingerprinted assets under
  `/assets`. The non-API route
  set is closed — every served page path is named, and any other path is a 404.
  Every data endpoint takes one caller check, `require_caller`: a session this
  server issued, or the exact token.
- `ciq_autotune/sign_in.py` — sign-in through an OpenID Connect provider
  (#534, ADR 534), mounted only when `HARMONIC_OIDC_ISSUER`,
  `HARMONIC_OIDC_CLIENT_ID`, `HARMONIC_OIDC_CLIENT_SECRET` and
  `HARMONIC_PUBLIC_URL` are all set: the session cookie, `/auth/sign-in`,
  `/auth/callback` and `/auth/sign-out`, and a page load without a session sent
  to sign in. Authlib does the protocol and itsdangerous signs the session; no
  password, token signature or session signature is checked by hand. The
  session key is `session.key` beside the credential key. Signing out always
  ends the session, and a cookie-only write must carry the public address's
  Origin, compared canonically.
- `frontend/` — the one Vite source root: the app, built with `base: '/'` and
  served by the Python process (ADR 416, #495). It is the component library in
  `frontend/ui/` — React components and the five screens locked in the
  redesign's lock doc, each with its Storybook stories —
  and the app that serves those screens (`frontend/ui/app/`). One
  authenticated client (`data.js`) and one router (`tab-routing.js`); a second
  client or router here is a duplicate implementation, not a convenience. Every
  model reads one seam (`frontend/ui/answers.ts`) with two adapters: the
  stories' generated answers (`fixtures.ts`) and the live engine's
  (`ui/app/live.js`). Only the stories import the fixtures, so the built app
  never carries them. The library's material is committed source
  (`material.css`, `fonts/`).
- `openspec/specs/` — fifteen capability specifications: what each part of the
  system is required to do, and why. The public "why" lives here.

**The result cache is coarse, and every write path must invalidate it.** Any
write calls `invalidate()` (or, for a follow-up write, `follow_up_written()`),
which bumps the cache and then starts the warm pass in the background. The
hourly fetch invalidates through `run_fetch_loop`'s `on_write`, and `serve` also
warms once at start (`warm_on_start`), so a restart is warm before its first
fetch lands, or when that fetch commits nothing. The warm roster is exactly what
the five tabs read, lightest screen first (the Overview's profiles, Meal size, the
low events and insulin cards and outcomes lead); a new screen read belongs in it. A new write endpoint that does
not invalidate leaves a stale cache.

**After a write, a fixed read answers from its predecessor, labelled (ADR 566).**
While the warm worker runs, a fixed result not yet computed for the current
revision is served at once from the newest one before the write, carrying
`input_data_age`, and its key is queued for the worker, which computes queued keys
before its next shape, lightest kind first (`_LIGHTEST`) — one thread per key,
never a second compute thread. A warm
shape always computes, and with no worker running the first read computes. The app
marks a screen drawn from such an answer `stale` and reads it again until it is
current; never draw one as current. Every window the Overview switches between is
a fixed result (outcomes, the live analysis, and the profiles, Meal size, the low
events and the insulin cards, each one result for all three windows), so a restart answers it from the
derived-results file. A deploy changes the source fingerprint, so after one everything is cold.

**A read a landing sync crosses answers its predecessor too (ADR 579).** A sync
commits window by window and invalidates only at its end, so a write can cross
every snapshot a read takes. A fixed read that loses every attempt answers its
labelled predecessor and queues its key; it fails, with its old error, only when
it has none. A result the cache holds for an earlier revision is not current
(`contains(key, validate=…)`). The findings snapshot (the Queue's findings,
guidance and Focus list) and the Trial roster are fixed results; a predecessor's
findings carry a generation no write admits, and every write reads the current
findings itself (`serve_stale=False`). The roster, whose preceding write is
usually the reader's own, waits for its current result after a write
(`while_computing=False`) and answers its predecessor only on a crossed read; so
does the active change's detail, which the roster warms right after the Trial
roster (#707). A warm shape or refresh a write crossed is no failure: the worker waits for the next
invalidation or read, then computes what it owes. Never add a per-endpoint retry
or fallback; route a new heavy read through `fixed()`.

**The Queue's case files are a fixed result, and the start fetch waits (ADR 581).**
The preparation and each finding's event-aligned case file are one fixed result
(`finding-case-files`). Its compute retains the in-memory preparation that every
other coordinate projects from, and a preparation of an earlier revision is not
retained. A case-file read naming a preparation that is no longer held is answered
from that fixed result when it is the Queue's coordinate. `serve` starts its fetch
loop once the start warm pass has gone idle, so the start fetch never commits
before every read has an earlier answer. That wait is bounded by the worker's task
ending and a ten-minute ceiling (`START_FETCH_CEILING_SECONDS`): a fetch that never
starts is a store that silently stops growing. Do not serve an older build's derived
results: the source fingerprint stays in every marker.

**The store keeps two revisions, and derived results key on the one their
builder reads (ADR 538).** The input revision advances on every write and is the
follow-up writes' concurrency token (durable requests, preferences, the
frontier). The recorded-data revision advances only on writes to what the
analysis reads — the stream upserts, settings captures, carbs, prompt answers, a
schema migration — and each writer says which it is (`recorded_data=` on
`_advance_revision`). The derived-results file and the fixed results are keyed by
the recorded-data revision; a fixed result whose builder reads follow-up state
passes `reads_follow_up=True` and is keyed by the input revision instead — today
only the watched change (`/api/outcomes/trend`).

**A follow-up write keeps what reads only recorded data.** A guidance preference
(snooze, restore) and a Focus, Trial or Plan lifecycle step — a Done on a Setting
card and its Undo among them (#518) — write only follow-up state: the
preference, Focus and follow-up records, the frontier, the Plan history, and the
input revision. `follow_up_written()` keeps every cached result named in
`_RECORDED_DATA_RESULTS` — the analysis and scenarios at every window, the
exposures, the time-of-day profile, the findings snapshot and its evidence
preparations, outcomes, the day navigator, the model-view, the timeline and the
catalog — and drops everything else and every case-file preparation, so a snooze
re-ranks the Queue without recomputing the findings. The guidance composes that
snapshot with the follow-up state it reads at the current input revision; a
Setting's Done state is read from the store on every guidance read and never
cached. Add a result to that list, or key it by the recorded-data revision, only
with a transitive proof that its builder reads none of the follow-up tables
(ADR 522, ADR 538; `tests/test_guidance_api.py` records every follow-up read
across them), and remove it the moment one does.

**One proven-safe exception invalidates nothing: saving credentials.** Only the
fetch's login and the uncached credentials read use them. The Plan draft's
exception went with the draft routes when a Done began recording the Plan itself
(#518). Do not add another without proving no cached compute reads the written
state.

The cache is in-process and single-`serve`: an out-of-process CLI `fetch` while
`serve` is up will not invalidate the running server.

## Safety invariants

These are the rules a wrong change misadvises a dose through. Read them before
touching `safety.py` or an analyzer.

**Basal: one predicate decides staging, and its floor is enforced inside
`safety.py`.** A basal slot stages into the Plan, moves the deliverable
schedule, and feeds the priority tally only when `SlotEstimate.asserts_move` is
true — all three read that one predicate. The support floor is
`safety._MIN_SUPPORTED_NIGHTS = 8`, and it is enforced **inside `_sign_tails`**:
a slot with fewer than eight informative nights gets p = 1.0 on both tails, so
`basal_sign_directions` never returns a supported direction for it.
`analyzers/basal.py` passes that per-slot verdict into `cap()` as
`supported_direction=`, and a `0` verdict downgrades the slot to
`Status.INSUFFICIENT` — which keeps the number and its confidence interval
visible while asserting no direction.

**Every setting kind also holds when its own range contains the current
value (ADR 489).** `Estimate.excludes(current)` — the served `lo`/`hi`, closed at
both ends — is one more condition inside each kind's one predicate: basal in
`cap()` beside the sign verdict and in `apply_harm` for a median-deferred
recurring-lows cut (a slot with no clean median has no range, so its full step
stands); carb ratio as `band_excludes_programmed`.
Both bounds are taken to the step the pump programs
that setting in before the comparison (ADR 716; `settings.basal_at_pump_step`,
`settings.carb_ratio_at_pump_step`): `excludes` takes the step as a required
argument, so every caller names its setting's. Never re-check the range in a
reader.

`cap()`'s separate `min_directional_days` parameter (default
`_MIN_DIRECTIONAL_DAYS = 3`) belongs to the **estimate/CI** rule in
`_insufficient`, which basal does not use; the only non-default caller of it in
the tree is a test. Do not describe the eight-night floor as passed in through
`min_directional_days` — it is not, and a change made on that belief edits a
parameter basal never reads.

**Carb ratio: the same shape, one predicate.** `analyzers/ic.ic_asserts_move`
is it. `analyze_ic` stamps `SegmentEstimate.asserts_move` per segment, and the
lever, the pump-profile schedule and the frontend's staging list all read that
one flag. `ic.py` imports exactly one name from `safety.py`,
`_MIN_SUPPORTED_BLOCK_RUNS` — the same floor of eight, applied to closed meal
runs.

**The correction factor is never estimated or advised (ADR 564).** Harmonic
computes no correction-factor estimate and serves no correction-factor Queue
card, Finding, Plan move, settling gate or Priority Lever. A set-aside correction factor reads as
an absent row named "Correction factor", a recorded correction-factor Plan
keeps its name in Plan history, and a correction-factor edit on the pump is a
Trial that shows its outcomes and advises nothing. Do not add a correction-factor
staging path back; a proposal to revisit it starts from new identification
evidence (ADR 564 rule 2).

**Put any hold in the backend predicate, never in a frontend gate.** The
frontend re-derives no floor, no threshold and no direction for any parameter;
it reads the backend's `safety_status` / `asserts_move` verdicts. Both the
basal and the carb-ratio versions of this bug recurred repeatedly, because each
fix patched a frontend gate while the backend deliverable kept injecting the
move underneath.

**Test analyzer output, not a hand-set flag.** The tests that missed the basal
bug stayed green because their fixtures hand-set thin slots to
`asserts_move: false` — encoding the very assumption that was false. Assert on
analyzer output built from N nights.

## Tandem Source data facts

Hard-won, and expensive to re-derive.

- **Basal** is `LidBasalDelivery`, emitted every 5 minutes. It carries
  `commandedRate` (delivered), `profileBasalRate` (programmed), `algorithmRate`
  and `commandedRateSource` (Suspended / Profile / Temp / Algorithm). That last
  field is what makes it possible to separate the algorithm's activity from the
  programmed profile — the whole basis of the model.
- **CGM** is `LidCgmData{Gxb,G7,Fsl2}`, roughly 288 readings a day. Not
  `LidBgReadingTaken`, which fires about eight times a day and was an early
  mis-source.
- **Timestamp CGM by `egvTimestamp`, not `eventTimestamp`.** `eventTimestamp`
  is when the pump *stored* the reading; after a sensor reconnect the missed
  readings are backfilled in one dump sharing a single store time, so keying on
  it collapses the batch and re-opens the very gap it was meant to close.
  `egvTimestamp` is seconds since the 2008 Tandem epoch, and is the reading's
  true 5-minute-spaced time. Backfilled readings carry `cgmDataType=[1]` and a
  nonzero `interval`; live ones carry `cgmDataType=[0]`, `interval=0`.
- **`egvTimestamp` is pump-LOCAL, not UTC — do not "localize" it.** Decoded, it
  equals the vendor's `pumpDateTime` to the second and matches the vendor UI.
  Tagging it UTC makes the normalizer convert an already-local time a second
  time, landing every reading the pump timezone's offset early — seven hours
  for a pump in a UTC-7 zone, which slides a whole evening into the afternoon
  and hides it from the analyzers. **The two feeds live in different zones:**
  event `eventTimestamp` is UTC and tz-aware, so it is converted; CGM
  `egvTimestamp` is local and naive, so it passes through. Never hand
  `normalize_time` a local time tagged UTC.
- **The BFF `estimatedDateTime` field is genuinely UTC, and is a trap.** It is
  the correct instant, but the vendor UI labels it in a way that reads like
  local time, so eyeballing a capture makes CGM look hours later than it is.
  Reconcile CGM only by `egvTimestamp` / `pumpDateTime`.
- **The CGM feed can carry two records for one five-minute slot.** They sit
  seconds apart: either the same reading twice, or two disagreeing series side
  by side for hours. Each is a distinct vendor record, stable across re-pulls,
  so no key merges them. `Store.cgm_readings` collapses a slot to one reading
  and withholds the value where its records disagree (ADR 519). Read CGM only
  through it, never straight from the table.
- **Event tables are keyed on the pump's `seqNum`, not on a timestamp.** A
  delivery's `eventTimestamp` is not stable across pulls — the vendor re-decodes
  it a few seconds off from a prior generation — so keying on it lets a re-pull
  insert a jittered parallel copy instead of merging. That doubles every
  5-minute slot and roughly doubles reconstructed basal insulin. `seqNum` is monotonic and
  identical across pulls of the same event, so re-pulls merge losslessly while
  two genuinely distinct deliveries never conflate. This applies to
  `basal_events`, `bolus_events`, `iob_events` and `pump_events`.
- **`TIMEZONE_NAME` must match the pump's timezone.** It sets the wall clock
  every record is bucketed by, and a basal profile is a wall-clock schedule. A
  fetch refuses to run without it, and `normalize_time` raises
  (`TimezoneNotConfigured`) rather than convert a tz-aware timestamp against a
  silent UTC default. That silent default once stored a whole history at UTC
  wall time and doubled it as phantoms.
- **No dense insulin-on-board feed exists.** IOB rides only on sparse events, so
  the model reconstructs **bolus-only** IOB from the bolus log. Bolus-only, not
  basal+bolus, is what gives a clean ~0 threshold for "no bolus still acting".
- **The suggestion uses the MEDIAN** of clean delivered basal per slot, not the
  mean. Clean delivery is right-skewed — the algorithm adds corrective basal
  when glucose runs high but in range — and the mean over-suggests. The
  backtest confirmed this.
- **A standalone carbs-entered event does not exist on this feed.** Carbs from
  the pump ride on the bolus-request event only
  (`LidBolusRequestedMsg1.carbAmount` into `bolus_events.carbs`). The separate
  **manual carb log** (`carb_entries`, `prompt_responses`) holds *user-entered*
  unbolused carbs, and is threaded through the analysis purely as an
  **exclusion** signal to de-bias basal clean minutes and carb-ratio meals —
  never a modeling input,
  never a synthetic bolus, never sourced from the pump feed. The two streams are
  unrelated; do not conflate them.
- **Cancelled-bolus carbs are unrecoverable, and the pump-logs event filter
  never surfaced them.** The endpoint long ignored its event-code filter (then
  `eventIds`) and returned every code in the window, so there is nothing to
  fuzz for. Around 2026-09-30 the vendor began rejecting `eventIds` with HTTP
  400; it is now `eventCodes`, sent by `tconnectsync` ≥3.0.3 with the web app's
  own code list. Carbs persist only on a *confirmed* bolus. A bolus that was calculated and
  then backed out emits a BG-entry stamp with no carb field, and the vendor's
  own daily total excludes it too. Don't chase these.

## Dependency notes

- **Never re-vendor `tconnectsync`.** A local `tconnectsync/` directory shadows
  the installed package on `sys.path` and breaks the import. Harmonic depends on
  upstream `tconnectsync`, floored at `>=3.0.3` and pinned by `uv.lock`.
- **3.0.3 is the floor for fetching at all.** Below it every pump-logs request
  sends `eventIds`, which the vendor has rejected with HTTP 400 since about
  2026-09-30 — the hourly fetch fails and the store silently stops growing.
- **3.0.0 was the first hard floor, and a stale virtualenv hides why.** When Tandem cut
  over from the old reports API to the BFF endpoints, upstream fixed it
  natively, and 3.0.0 was the first tagged release carrying that. It also
  renamed every event field to camelCase (`currentGlucoseDisplayValue`,
  `egvTimeStamp`, `insulinDelivered`, `carbAmount`, `carbRatioRaw`, and the
  rest), which `tandemsource_map.py` reads. Nothing pins the *installed* package
  to the lock, so a stale virtualenv can sit on the old lowercase names — and
  because the mapper reads fields through `getattr(...)` defaults, a stale name
  does not crash, it silently drops data. Run `uv sync --extra sync` so the
  environment matches the floor. `tests/test_tandemsource_map_real.py` builds
  events through the real classes as a contract guard, and breaks loudly if
  upstream renames again.
- **Credentials resolve DB-first, `.env` second.** A `.env` hit seeds the
  encrypted table, so the fallback fires only once; after that, editing `.env`
  has no effect and credentials change only through the API. The password is
  encrypted at rest with Fernet, and the key lives beside the database at
  `tconnect-data/secret.key`, outside it. Losing the key means re-entering
  credentials, not losing data.
- **Sign-in rides Authlib over `httpx2`.** Since Authlib 1.8 its HTTP clients
  run on `httpx2`, and plain `httpx` is a deprecated fallback that warns, so the
  `api` extra pins `authlib`, `httpx2` and `itsdangerous`. `httpx` stays for
  FastAPI's `TestClient`. Both sign-in libraries need Python 3.11, so they carry
  that marker, and a server with sign-in configured on an older Python refuses
  to start, saying so. A private certificate authority is trusted through
  `SSL_CERT_FILE`, which `httpx2` reads; it replaces the default bundle rather
  than adding to it.

## Conventions

- **Backend tests** use stdlib `unittest`, run under pytest.
- **Read or validate YAML with `yq`** (mikefarah, v4), e.g.
  `yq '.jobs | keys' .github/workflows/ci.yml`, rather than ad-hoc PyYAML or uv
  installs.
- **Frontend tests** are the Storybook suite (`npm run test:ui`): every screen
  and component state is a story, and every behaviour a play, the live writes
  among them through fake writes that fail once. Pure logic in `.js` modules
  with no DOM dependency is tested with Node's built-in runner and no npm
  dependency (`node --test 'frontend/**/*.test.js'`). Backend pytest delivery
  tests need `npm ci && npm run build` first.
- **New behavior ships with a test through the public interface**, and — where
  it fits — one that failed first, for the right reason.
- **Match the surrounding code**: idiom, naming, comment density. No dead code
  and no speculative abstraction; build a seam when the second caller is real.
- **Domain terms come from `CONTEXT.md`.** It is the ubiquitous language: when
  an issue, test or report names a domain concept, use the term as defined there
  and steer clear of the listed synonyms. `DESIGN.md` is the visual system,
  `PRODUCT.md` the product frame.
- **Decision records live in an OpenSpec change's `design.md`**, because that is
  where this repository already records design — there is no `docs/adr/` tree,
  and a record written into one is a forked history, not a second home. A record
  is a section headed `## ADR <issue> — Title` in
  `openspec/changes/<change>/design.md`, where `<issue>` is the GitHub issue,
  ticket or pull request the decision came from; create the change directory if
  the work has none yet. Two records from one issue take distinct titles.
  `scripts/check_adr_numbers.py` enforces that identity in CI and fails on a
  reappearing `docs/adr/` record; an absent changes directory is a pass, so a
  repository with no recorded decisions yet is legal. Run it locally before
  pushing.
- **The product name is guarded.** `scripts/check_owned_identifiers.py` rejects
  the retired pre-Harmonic name in the identifiers Harmonic owns — the
  distribution and command names, the container image, the browser title, the
  rail wordmark, the design-system and glossary titles. It is deliberately not a
  repository-wide word search: the internal Python package path, the local data
  directory, upstream dependency and environment names, and factual
  vendor-compatibility prose all keep their existing spellings. The local
  database file keeps its legacy name too (`tconnect-data/ciq.db`) — unlike
  those, that one is an inconsistency rather than a decision: renaming it is
  owed as a data migration for existing self-hosted installs, not a
  documentation change, so it is deferred rather than settled.
- **Branch off a freshly fetched `origin/main`** for each piece of work, never a
  leftover local branch. Merges are squashed, so a merged branch shows as "ahead
  of main" forever — commit counts cannot tell you what has landed.

ui-surfaces: frontend/

## Review lessons

Recurring findings from past review rounds, distilled from the retired
reviewer-memory digest. Check a change against these before asking for review.

- **Keep policy in its owner.** Analyzer output owns advisory meaning,
  eligibility, evidence membership and canonical identity. Server and frontend
  code project or render those facts; they never re-derive them from estimates,
  bounds, labels or IDs. A second copy of a safety-adjacent fact is a defect.
- **Population is part of the contract.** Every displayed count, chart and
  conclusion names the same population and source window.
- **Stale beats falsely current.** On a failed or mismatched fetch, keep the last
  coherent state, mark it stale visibly, bound retries, and offer an explicit
  retry. Cached multi-endpoint views read one server-owned generation atomically.
- **One fact crosses four boundaries:** analyzer → server projection → generated
  fixtures and the app's screen models → shipped surface. Inventory every encoding and
  consumer before changing it, and split work at those boundaries.
- **`frontend/index.html` is a consumer.** It imports frontend modules directly
  and no node test loads it. A negative claim ("nothing imports this") needs an
  unfiltered whole-tree grep, not an `--include='*.js'` one.
- **Generated artifacts pin bytes.** A `--check` compares bytes, so an input
  edit must regenerate its output in the same change.
- **Synthetic state is fragile.** A serve over the committed synthetic
  database mutates it; restore it through the generator before committing, and stage by
  path, never `git add -A`.
- **Real data leaks through prose.** Never narrate the operator's own history in
  comments or pick test constants near a real reading; the contamination scan is
  the backstop, not the boundary.
- **Static presence is not runtime presence.** Selectors, series names and
  `getOption()` readbacks that look live in source can be absent when the page
  renders; only a live run proves them. An assertion that only ever ran under a
  retired theme or mode never proved the surviving one.
- **Review fixes as new attack surface.** When a narrow correction fails again,
  rewrite the step cleanly instead of patching it a second time.
