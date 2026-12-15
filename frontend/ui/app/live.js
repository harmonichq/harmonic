// The live adapter (#495): the engine's answers, read through the app's one
// client (frontend/data.js) and assembled into the shape the stories'
// generated answers have, the person's own under the `wearer` store every model
// reads. The app serves the result to the models (answers.ts). No fixture value
// stands in for a live one: the answers start empty, and a tab is shown only
// once its own reads have landed.
//
// Most answers are served as the API returns them; the models read a subset of
// their fields. Where the stories' fixture generator reshapes an answer, this
// does the same, and names the generator function it mirrors (gen_ui_fixtures,
// which the public tree excludes).
//
// THE READS ARE BOUNDED. The server answers one request at a time, so every
// read waits behind every other, and a read that fans out with the length of
// the history starves the rest (on a real history, a Prompts read waited 90 s
// behind the Changes tab's per-Focus reads). So:
// - each answer is read once and shared by every tab that shows it, and read
//   again only after a write that changes it, or on the tab's Retry;
// - a detail read is made only for what a screen draws: Changes reads at most
//   the active change's detail, never one per Focus or Trial; the Queue reads a
//   case file only for each Pattern it ranks, and for a standalone habit it
//   holds, whose row prints its case file's count (ADR 528);
// - the badges' reads (status, Prompts) are shared, and refreshed by the
//   writes that change them.
//
// Every write resolves only once what it changed has been read again, and a
// write that fails reads that again before it rejects, so a screen never shows
// a state the engine did not serve.
//
// THE ANSWERS ARE REMEMBERED (#522). With a `memory` (memory.js), each tab's
// answers are kept in the browser as they land, and a page refresh starts from
// them: `remembered(tab)` says a tab can draw at once, while its first read
// fetches it again behind what it shows. Saving a token `reset`s everything.
//
// AN EARLIER ANSWER IS NEVER SHOWN AS CURRENT (#566). Right after a sync the
// engine answers at once with its previous answer, labelled with how far that
// answer's data reaches (`input_data_age`), while it computes the new one, and
// while a sync is landing it answers the same way (#579): the Queue's findings,
// guidance and Focus list, and the Trial roster with the active change's detail,
// as well as the Overview's cards, its Low events card among them (#692). `behind(tab)` says a tab drew such an answer, and `catchUp(tab)` reads those
// answers again, after a pause that grows to a ceiling, while the page is visible and the tab is on screen,
// until each is current (#651). The Overview counts only what its selected window draws.
//
// A FAILED READ IS REMEMBERED (#652). A tab whose own read failed, or the Overview whose selected window's
// read failed, is `stale(tab)` until a read of the same thing begun after the failure, or the tab's Retry,
// succeeds; `stale` is also true while the tab is `behind`.
//
// Plain JS, with its client injected, so node --test drives it with a fake.
import { queued } from '../queue-order.js';

/** The account rows never print the address (lock, Settings: "never show a real email"). */
const MASK = '••••••••';
const WINDOWS = ['14', '30', '90'];
/** The Queue's and Changes' reads a Day write changes, which it forgets so each tab reads them again when next
 *  shown, drawing what it had until then (#702). The findings, the guidance with its pooled analysis (ADR 702
 *  rule 5) and the Focus list's pinnable Patterns read the analysis; the Trial roster's comparisons read the
 *  meals and the Carb log; `queue` and `changes` are the two tabs' composed reads. Changes' answer is forgotten,
 *  not dropped as after a Queue write (ADR 610). A Queue write names the card it was pressed on by the state
 *  token the screen drew it with, so a Done on a card drawn before the Day write is refused if that write moved
 *  its suggestion, and never records another (ADR 702). */
const DAY_FOLLOW_UP = ['queue', 'findings', 'guidance', 'analyze-pooled', 'focus', 'changes', 'trials'];
/** The Overview's reads a Day write changes, which it forgets so the Overview reads them again when next shown
 *  (#692). Both kinds change the analysis, which drops false lows by the Prompt answers and reads the Carb log,
 *  the 30 d basal estimate among it, and the basal estimates. A Prompt answer also changes the reads that drop
 *  false lows or count the answers: the low events, the profiles, Meal size and the outcomes. A carb write
 *  changes those that count the Carb log: the low events and the insulin (its Average daily carbs). Each
 *  also changes the Queue's and Changes' (DAY_FOLLOW_UP). */
const ANSWER_CHANGES = ['analyze', 'outcomes',
  ...WINDOWS.flatMap((w) => [`low-events ${w}`, `time-of-day ${w}`, `meal-size ${w}`, `basal ${w}`]),
  ...DAY_FOLLOW_UP];
const CARB_CHANGES = ['analyze', ...WINDOWS.flatMap((w) => [`low-events ${w}`, `insulin ${w}`, `basal ${w}`]),
  ...DAY_FOLLOW_UP];
/** The pauses before each read again of an answer the engine served from before its last sync (#566); after
 *  the last, each pause doubles, up to the ceiling, which repeats until it is current (#651, ADR 653). */
const CATCH_UP_MS = [1000, 2000, 4000, 8000, 15000, 30000];
const CATCH_UP_CEILING_MS = 300000;
const catchUpPause = (n) => (n < CATCH_UP_MS.length ? CATCH_UP_MS[n]
  : Math.min(CATCH_UP_MS.at(-1) * 2 ** (n - CATCH_UP_MS.length + 1), CATCH_UP_CEILING_MS));
/** The Overview's first window, and the analysis window the engine answers by default. */
const FIRST_WINDOW = '14';
const DEFAULT_ANALYSIS = '30';
/** A Pattern Focus watches the whole day, the window the Queue's findings read. */
const WHOLE_DAY = { start_min: 0, end_min: 1440 };
/** An empty span, so the carb log answers with its clock and no entry (#658). */
const NO_TIME = '2000-01-01T00:00:00';
const NO_STATUS = { last_attempt_at: null, last_success_at: null, last_error: null, last_error_label: null };

// The analysis and case-file answers, trimmed to what their cards draw (ADR 523), so
// the remembered answers hold no evidence a screen does not read.

/** gen_ui_fixtures._traces: a case file's trace chart, without its anchor lists. */
const cohort = ({ episodes, points }) => ({ episodes, points });
const traceChart = ({ anchor, window_min, pattern, typical }) => ({
  anchor, window_min, pattern: cohort(pattern), typical: { points: typical.points },
});

/** gen_ui_fixtures._case_file: a case file as its card reads it: a Pattern's trace chart (ADR 523), and a
 *  standalone habit's with the count its card prints, the habit's own claimed of its denominator (ADR 528). */
const caseFile = (subject, { summary, traces }) => (subject.startsWith('habit:')
  ? { summary: { claimed: summary.claimed, denominator: summary.denominator, noun: summary.noun }, traces: traceChart(traces) }
  // A Pattern's case file also draws each cause, in the engine's order, against its one Typical (ADR 593).
  : { traces: { ...traceChart(traces),
    causes: traces.causes.map(({ subject: cause, pattern }) => ({ subject: cause, pattern: cohort(pattern) })) } });

/** gen_ui_fixtures._ic_blocks: the carb-ratio blocks the engine stages a move for, with the runs they count. Their
 *  suggestion is the guidance candidate's action, which a Done records (ADR 702 rule 5). */
const icBlocks = (blocks) => blocks.filter((b) => b.asserts_move).map((b) => ({
  block_id: b.block_id, start_min: b.start_min, end_min: b.end_min, current_values: b.current_values,
  estimate: { value: b.estimate.value, lo: b.estimate.lo, hi: b.estimate.hi },
  evidence: { counted_runs: b.evidence.counted_runs },
}));

/** gen_ui_fixtures._queue_store's basal: the slots the engine stages a move for, with their nights. */
const stagedSlots = (basal) => basal.filter((b) => b.asserts_move).map((b) => ({
  slot: b.slot, label: b.label, current: b.current, estimate: b.estimate, days: b.days,
  evidence: { night_roster: b.evidence.night_roster.map(({ date, delivered_rate, programmed_rate }) =>
    ({ date, delivered_rate, programmed_rate })) },
}));

/** gen_ui_fixtures._basal_slots: the day's 48 slots, as the Overview's basal card reads them. */
const basalSlots = (basal) => basal.map((b) => ({
  slot: b.slot, current: b.current, asserts_move: b.asserts_move, direction: b.direction,
  estimate: b.estimate && { value: b.estimate.value, lo: b.estimate.lo, hi: b.estimate.hi },
}));

/** gen_ui_fixtures._meal_size: the Meal size card's answer for one window: each size as served (its count and
 *  percentiles, #570), the window kept to its days (null for a store with no readings), and the hours At 3 h is
 *  read at (#501, #565). */
const mealSizes = ({ window, horizon_hours, sizes }) => ({
  window: window && { data_days: window.data_days },
  horizon_hours,
  sizes,
});

/** gen_ui_fixtures._insulin: the Insulin summary's and the Bolus review's answer for one window, trimmed to the
 *  shape ADR 632 serves (#634). */
const insulinFigures = ({ window, delivery_days, daily_dose, basal, bolus, boluses, carbs, by_type, by_method }) => ({
  window, delivery_days, daily_dose, basal, bolus, boluses, carbs, by_type, by_method,
});

/** gen_ui_fixtures._low_event: the Low events card's answer for one window, trimmed to the shape ADR 692 serves
 *  (#692). */
const lowEventFigures = ({ window, lows, previous, answers, carb_logged_lows, preempted_lows, observed_days }) => ({
  window, lows, previous, answers, carb_logged_lows, preempted_lows, observed_days,
});

/** The model-view trimmed to what the Day chart marks: the day's findings,
 *  each anchor's time, kind and glucose and the habits it counts toward
 *  (mirrors gen_ui_fixtures.model_view_marks). */
export function modelViewMarks(view) {
  return {
    date: view.date,
    findings: view.findings.map(({ t, kind, bg, levers }) => ({
      t, kind, bg, levers: levers.map(({ lever, title }) => ({ lever, title })),
    })),
  };
}

/** A prompt trimmed to what a PromptCard draws: its identity, the reading it
 *  is about and when, the readings around it, and its answer; never the
 *  engine's question and context sentences, so the browser remembers only
 *  what is shown (mirrors gen_ui_fixtures.prompt_marks). */
export function promptMarks({ detector, anchor_t, key_t, key_bg, cgm, answer }) {
  return { detector, anchor_t, key_t, key_bg, cgm, answer };
}

/**
 * @param {{ client: object, glossary: object[], memory?: { load: Function, save: Function },
 *   pause?: (ms: number) => Promise<void>, visible?: () => boolean }} deps —
 *   the client namespace (frontend/data.js makeDeps), §1.5's rows for the
 *   Glossary page, where the answers are remembered (memory.js), if anywhere,
 *   how `catchUp` waits between its reads, and whether the page is visible.
 */
export function createLive({ client, glossary, memory = null,
  pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); }),
  visible = () => globalThis.document?.visibilityState !== 'hidden' }) {
  const empty = () => ({
    status: { ok: NO_STATUS },
    prompts: [],
    outcomes: {},
    queue: { wearer: { guidance: { candidates: [] } } },
    overview: { wearer: { time_of_day: {}, analyze: {}, meal_size: {}, insulin: {}, low_events: {} } },
    changes: {},
    day: { states: {}, days: {}, prompts: {}, months: {} },
    settings: { credentials: {}, status: {}, pump_settings: {} },
    glossary,
    states: {},
  });
  const answers = empty();

  // The tabs (and Settings' parts) whose answers have landed, kept with them,
  // and those drawn from an earlier visit's answers and not yet read again.
  const kept = memory?.load();
  if (kept?.answers) Object.assign(answers, kept.answers, { glossary });
  const landed = new Set(kept?.answers ? kept.tabs : []);
  const fromMemory = new Set(landed);
  const remember = (tab) => {
    if (tab) {
      landed.add(tab);
      fromMemory.delete(tab);
    }
    memory?.save({ tabs: [...landed], answers });
  };

  // One promise per answer: in flight or landed, shared by every reader. Each answer is a `run`, which reads it,
  // and a `land`, which draws it and notes whether it is behind. Each is kept beside the answer, so one that
  // landed behind the engine can be read again.
  // ONLY THE NEWEST READ OF AN ANSWER LANDS (#677, #702). An answer forgotten while its read is in flight, by a
  // write, a catch-up or a Retry, is read again; the earlier read is superseded. Whenever it settles, success or
  // failure, it draws nothing, notes nothing, and hands its callers the newest read of its key instead, beginning
  // one if that has been forgotten too: a tab whose read was superseded resolves, or fails, only with the read
  // made since, and is remembered only with what that read drew. A failed read is forgotten, so the next read
  // asks again.
  const reads = new Map();
  const runs = new Map();
  const begun = new Map();
  const once = (key, run, land = (answer) => answer) => {
    runs.set(key, [run, land]);
    if (!reads.has(key)) {
      const n = (begun.get(key) ?? 0) + 1;
      begun.set(key, n);
      const newest = () => begun.get(key) === n;
      const newer = () => once(key, ...runs.get(key));
      reads.set(key, run().then(
        (answer) => (newest() ? land(answer) : newer()),
        (error) => (newest() ? Promise.reject(error) : newer()),
      ).catch((error) => {
        forget(key);
        throw error;
      }));
    }
    return reads.get(key);
  };
  /** The Queue's analysis is the one its guidance is built from, so whatever forgets either forgets both: a
   *  Queue write, a catch-up, a Retry and a failed read read them again together, and a Setting card never
   *  prints one revision's suggestion beside another's number, nights and dots (ADR 702 rule 5). */
  const TOGETHER = { guidance: 'analyze-pooled', 'analyze-pooled': 'guidance' };
  const forget = (...keys) => keys.flatMap((key) => [key, TOGETHER[key] ?? []].flat())
    .forEach((key) => reads.delete(key));

  // The reads whose answer the engine served from before its last sync (#566).
  const behindReads = new Set();
  /** Note whether `answer`, read under `key`, is the engine's previous answer; return it. Only a read's `land`
   *  notes, so only the newest read of a key marks it. */
  const served = (key, answer) => {
    if (answer?.input_data_age) behindReads.add(key);
    else behindReads.delete(key);
    return answer;
  };
  /** A read that draws nothing itself: its answer, noted under its own key. */
  const plain = (key, fetch) => once(key, fetch, (answer) => served(key, answer));

  // --- The answers, each read once ------------------------------------------

  const guidance = () => plain('guidance', () => client.fetchGuidance());
  const findings = () => plain('findings', () => client.fetchDiagnoseFindings());
  /** The analysis at the engine's default window, 30 days: the Overview's 30 d basal estimate. */
  const analyze = () => plain('analyze', () => client.fetchAnalysis());
  /** The pooled 30 d analysis the guidance is built from: the Queue's, so a Setting card prints the analysis its
   *  suggestion comes from (ADR 702 rule 5). */
  const pooled = () => plain('analyze-pooled', () => client.fetchAnalysis(Number(DEFAULT_ANALYSIS), { pool: true }));
  const trials = () => plain('trials', () => client.fetchVerifyTrials());
  const focus = () => plain('focus', () => client.fetchFocuses());
  const status = () => once('status',
    // A refusal is the engine's answer (ADR 534), which the newest read lands: the held status says not signed
    // in from then on, and is remembered so. Any other failure leaves what is held.
    () => client.fetchStatus().then((ok) => ({ ok }),
      (error) => { if (error?.status === 401) return { refused: error }; throw error; }),
    ({ ok, refused }) => {
      if (refused) {
        answers.status.ok = { ...answers.status.ok, signed_in: false };
        remember();
        throw refused;
      }
      answers.status.ok = ok;
    });
  /** The Prompts the Day screen draws: its Lows and its Rises (#529), each trimmed to its card. */
  const prompts = () => once('prompts',
    async () => ({ asked: answerWrites, list: (await client.fetchPrompts()).map(promptMarks) }),
    ({ asked, list }) => {
      answers.prompts = list;
      // A saved answer this read began after is now served answered, so it is held no longer (#677).
      answering.forEach((held, id) => { if (held.saved !== null && held.saved <= asked) answering.delete(id); });
    });
  const navigator = () => once('navigator', () => client.fetchDayNavigator(), (weeks) => {
    answers.overview.wearer.day_navigator = weeks;
  });
  /** Another month's weeks, read once when the Day screen steps to it. The month the
   *  navigator already holds is not read again. */
  const month = (iso) => once(`month ${iso}`,
    async () => {
      await navigator();
      return answers.overview.wearer.day_navigator.month === iso ? null : client.fetchDayNavigator(iso);
    },
    (weeks) => { if (weeks) answers.day.months[iso] = weeks; });
  /** The glucose profile over one window, read when the Overview first shows it. */
  const timeOfDay = (window) => once(`time-of-day ${window}`, () => client.fetchExploreTimeOfDay(Number(window)),
    (answer) => { answers.overview.wearer.time_of_day[window] = served(`time-of-day ${window}`, answer); });
  /** gen_ui_fixtures._windows: one window's 48 basal slots, for the Overview's basal estimate. The 30 d
   *  analysis is the default one, unpooled. */
  const basal = (window) => once(`basal ${window}`,
    () => (window === DEFAULT_ANALYSIS ? analyze() : client.fetchAnalysis(Number(window))),
    (answer) => {
      answers.overview.wearer.analyze[window] = { basal: basalSlots(served(`basal ${window}`, answer).basal) };
    });
  /** The Meal size card over one window, read when the Overview first shows it (#501, #565). */
  const mealSize = (window) => once(`meal-size ${window}`, () => client.fetchMealSize(Number(window)),
    (answer) => { answers.overview.wearer.meal_size[window] = mealSizes(served(`meal-size ${window}`, answer)); });
  /** The Insulin summary and the Bolus review over one window, read when the Overview first shows it (#634). */
  const insulin = (window) => once(`insulin ${window}`, () => client.fetchInsulin(Number(window)),
    (answer) => { answers.overview.wearer.insulin[window] = insulinFigures(served(`insulin ${window}`, answer)); });
  /** The Low events card over one window, read when the Overview first shows it (#692). */
  const lowEvents = (window) => once(`low-events ${window}`, () => client.fetchLowEvents(Number(window)),
    (answer) => {
      answers.overview.wearer.low_events[window] = lowEventFigures(served(`low-events ${window}`, answer));
    });
  /** What the Overview reads for a window it shows: its profile, its basal estimate, its Meal size, its Low
   *  events card and its insulin cards. */
  const overviewWindow = (window) => Promise.all([timeOfDay(window), basal(window), mealSize(window),
    lowEvents(window), insulin(window)]);
  const outcomes = () => once('outcomes', () => Promise.all(WINDOWS.map((w) => client.fetchOutcomes(Number(w)))),
    (windows) => {
      served('outcomes', windows.find((answer) => answer?.input_data_age));
      answers.outcomes = Object.fromEntries(WINDOWS.map((w, i) => [w, windows[i]]));
    });

  /** gen_ui_fixtures._cases: each subject's case file, by its key (a Pattern's, or a habit's lever): a
   *  Pattern's is its own subject, a habit's its finding (ADR 528). `earlier` is the earlier answer among them,
   *  if any: with no subject, none. */
  async function cases(subjects) {
    if (subjects.length === 0) return { files: {}, earlier: undefined };
    const preparation = await client.fetchDiagnoseFindingCasePreparation();
    // The case files, like the Queue's other reads, can be an earlier answer (#581).
    const earlier = [preparation];
    const files = {};
    await Promise.all(subjects.map(async (subject) => {
      const [kind, key] = subject.split(':');
      let answer;
      try {
        answer = await client.fetchDiagnoseFindingCase({ projection_id: preparation.projection_id,
          finding_id: kind === 'habit' ? `finding:${key}` : subject, alignment: 'event' });
      } catch (error) {
        if (error?.status === 404) return; // no inspectable member: no chart, no impact line
        throw error;
      }
      earlier.push(answer);
      files[key] = caseFile(subject, answer);
    }));
    return { files, earlier: earlier.find((answer) => answer?.input_data_age) };
  }

  /** The Queue, composed with `held`, the roster it already holds, after a Queue write (ADR 610), or with the
   *  roster read now. Each of its reads is the newest of its own key, so a sub-read forgotten and read again
   *  while the Queue's read is in flight hands it the read made since; one read again once it is begun, before
   *  the Queue lands, has the Queue composed again (#702). A Queue read superseded meanwhile reads no case file. */
  const composeQueue = (held) => async () => {
    const self = begun.get('queue');
    const parts = ['findings', 'guidance', 'analyze-pooled', ...(held ? [] : ['trials']), 'focus'];
    const partsBegun = () => parts.map((key) => begun.get(key)).join();
    for (;;) {
      // A part begun again before the others land is awaited again, so the case files are read once.
      let since;
      let drawn;
      do {
        const reading = [findings(), guidance(), pooled(), held ?? trials(), focus()];
        since = partsBegun();
        drawn = await Promise.all(reading);
      } while (partsBegun() !== since && begun.get('queue') === self);
      const [found, guided, analysis, roster, focused] = drawn;
      if (begun.get('queue') !== self) return null;
      // Only the Patterns the Queue ranks open into a card; a snoozed one is a row. A habit's row, snoozed
      // or not, prints the count its case file serves.
      const habits = guided.candidates.filter((c) => c.kind === 'habit' && c.admitted).map((c) => c.subject);
      const ranked = guided.candidates
        .filter((c) => c.kind === 'pattern' && c.admitted && !c.preference.set_aside).map((c) => c.subject);
      const files = await cases([...ranked, ...habits]);
      if (partsBegun() === since) return { found, guided, analysis, roster, focused, habits, ...files };
    }
  };
  const landQueue = ({ found, guided, analysis, roster, focused, habits, files, earlier }) => {
    // The Queue draws from before the engine's last sync whenever one of its case files or its parts does, so
    // it is marked until it is composed again from current answers; with neither, nothing marks it (#566, #581).
    served('queue', earlier ?? [found, guided, analysis, roster, focused].find((answer) => answer?.input_data_age));
    // gen_ui_fixtures._queue_store: the rows a Queue component reads, among them every admitted setting block
    // and each admitted standalone habit's own row, which its card's tone is read from (ADR 528).
    const habitRows = new Set([...found.outcome_patterns
      .filter((p) => p.collapse === 'collapse_to_member' && p.action)
      .map((p) => `finding:${p.action.split(':')[1]}`), ...habits.map((s) => `finding:${s.split(':')[1]}`)]);
    const rows = found.rows.filter((r) => r.kind === 'pattern' || r.claimed_by || habitRows.has(r.id)
      || (r.kind === 'setting' && r.members?.length));
    // A Pattern a held Restore draws back keeps the case file the Queue holds for it (ADR 629).
    const kept = answers.queue.wearer.cases ?? {};
    const restored = [...inFlight]
      .filter(([subject, write]) => write.kind === 'restore' && subject.startsWith('pattern:'))
      .map(([subject]) => subject.replace(/^pattern:/, '')).filter((key) => kept[key]);
    // The guidance lands with the rest of this read, never before it, so no card is drawn from two reads (ADR 702).
    answers.queue.wearer = {
      findings: { outcome_patterns: found.outcome_patterns, rows },
      // gen_ui_fixtures._queue_store's candidate: preference and decision flattened, and the Queue's order rule
      // (queue-order.js).
      guidance: {
        candidates: guided.candidates.map((c) => {
          const flat = {
            ...c,
            set_aside: c.preference.set_aside,
            decided_at: c.decision?.decided_at ?? null,
            acknowledgment: c.acknowledgment ?? null,
          };
          return { ...flat, queued: queued(flat) };
        }),
      },
      analyze: { basal: stagedSlots(analysis.basal), ic_blocks: icBlocks(analysis.ic_blocks) },
      trials: roster,
      focus: focused,
      cases: { ...Object.fromEntries(restored.map((key) => [key, kept[key]])), ...files },
    };
  };
  /** The Queue's read is always the one that reads its roster: a Queue write's read, composed with the roster it
   *  holds, is never the one a read superseded since begins again (ADR 610). */
  const queue = (held) => {
    const read = once('queue', composeQueue(held), landQueue);
    runs.set('queue', [composeQueue(), landQueue]);
    return read;
  };

  /** gen_ui_fixtures._focus_tracking: a Focus's comparison, as its card reads it. */
  function tracking(comparison) {
    if (!('readiness' in comparison)) return { availability: comparison.availability };
    return {
      readiness: comparison.readiness.after,
      adherence: comparison.adherence,
      outcomes: comparison.outcomes.filter((r) => ['tir', 'tbr', 'tar', 'peak', 'nadir'].includes(r.key)),
    };
  }

  /** gen_ui_fixtures._comparison: the active Trial's comparison, kept to what Changes draws (its availability,
   *  outcome rows, each arm's meals, trace and Control-IQ delivery), so the browser remembers no raw episode. */
  function trimmed(comparison) {
    const arms = (served, pick) => Object.fromEntries(Object.entries(served ?? {}).map(([arm, value]) => [arm, pick(value)]));
    return {
      availability: { state: comparison.availability.state },
      outcomes: comparison.outcomes,
      denominators: arms(comparison.denominators, (d) => ({ contributing_meals: d.contributing_meals })),
      views: arms(comparison.views, (view) => Object.fromEntries(
        ['trace', 'basal'].filter((key) => key in view).map((key) => [key, view[key]]))),
    };
  }

  // How many Queue writes were made and answered, and the last of them in order (#610): a Changes read
  // checks them, so it never lands an answer a Queue write crossed.
  let queueWritesMade = 0;
  let queueWritesAnswered = 0;
  let queueTail = Promise.resolve();

  /** gen_ui_fixtures._changes_store, for what the screen draws: every Trial on the roster (the active one and
   *  the previous ones, #524), the active Focus and every ended one. Only the active change takes a detail
   *  read: a Trial's retained comparison (its traces, metrics and meals), or a Focus's tracking. A previous
   *  change prints only what the roster serves.
   *  A read a Queue write crosses, one started while a write was unanswered or during which a write was
   *  made, is discarded and made again behind the Queue's writes, so Changes lands only an answer read
   *  after the last of them (#610). A roster read again while its active change is read, by the Queue's
   *  Retry or catch-up, has Changes read again too (#702). */
  const changes = () => once('changes', async () => {
    const self = begun.get('changes');
    const superseded = () => begun.get('changes') !== self;
    for (;;) {
      const made = queueWritesMade;
      const clear = queueWritesAnswered === made;
      const composed = await changesRead(superseded);
      if (composed === null) return null;
      const { rosterRead, ...read } = composed;
      if (clear && made === queueWritesMade && begun.get('trials') === rosterRead) return read;
      await queueTail;
    }
  }, ({ earlier, ...read }) => {
    // The roster and the active change's detail can each be an earlier answer (#579), and Changes is marked
    // until it is read again from current ones.
    served('changes', earlier);
    answers.changes.wearer = read;
  });
  /** One Changes read: none, once `superseded`, before the active change's detail is read. */
  async function changesRead(superseded) {
    const answer = await trials();
    // Changes reads one part, so the roster read it landed is the newest begun once it lands; one begun after
    // has it read again.
    const rosterRead = begun.get('trials');
    if (superseded()) return null;
    const { admission } = answer;
    const active = admission.active_kind === 'trial'
      ? answer.trials.find((t) => t.id === admission.active_id) : null;
    const reassessed = active && await client.fetchVerifyTrials({ selected: active.id, assessment: 'retained' });
    const comparison = reassessed && trimmed(reassessed.selected.reassessment.comparison);
    const pinned = admission.active_kind === 'focus'
      ? answer.focuses.find((f) => f.id === admission.active_id) : null;
    const tracked = pinned && await client.fetchVerifyTrials({
      kind: 'focus', selected: String(pinned.id), assessment: 'retained' });
    const detail = tracked && tracked.selected;
    return {
      rosterRead,
      earlier: [answer, reassessed, tracked].find((read) => read?.input_data_age),
      admission,
      input_revision: answer.input_revision,
      trials: answer.trials.map((t) => (t === active ? { ...t, reassessment: comparison } : t)),
      focuses: [
        ...(pinned ? [{ ...pinned, title: detail.title, lever_title: detail.lever_title,
          tracking: tracking(detail.reassessment.comparison) }] : []),
        ...answer.focuses.filter((f) => f.status !== 'active' && f.ending && 'kind' in f.ending),
      ],
      // The Settings a Done left waiting for the pump, served on the roster (#518).
      waiting: answer.waiting ?? [],
    };
  }

  const credentials = () => once('credentials', () => client.fetchCredentials(), (stored) => {
    const account = { configured: stored.configured, region: stored.region, email: stored.email ? MASK : null };
    answers.settings.credentials = { set: account, unset: account };
  });
  const pump = () => once('pump', () => client.fetchPumpSettings(), (profile) => {
    answers.settings.pump_settings.wearer = profile;
  });

  const shift = (iso, days) => {
    const date = new Date(`${iso}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };
  /** One day's timeline, the carbs logged by hand on it, and what the engine
   *  counted on it, read when the day is picked. The carb log's clock is not
   *  kept with the day: Log carbs reads it fresh (`readClock`). */
  const day = (iso) => once(`day ${iso}`, async () => {
    const range = { start: `${iso}T00:00:00`, end: `${shift(iso, 1)}T00:00:00` };
    const [timeline, { now: _clock, ...carbs }, modelView] = await Promise.all([
      client.fetchTimeline(range), client.fetchCarbs(range), client.fetchModelView(iso)]);
    return { timeline, carbs, model_view: modelViewMarks(modelView) };
  }, (drawn) => { answers.day.days[iso] = drawn; });

  /** The Overview's selected window: the one `readWindow` last read. */
  let shownWindow = FIRST_WINDOW;
  /** The answers each tab shows; the NavBar's badges read status and the Prompts on every tab. */
  const TABS = {
    queue: { read: queue, keys: ['queue', 'findings', 'guidance', 'analyze-pooled', 'trials', 'focus'] },
    changes: { read: changes, keys: ['changes', 'trials'] },
    // The selected window, then the other two read behind it (#566), so a switch draws at once.
    overview: { read: () => {
      const first = shownWindow;
      return Promise.all([outcomes(), overviewWindow(first)]).then(() => {
        WINDOWS.filter((w) => w !== first)
          .reduce((before, w) => before.then(() => overviewWindow(w)), Promise.resolve())
          .then(() => remember(), () => undefined);
      });
    },
      // The 30 d basal estimate is the default analysis, which the Overview alone reads.
      keys: ['outcomes', 'analyze', ...WINDOWS.flatMap((w) => [`time-of-day ${w}`, `basal ${w}`, `meal-size ${w}`,
        `low-events ${w}`, `insulin ${w}`])] },
    // Day reads the engine's one target range, which every window's profile serves; the Overview's first.
    day: { read: () => Promise.all([navigator(), timeOfDay(FIRST_WINDOW)]),
      keys: ['navigator', `time-of-day ${FIRST_WINDOW}`] },
  };
  const BADGES = ['status', 'prompts'];

  /** Whether `tab` has its answer to draw: a Queue write drops Changes' (#610), even while its badges land. */
  const drawable = (tab) => tab !== 'changes' || answers.changes.wearer !== undefined;
  /** The answers `tab` draws now: the Overview's selected window, with every window's outcomes, which its
   *  control reads; the 30 d basal estimate is the analysis. */
  const drawnKeys = (tab) => (tab === 'overview'
    ? ['outcomes', ...['time-of-day', 'basal', 'meal-size', 'low-events', 'insulin'].map((kind) => `${kind} ${shownWindow}`),
      ...(shownWindow === DEFAULT_ANALYSIS ? ['analyze'] : [])]
    : TABS[tab].keys);

  // What failed to be read, a tab or one Overview window (`window <w>`), each with the number of its last
  // failure, so a read begun before that failure does not clear it (#652).
  let failures = 0;
  const failed = new Map();
  const fail = (what) => (error) => {
    failures += 1;
    failed.set(what, failures);
    throw error;
  };
  const clear = (what, since) => { if ((failed.get(what) ?? 0) <= since) failed.delete(what); };

  /** Read what `tab` shows, and the badges; whatever has landed already is not read again. Changes whose
   *  answer was dropped meanwhile is read again, never landed without one. */
  const readAll = (tab) => Promise.all([TABS[tab].read(), status(), prompts()])
    .then(() => (drawable(tab) ? remember(tab) : readAll(tab)));
  /** `readAll`, remembering a failure, and clearing one it began after: the tab's, and the Overview's for
   *  the window it read. */
  const readTab = (tab) => {
    const since = failures;
    const first = shownWindow;
    return readAll(tab).then(() => {
      clear(tab, since);
      if (tab === 'overview') clear(`window ${first}`, since);
    }, fail(tab));
  };

  /** Retry: forget what `tab` shows, and the badges, and read them again. */
  const retryTab = (tab) => {
    forget(...TABS[tab].keys, ...BADGES);
    return readTab(tab);
  };

  /** Whether `tab` draws an answer the engine served from before its last sync (#566). */
  const behind = (tab) => drawnKeys(tab).some((key) => behindReads.has(key));

  /** Read again what `tab` draws from before the engine's last sync, and only that, after a pause that
   *  grows to a ceiling, until it is all current. It stops while the page is hidden or `onScreen` says the
   *  tab is no longer shown, for a catch-up asked for once it is again (#651). One catch-up per tab. */
  const catchingUp = new Map();
  const catchUp = (tab, onScreen = () => true) => {
    const going = () => visible() && onScreen();
    if (!catchingUp.has(tab)) {
      catchingUp.set(tab, (async () => {
        for (let n = 0; behind(tab) && going(); n += 1) {
          await pause(catchUpPause(n));
          if (!going()) return;
          const keys = drawnKeys(tab).filter((key) => behindReads.has(key));
          // A tab's own composed read (the Queue's, Changes') is composed again from them.
          forget(...keys, tab);
          await Promise.all([TABS[tab].read(), ...keys.map((key) => once(key, ...runs.get(key)))])
            .then(() => { if (drawable(tab)) remember(tab); }, () => undefined);
        }
      })().finally(() => catchingUp.delete(tab)));
    }
    return catchingUp.get(tab);
  };

  /** Settings is read in parts, so each draws as it lands rather than the screen waiting on the slowest:
   *  the sync status (the root's first row and the NavBar's alert), the account, and the pump profile.
   *  Nothing Settings draws reads the guidance. The Prompts badge is read beside them, never waited on. */
  const SETTINGS = {
    status: { read: status, keys: ['status'] },
    account: { read: credentials, keys: ['credentials'] },
    pump: { read: pump, keys: ['pump'] },
  };
  const settings = {
    read: (part) => SETTINGS[part].read().then(() => remember(`settings ${part}`)),
    /** Retry: forget what `part` shows and read it again. */
    retry: (part) => {
      forget(...SETTINGS[part].keys);
      return settings.read(part);
    },
    badges: prompts,
  };

  // --- Writes ----------------------------------------------------------------

  /** Run a write, then forget and read again what it changed, whether or not it saved. */
  async function write(run, keys, reread) {
    try {
      return await run();
    } finally {
      forget(...keys);
      await reread().then(() => remember(), () => undefined);
    }
  }

  /** A request identity for a durable write, kept across its Retries. Plain
   *  random bytes: crypto.randomUUID needs a secure origin, and a LAN address
   *  over http is not one. */
  const identities = new Map();
  function requestId(intent) {
    if (!identities.has(intent)) {
      const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
      identities.set(intent, Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(''));
    }
    return identities.get(intent);
  }

  const pad = (n) => String(n).padStart(2, '0');
  /** Now, on the wall clock the store keeps (`YYYY-MM-DD HH:MM:SS`). */
  function now() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  // What a Queue or Changes write changes: the guidance (with the Queue's analysis), the change roster, and both
  // screens' answers.
  const FOLLOW_UP = ['queue', 'changes', 'guidance', 'trials', 'focus', 'findings'];
  const both = () => Promise.all([queue(), changes()]);
  /** The day the Day screen last read, which a Prompt answer leaves for the app to read again (#610). */
  let onScreen;
  /** The Day screen's day read in flight, which the next day it asks for waits on (#655). */
  let dayTail = Promise.resolve();
  /** The days visited, which a carb write changes. */
  const shownDays = () => Object.keys(answers.day.days);
  const rereadDays = () => Promise.all(shownDays().map(day));

  /** Each Queue write's request, on the guidance (and Focus list) it reads as it is sent. A Done, a Snooze and a
   *  Focus also name the card they were made on by its `token`, the state token the screen drew it with, sent
   *  verbatim however long the write waits: the engine refuses one whose suggestion has since changed (ADR 702). */
  const SENDS = {
    snooze: async (subject, _lever, token) => {
      const { analysis_generation: generation } = await guidance();
      await client.setGuidancePreference(subject, { generation, state_token: token });
    },
    restore: (subject) => client.restoreGuidancePreference(subject),
    /** Done on a Setting card (#518): the subject's served suggestion is on the pump. */
    done: async (subject, _lever, token) => {
      const guided = await guidance();
      await client.recordDone({ subject, request_id: requestId(`done ${subject}`),
        input_revision: guided.input_revision, analysis_generation: guided.analysis_generation, state_token: token });
      identities.delete(`done ${subject}`);
    },
    /** Undo a Done: withdraw the subject's acknowledgment while it still waits for the pump. */
    undoDone: async (subject) => {
      const guided = await guidance();
      const { applied_at: appliedAt } = guided.candidates.find((c) => c.subject === subject).acknowledgment;
      await client.withdrawDone({ applied_at: appliedAt, request_id: requestId(`undo ${appliedAt}`),
        input_revision: guided.input_revision });
      identities.delete(`undo ${appliedAt}`);
    },
    /** Start a Focus on a Pattern, on one of its causes (`lever`, ADR 594), or on a standalone habit itself,
     *  whose Focus is its own, with no Pattern and no outcome window (ADR 528). A cause's request identity
     *  names its lever, so a Retry never reuses another cause's. */
    pin: async (subject, lever, token) => {
      const [guided, focused] = await Promise.all([guidance(), focus()]);
      const candidate = guided.candidates.find((c) => c.subject === subject);
      const target = candidate?.kind === 'habit' ? { lever: candidate.lever }
        : { pattern_key: candidate?.pattern_key ?? subject.replace(/^pattern:/, ''), ...(lever ? { lever } : {}),
          outcome_window: WHOLE_DAY };
      const intent = lever ? `pin ${subject} ${lever}` : `pin ${subject}`;
      await client.pinFocus({
        ...target, request_id: requestId(intent), input_revision: focused.input_revision, subject,
        analysis_generation: guided.analysis_generation, state_token: token,
      });
      identities.delete(intent);
    },
  };
  /** Each write's own Undo, both ways: a Restore and a Snooze undo each other, and a Done and its Undo. */
  const UNDONE_BY = { snooze: 'restore', restore: 'snooze', done: 'undoDone', undoDone: 'done' };

  // The Queue's writes (#610), sent one at a time in the order made, so each reads the guidance its write
  // before it left behind and none spends another's generation. The writes in flight and the refused ones
  // are held here, not by the screen, so a tab change neither brings back an item in flight nor loses a
  // refusal. A write in flight is held from the moment it is made with its kind and the time it was made,
  // the newest per subject, so the Queue draws the store as it will leave it (ADR 629); a Focus is held
  // apart, so a later write on its subject never hides it. A Queue write never reads the roster or Changes'
  // detail (ADR 610): it drops Changes' answer, and Changes reads its own when next shown.
  const inFlight = new Map();
  let focusing = null;
  let refused = [];
  let retrying = null;
  // How many writes the person made on each subject, and each one's kind by its number (`subject n`); a
  // Retry's re-send is none of them. The write that undoes a refused one is not sent, by its number, when
  // the engine would do nothing with it or refuse it: a Restore or an Undo after a refused Snooze or Done,
  // and a Done after a refused Undo, which the engine still holds. A Snooze after a refused Restore is sent,
  // so the engine stamps its decision time (ADR 629).
  const madeOn = new Map();
  const kinds = new Map();
  const unsent = new Set();
  // The refused writes the engine refused outright: a 4xx that is no conflict, which sending it again cannot
  // save. One is held only until the person makes a later write, or until Retry is refused again (ADR 666).
  const outright = new WeakSet();
  const refusedOutright = (error) => error?.status >= 400 && error.status < 500 && error.status !== 409;
  /** The number (`subject n`) of the first write's own Undo the person made after `write`, its `nth`, if any. */
  function undoneBy(write, nth) {
    for (let n = nth + 1; n <= madeOn.get(write.subject); n += 1) {
      if (kinds.get(`${write.subject} ${n}`) === UNDONE_BY[write.kind]) return `${write.subject} ${n}`;
    }
    return null;
  }
  // The case file of each Pattern a Restore puts back in the Queue, while it is read (ADR 629).
  const reading = new Map();
  /** Read a restored Pattern's case file beside its write, unless the Queue already holds it. It is merged into
   *  the Queue only while the Queue holds none for that Pattern: a Queue read landed since holds its own, of its
   *  own preparation, and this one is dropped (#702). */
  function readCaseFile(subject) {
    const key = subject.replace(/^pattern:/, '');
    if (reading.has(subject) || answers.queue.wearer.cases?.[key]) return;
    reading.set(subject, cases([subject])
      .then(({ files, earlier }) => {
        if (answers.queue.wearer.cases?.[key]) return;
        if (earlier) behindReads.add('queue');
        answers.queue.wearer.cases = { ...answers.queue.wearer.cases, ...files };
        remember();
      }, () => undefined)
      .finally(() => reading.delete(subject)));
  }
  const same = (a) => (b) => a.kind === b.kind && a.subject === b.subject && a.lever === b.lever;
  const dropChanges = () => {
    forget('changes', 'trials');
    delete answers.changes.wearer;
    landed.delete('changes');
    fromMemory.delete('changes');
  };
  /** Make `write`, or, `resent`, send a refused one again for Retry. */
  function queueWrite(write, resent = false) {
    queueWritesMade += 1;
    const pin = write.kind === 'pin';
    const held = pin ? { subject: write.subject, ...(write.lever ? { lever: write.lever } : {}) }
      : { kind: write.kind, at: now() };
    const nth = (madeOn.get(write.subject) ?? 0) + (resent ? 0 : 1);
    if (!resent) {
      madeOn.set(write.subject, nth);
      kinds.set(`${write.subject} ${nth}`, write.kind);
      refused = refused.filter((r) => !outright.has(r));
    }
    if (pin) focusing = held;
    else inFlight.set(write.subject, held);
    if (write.kind === 'restore' && write.subject.startsWith('pattern:')) readCaseFile(write.subject);
    dropChanges();
    remember();
    const run = queueTail.then(async () => {
      const retried = refused.some(same(write));
      try {
        if (resent || !unsent.delete(`${write.subject} ${nth}`)) {
          await SENDS[write.kind](write.subject, write.lever, write.token);
        }
        refused = refused.filter((r) => !same(write)(r));
      } catch (error) {
        // A refusal is held until it saves, or until Retry is refused outright, as when its subject is no
        // longer served (404). A write whose own Undo the person made after it is not held; any other later
        // write, a Snooze after a Focus among them, leaves a conflict held (ADR 629), and drops a refusal the
        // engine made outright (ADR 666).
        const undo = undoneBy(write, nth);
        if (undo && write.kind !== 'restore') unsent.add(undo);
        if (undo || (retried && refusedOutright(error))) refused = refused.filter((r) => !same(write)(r));
        else if (!retried) {
          if (refusedOutright(error)) outright.add(write);
          refused = [...refused, write];
        }
        throw error;
      } finally {
        queueWritesAnswered += 1;
        const roster = answers.queue.wearer.trials;
        forget(...FOLLOW_UP);
        await queue(roster).then(() => remember(), () => undefined);
        if (pin && focusing === held) focusing = null;
        if (!pin && inFlight.get(write.subject) === held) inFlight.delete(write.subject);
      }
    });
    queueTail = run.catch(() => undefined);
    return run;
  }
  // A Snooze, a Done and a Focus hold the state token of the card they were made on, so a Retry re-sends that
  // token, never another card's (ADR 702).
  const queueWrites = {
    snooze: (subject, token) => queueWrite({ kind: 'snooze', subject, token }),
    restore: (subject) => queueWrite({ kind: 'restore', subject }),
    done: (subject, token) => queueWrite({ kind: 'done', subject, token }),
    undoDone: (subject) => queueWrite({ kind: 'undoDone', subject }),
    pin: (subject, lever, token) => queueWrite({ kind: 'pin', subject, ...(lever ? { lever } : {}), token }),
    /** The newest write in flight on each subject, with its kind and when it was made; the Focus in flight;
     *  the refused writes, in the order made; and each restored Pattern's case file while it is read, which
     *  settles once it lands (ADR 629). */
    held: () => ({ inFlight: new Map(inFlight), focus: focusing, refused, reading: new Map(reading) }),
    /** Send every refused write again, in order; it resolves, once each is answered, with those that saved.
     *  A Retry pressed while one is in flight sends nothing more, and resolves with it. */
    retry: () => {
      retrying ??= Promise.all(refused.map((write) => queueWrite(write, true).then(() => write, () => null)))
        .then((sent) => sent.filter(Boolean)).finally(() => { retrying = null; });
      return retrying;
    },
  };

  const changesWrites = {
    /** End the change the served admission names as active. */
    end: async () => {
      const { admission, input_revision: revision } = answers.changes.wearer;
      const { active_kind: kind, active_id: id } = admission;
      await write(async () => {
        if (kind === 'focus') await client.resolveFocus(id);
        else await client.finishTrial(id, { request_id: requestId(`end ${id}`), input_revision: revision });
        identities.delete(`end ${id}`);
      }, FOLLOW_UP, both);
    },
  };

  // The Prompt answers (#677), held here, not by the screen, as the Queue's writes are (#610), so leaving the
  // Prompts or the tab loses none: each is sent as it is made, and held by its prompt's identity from then until
  // a Prompts read begun after it saved, so a saved answer the engine still serves unanswered never comes
  // back. A refused one is held, with its prompt, until it is sent again. Once no answer is in flight, the
  // Prompts are read again, once for every answer made meanwhile, and each of them resolves: the day on
  // screen stays drawn until the app reads it again, and the other days visited are read when next shown, as
  // is every other read the answers change (ANSWER_CHANGES, #692).
  const answering = new Map();
  /** A Prompt's identity, as an answer names it: its detector and its anchor, so a low and a rise at one anchor are two. */
  const promptId = (prompt) => `${prompt.detector} ${prompt.anchorT}`;
  let refusedAnswers = [];
  let answerWrites = 0;
  let answersOut = 0;
  /** The answers in flight together, and the read of the Prompts once the last of them is answered. */
  let burst = null;
  const readAnswersBack = () => {
    const days = shownDays();
    // The navigator and each month read count Lows without the false lows the answers mark (#697): Day is on
    // screen, so they are read again here, each drawn as it was until it lands (#692).
    // A month still being read is read again too: begun before the answer, it lands behind the read made since.
    const months = [...new Set([...Object.keys(answers.day.months),
      ...[...reads.keys()].filter((key) => key.startsWith('month ')).map((key) => key.slice('month '.length))])];
    forget('prompts', 'navigator', ...months.map((m) => `month ${m}`), ...days.map((iso) => `day ${iso}`),
      ...ANSWER_CHANGES);
    days.filter((iso) => iso !== onScreen).forEach((iso) => { delete answers.day.days[iso]; });
    return Promise.allSettled([prompts(), navigator(), ...months.map(month)]).then(() => remember());
  };

  const dayWrites = {
    /** A Prompt answer, which resolves, with the carb entry a Yes created, or rejects when it is refused, once
     *  the Prompts are read again after every answer in flight with it, so the badge moves then (#610). */
    answer: async (prompt, answer) => {
      const id = promptId(prompt);
      refusedAnswers = refusedAnswers.filter((r) => promptId(r.prompt) !== id);
      const held = { prompt, answer, saved: null };
      answering.set(id, held);
      if (answersOut === 0) {
        let settle;
        burst = { read: new Promise((done) => { settle = done; }) };
        burst.settle = settle;
      }
      const mine = burst;
      answersOut += 1;
      let saved;
      let refusal;
      try {
        saved = await client.answerPrompt({
          detector: prompt.detector, anchor_t: prompt.anchorT, answer,
          ...(answer === 'carbs' ? { entry: { grams: null, certainty: 'unknown' } } : {}),
        });
        answerWrites += 1;
        held.saved = answerWrites;
      } catch (error) {
        refusal = error;
        if (answering.get(id) === held) answering.delete(id);
        refusedAnswers = [...refusedAnswers, { prompt, answer }];
      }
      answersOut -= 1;
      if (answersOut === 0) readAnswersBack().then(mine.settle);
      await mine.read;
      if (refusal) throw refusal;
      return { carbEntryId: saved.carb_entry_id ?? null };
    },
    /** Whether a Prompt is answered and not yet served answered, and the refused answers, in the order made. */
    held: () => {
      const ids = new Set(answering.keys());
      return { answering: (prompt) => ids.has(promptId(prompt)), refused: refusedAnswers };
    },
    // A Carb log entry near a pending Prompt covers it, so the engine stops asking it (#128): each carb write
    // reads the Prompts again with the days it changed, so the badge and Day's lists move as it resolves (#702).
    grams: async (carbEntryId, grams) => {
      await write(() => client.updateCarb(carbEntryId, { grams, certainty: 'exact' }),
        ['prompts', ...shownDays().map((iso) => `day ${iso}`), ...CARB_CHANGES],
        () => Promise.allSettled([prompts(), rereadDays()]));
    },
    /** At `at`, the entry's whole time (`YYYY-MM-DD HH:MM`), as the Day screen held it. Its day is read
     *  again last, so it lands as the write resolves and the screen drops the entry it held in that
     *  same draw (ADR 630). */
    logCarbs: async (grams, at) => {
      const t = `${at}:00`;
      const entryDay = t.slice(0, 10);
      const others = shownDays().filter((iso) => iso !== entryDay);
      await write(() => client.createCarb({ t, grams, certainty: 'exact', source: 'manual' }),
        ['prompts', ...[...others, entryDay].map((iso) => `day ${iso}`), ...CARB_CHANGES],
        () => Promise.allSettled([prompts(), ...others.map(day)]).then(() => day(entryDay)));
    },
  };

  const settingsWrites = {
    saveCredentials: async (email, password) => {
      await write(() => client.saveCredentials({
        email, password, region: answers.settings.credentials.set?.region ?? 'US' }),
      ['credentials', 'status'], () => Promise.all([credentials(), status()]));
    },
  };

  /** A read a screen makes as it is used, remembered once it lands. */
  const remembering = (read) => (...args) => read(...args).then((value) => { remember(); return value; });

  return {
    answers,
    readTab,
    retryTab,
    settings,
    /** One day, which is then the day on screen. A day not read yet waits for the one being read, and
     *  is not read at all once another day is on screen (#655): stepping through days reads the day
     *  landed on, never every day passed. A day read or being read answers at once. */
    readDay: remembering((iso) => {
      onScreen = iso;
      if (reads.has(`day ${iso}`)) return day(iso);
      const read = dayTail.then(() => (onScreen === iso ? day(iso) : undefined));
      dayTail = read.catch(() => undefined);
      return read;
    }),
    /** The day on screen: the one `readDay` last read. */
    shownDay: () => onScreen,
    /** The store's wall clock, read fresh each time Log carbs opens (#658, ADR 658): the carb log over no
     *  time serves only its `now`. It resolves, as that answer arrives, with the clock Save stamps an entry
     *  from (`YYYY-MM-DD HH:MM`), running from the served time; it rejects when it cannot be read. */
    readClock: () => client.fetchCarbs({ start: NO_TIME, end: NO_TIME }).then(({ now }) => {
      const ahead = Date.parse(`${now.replace(' ', 'T')}Z`) - Date.now();
      return () => new Date(Date.now() + ahead).toISOString().slice(0, 16).replace('T', ' ');
    }),
    /** The weeks of one month (`YYYY-MM`), read once; Retry is a second call after a failure. */
    readMonth: remembering(month),
    /** The Overview's profile, basal estimate, Meal size, Low events and insulin cards for the window it
     *  selected, which is then the window on screen; a failure is the Overview's (#653). */
    readWindow: (window) => {
      shownWindow = window;
      const since = failures;
      return remembering(overviewWindow)(window).then((value) => {
        clear(`window ${window}`, since);
        return value;
      }, fail(`window ${window}`));
    },
    /** Whether `tab` (or `settings <part>`) draws from an earlier visit's answers, not yet read again. */
    remembered: (tab) => fromMemory.has(tab),
    behind,
    /** Whether `tab` draws an answer that is not current: one its failed read left (for the Overview, its
     *  own or its selected window's), or one it is `behind` on. */
    stale: (tab) => failed.has(tab) || (tab === 'overview' && failed.has(`window ${shownWindow}`)) || behind(tab),
    catchUp,
    /** Forget every answer, landed or remembered: a new token reads the app afresh. */
    reset: () => {
      reads.clear();
      behindReads.clear();
      failed.clear();
      landed.clear();
      fromMemory.clear();
      Object.assign(answers, empty());
    },
    /** The account the Settings screen shows: set, or not. */
    accountState: () => (answers.settings.credentials.set?.configured ? 'set' : 'unset'),
    queueWrites,
    changesWrites,
    dayWrites,
    settingsWrites,
  };
}
