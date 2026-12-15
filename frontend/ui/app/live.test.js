// The live adapter's reads (#495), through its public interface with a fake
// client that counts every call, over a long history: forty Focus records,
// thirty Trials and twenty admitted Patterns. The server answers one request
// at a time, so what is asserted is how many requests each tab costs.
import test from 'node:test';
import assert from 'node:assert/strict';

import { createLive } from './live.js';
import { createMemory } from './memory.js';

function history({ activeKind = 'focus' } = {}) {
  const focuses = Array.from({ length: 40 }, (_, i) => ({
    id: i + 1, lever: 'over_treated_low', pattern_key: `p${i}`, pinned_at: '2026-01-01 00:00:00',
    status: i === 39 ? 'active' : 'resolved', title: `Focus ${i}`,
  }));
  const trials = Array.from({ length: 30 }, (_, i) => ({
    id: `trial:${i}`, parameter: 'basal_rate', slot: '03:00', changed_at: '2026-01-01 00:00:00', before: 1, after: 1.1,
    state: 'complete', maturing: { days_elapsed: 14, days_required: 14 }, target_metrics: ['tir'],
    watch_disposition: activeKind === 'trial' && i === 29 ? 'active' : 'not_selected_for_watch',
    ending: i === 29 && activeKind === 'trial' ? { state: 'none' }
      : { kind: 'user_finished', effective_at: `2026-01-${String((i % 28) + 1).padStart(2, '0')} 00:00:00`,
          assessment: { outcomes: [] } },
  }));
  const admission = activeKind === 'trial'
    ? { state: 'available', active_kind: 'trial', active_id: 'trial:29', can_finish_trial: true }
    : { state: 'available', active_kind: 'focus', active_id: 40, can_finish_trial: false };
  const candidates = Array.from({ length: 20 }, (_, i) => ({
    subject: `pattern:p${i}`, pattern_key: `p${i}`, kind: 'pattern', title: `Pattern ${i}`, units: null,
    priority: i, admitted: true, preference: { set_aside: i >= 3 }, decision: null,
  }));
  return { focuses, trials, admission, candidates };
}

function fakeClient(served = history()) {
  const calls = [];
  const answer = (name, value) => (...args) => { calls.push({ name, args }); return Promise.resolve(value(...args)); };
  const comparison = { availability: { state: 'available', reason: null },
    readiness: { after: { unit: 'meals', count: 2, required: 12, criterion_met: false } },
    adherence: { before: {}, after: {}, assessment: { state: 'unclear' } }, outcomes: [] };
  const client = {
    fetchStatus: answer('status', () => ({ last_attempt_at: null, last_success_at: null, last_error: null })),
    fetchPrompts: answer('prompts', () => []),
    fetchGuidance: answer('guidance', () => ({ analysis_generation: 'g1', candidates: served.candidates })),
    fetchDiagnoseFindings: answer('findings', () => ({ outcome_patterns: [], rows: [] })),
    fetchAnalysis: answer('analyze', () => ({ basal: [], ic_blocks: [] })),
    fetchFocuses: answer('focus', () => ({ focuses: served.focuses, input_revision: 7 })),
    fetchVerifyTrials: answer('trials', (opts = {}) => (opts.selected
      ? { selected: { title: 'Pattern', lever_title: 'Habit', reassessment: { comparison: { ...comparison, outcomes: [] } } } }
      : { trials: served.trials, focuses: served.focuses, admission: served.admission, input_revision: 7 })),
    fetchDiagnoseFindingCasePreparation: answer('case-preparation', () => ({ projection_id: 'fp' })),
    fetchDiagnoseFindingCase: answer('case', () => ({ summary: { claimed: 1, denominator: 2, noun: 'meals' }, traces: { anchor: 'bolus', window_min: [-30, 240], pattern: { episodes: [], points: [] }, typical: { points: [] }, causes: [] } })),
    fetchOutcomes: answer('outcomes', () => ({})),
    fetchExploreTimeOfDay: answer('time-of-day', () => ({})),
    fetchMealSize: answer('meal-size', () => ({ window: null, sizes: [] })),
    fetchInsulin: answer('insulin', () => ({ window: null, delivery_days: 0 })),
    fetchLowEvents: answer('low-events', () => ({ window: null })),
    fetchDayNavigator: answer('navigator', (month) => ({ month: month ?? '2026-01', days: [] })),
    fetchCredentials: answer('credentials', () => ({ configured: false, email: null, region: null })),
    fetchPumpSettings: answer('pump', () => ({ configured: false })),
    fetchTimeline: answer('timeline', () => ({})),
    fetchCarbs: answer('carbs', () => ({ carb_entries: [], now: '2026-01-05 12:00:00' })),
    fetchModelView: answer('model-view', (date) => ({
      date, midnight: null, window: { cgm: [{ t: `${date} 00:00:00`, bg: 120 }] },
      episodes: [{ id: 'e', lever: 'late_bolus', lever_title: 'Late bolus', steps: [{ t: 's' }],
        anchors: [{ t: `${date} 13:10:00`, kind: 'meal', label: 'Meal bolus', bg: null, insulin: 3, carbs: 30,
          state: 'fired', verdicts: [{ classifier: 'late_bolus', matched: true, title: 'Late bolus', detail: 'd' }] }] }],
      findings: [{ t: `${date} 13:10:00`, kind: 'meal', bg: null,
        levers: [{ lever: 'late_bolus', title: 'Late bolus' }] }],
    })),
    setGuidancePreference: answer('snooze', () => ({})),
    answerPrompt: answer('answer', () => ({ carb_entry_id: null })),
    createCarb: answer('log', () => ({})),
    updateCarb: answer('grams', () => ({})),
  };
  const count = (name, where = () => true) => calls.filter((c) => c.name === name && where(c)).length;
  return { client, calls, count };
}

/** Every part Settings draws, read as the app reads them. */
const readSettings = (live) => Promise.all(['status', 'account', 'pump'].map(live.settings.read));

const detail = (call) => Boolean(call.args[0]?.selected);

test('Changes reads at most the active change\'s detail, however long the history', async () => {
  for (const activeKind of ['focus', 'trial']) {
    const fake = fakeClient(history({ activeKind }));
    const live = createLive({ client: fake.client, glossary: [] });
    await live.readTab('changes');
    assert.ok(fake.count('trials', detail) <= 2, `${activeKind}: ${fake.count('trials', detail)} detail reads`);
    assert.equal(fake.count('trials', (c) => !detail(c)), 1, 'the roster is read once');
    assert.equal(live.answers.changes.wearer.admission.active_kind, activeKind);
  }
});

test('Changes keeps every previous change from the roster, and reads a maturing Trial\'s comparison', async () => {
  // #524: the Previous list is every Trial on the roster and every ended Focus,
  // read from the one roster answer; the active Trial's comparison is read
  // whether or not it has matured, since its trace and metrics show either way.
  const served = history({ activeKind: 'trial' });
  served.admission.can_finish_trial = false;
  for (const focus of served.focuses) {
    focus.ending = { kind: 'manual', effective_at: '2026-01-02 00:00:00', assessment: {} };
    focus.status = 'resolved';
  }
  served.focuses[0].ending = { state: 'none' };
  const fake = fakeClient(served);
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('changes');
  const store = live.answers.changes.wearer;
  assert.equal(store.trials.length, 30);
  assert.ok(store.trials.find((t) => t.id === 'trial:29').reassessment, 'the maturing Trial is compared');
  assert.equal(store.focuses.length, 39, 'every ended Focus, and none that never ended');
  assert.equal(fake.count('trials', detail), 1, 'one detail read: the active Trial');
  assert.equal(fake.count('guidance'), 0, 'Changes reads no guidance');
});

test('the Queue reads a case file only for each Pattern it ranks', async () => {
  const fake = fakeClient();
  await createLive({ client: fake.client, glossary: [] }).readTab('queue');
  assert.equal(fake.count('case'), 3, 'three of the twenty admitted Patterns are ranked; the rest are snoozed');
  assert.equal(fake.count('case-preparation'), 1);
});

test('the Queue and the Overview keep only the analysis keys their screens read', async () => {
  const fake = fakeClient();
  const segments = [{ start_min: 0, label: '00:00', parameter: 'carb_ratio', current: 10 }];
  fake.client.fetchAnalysis = () => Promise.resolve({ basal: [], ic: segments, ic_blocks: [] });
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  await live.readTab('overview');
  await new Promise((resolve) => { setImmediate(resolve); });
  assert.deepEqual(Object.keys(live.answers.queue.wearer.analyze).sort(), ['basal', 'ic_blocks']);
  for (const window of ['14', '30', '90']) {
    assert.deepEqual(Object.keys(live.answers.overview.wearer.analyze[window]), ['basal'], `${window} d`);
  }
});

test('switching tabs back and forth reads nothing again', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  for (const tab of ['queue', 'changes', 'overview', 'day']) await live.readTab(tab);
  await readSettings(live);
  const first = fake.calls.length;
  for (const tab of ['changes', 'queue', 'day', 'overview', 'queue']) await live.readTab(tab);
  await readSettings(live);
  assert.equal(fake.calls.length, first);
  // One read of each shared answer across every tab: the badges, the roster, the guidance.
  for (const name of ['status', 'prompts', 'guidance', 'focus', 'navigator']) {
    assert.equal(fake.count(name), 1, name);
  }
  assert.equal(fake.count('time-of-day'), 3, 'one profile per Overview window, Day\'s among them');
  assert.equal(fake.count('meal-size'), 3, 'one Meal size per Overview window');
  assert.equal(fake.count('insulin'), 3, 'one insulin answer per Overview window');
  assert.equal(fake.count('low-events'), 3, 'one low events answer per Overview window');
  assert.equal(fake.count('trials', (c) => !detail(c)), 1);
});

test('Retry and a write read again only what they change', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('overview');
  await live.readTab('queue');
  const outcomes = fake.count('outcomes');
  const rosters = fake.count('trials');
  await live.queueWrites.snooze('pattern:p0', 't');
  assert.equal(fake.count('guidance'), 2, 'the snooze reads the guidance again');
  assert.equal(fake.count('trials'), rosters, 'and not the roster (ADR 610)');
  assert.equal(fake.count('outcomes'), outcomes, 'nor the Overview');
  await live.dayWrites.answer({ detector: 'low', anchorT: '2026-01-01 03:00:00' }, 'no');
  assert.equal(fake.count('prompts'), 2, 'an answer reads the Prompts again');
  assert.equal(fake.count('model-view'), 0, 'and no day');
  await live.retryTab('overview');
  assert.equal(fake.count('outcomes'), outcomes + 3, 'Retry reads the tab again');
});

/** Let every answer the fake has already given land. */
const landed = () => new Promise((resolve) => { setImmediate(resolve); });
const refusal = (status) => Object.assign(new Error('not saved'), { status });

test('two snoozes fired without waiting both save, each on a guidance read made after the one before (#610)', async () => {
  const fake = fakeClient();
  // The engine advances the generation on every saved snooze, and refuses one carrying a spent generation.
  let generation = 1;
  fake.client.fetchGuidance = (...args) => {
    fake.calls.push({ name: 'guidance', args });
    return Promise.resolve({ analysis_generation: `g${generation}`, candidates: history().candidates });
  };
  const sent = [];
  fake.client.setGuidancePreference = (subject, { generation: carried }) => {
    sent.push([subject, carried]);
    if (carried !== `g${generation}`) return Promise.reject(refusal(409));
    generation += 1;
    return Promise.resolve({});
  };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  await Promise.all([live.queueWrites.snooze('pattern:p0', 't'), live.queueWrites.snooze('pattern:p1', 't')]);
  assert.deepEqual(sent, [['pattern:p0', 'g1'], ['pattern:p1', 'g2']], 'in the order made, each on its own generation');
  assert.deepEqual(live.queueWrites.held().refused, []);
});

test('the adapter holds a Queue write in flight, and a refused one until Retry saves it or its subject is gone (#610)', async () => {
  const fake = fakeClient();
  let answer;
  fake.client.setGuidancePreference = () => new Promise((resolve, reject) => { answer = { resolve, reject }; });
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const first = live.queueWrites.snooze('pattern:p0', 't');
  assert.deepEqual([...live.queueWrites.held().inFlight.keys()], ['pattern:p0'], 'in flight from the moment it is made');
  await landed();
  answer.reject(refusal(409));
  await assert.rejects(first);
  assert.equal(live.queueWrites.held().inFlight.size, 0);
  assert.deepEqual(live.queueWrites.held().refused, [{ kind: 'snooze', subject: 'pattern:p0', token: 't' }]);
  const retried = live.queueWrites.retry();
  await landed();
  assert.deepEqual([...live.queueWrites.held().inFlight.keys()], ['pattern:p0'], 'Retry sends it again');
  assert.equal(live.queueWrites.held().refused.length, 1, 'held until it saves');
  answer.resolve({});
  assert.deepEqual(await retried, [{ kind: 'snooze', subject: 'pattern:p0', token: 't' }], 'Retry names the writes it saved');
  assert.deepEqual(live.queueWrites.held(), { inFlight: new Map(), focus: null, refused: [], reading: new Map() }, 'saved, it leaves');
  // A refusal whose subject the engine no longer serves is dropped when Retry is answered 404.
  const second = live.queueWrites.snooze('pattern:p1', 't');
  await landed();
  answer.reject(refusal(409));
  await assert.rejects(second);
  assert.equal(live.queueWrites.held().refused.length, 1);
  const gone = live.queueWrites.retry();
  await landed();
  answer.reject(refusal(404));
  assert.deepEqual(await gone, [], 'a write the engine no longer serves is not saved');
  assert.deepEqual(live.queueWrites.held().refused, []);
});

/** A fake request the test answers by hand: `calls` hears each, `answer` and `refuse` settle the last. */
function byHand() {
  const calls = [];
  let pending;
  const send = (...args) => {
    calls.push(args);
    return new Promise((resolve, reject) => { pending = { resolve, reject }; });
  };
  return { send, calls, answer: () => pending.resolve({}), refuse: (status) => pending.reject(refusal(status)) };
}
/** The guidance read, stalled when `stall()` is called until `release()`. */
function stallable(fake) {
  const read = fake.client.fetchGuidance;
  let gate = null;
  fake.client.fetchGuidance = (...args) => (gate ? gate.then(() => read(...args)) : read(...args));
  let open;
  return {
    stall: () => { gate = new Promise((resolve) => { open = resolve; }); },
    release: () => { gate = null; open(); },
  };
}
const WALL_CLOCK = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/;

test('a Queue write is held with its kind and the time it was made, the newest per subject, until the Queue is read again (ADR 629)', async () => {
  const fake = fakeClient();
  const snooze = byHand();
  const restore = byHand();
  fake.client.setGuidancePreference = snooze.send;
  fake.client.restoreGuidancePreference = restore.send;
  const guidance = stallable(fake);
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const snoozing = live.queueWrites.snooze('pattern:p0', 't');
  const snoozed = live.queueWrites.held().inFlight.get?.('pattern:p0');
  assert.equal(snoozed?.kind, 'snooze', 'a snooze is held with its kind from the moment it is made');
  assert.match(snoozed.at, WALL_CLOCK, 'and the wall-clock time it was made');
  // A Restore pressed on its row while the snooze is unanswered is the newest write, and is reported instead.
  const restoring = live.queueWrites.restore('pattern:p0');
  assert.equal(live.queueWrites.held().inFlight.get('pattern:p0').kind, 'restore');
  await landed();
  guidance.stall();
  snooze.answer();
  await landed();
  assert.equal(live.queueWrites.held().inFlight.get('pattern:p0').kind, 'restore', 'the snooze answered');
  guidance.release();
  await snoozing;
  assert.equal(live.queueWrites.held().inFlight.get('pattern:p0').kind, 'restore',
    'the older write settling leaves the newer one reported');
  await landed();
  guidance.stall();
  restore.answer();
  await landed();
  assert.equal(live.queueWrites.held().inFlight.size, 1, 'held until the Queue is read again');
  guidance.release();
  await restoring;
  assert.equal(live.queueWrites.held().inFlight.size, 0);
  assert.deepEqual(restore.calls, [['pattern:p0']]);
});

test('a Focus in flight is held apart, and a later write on its subject leaves it held (ADR 629)', async () => {
  const fake = fakeClient();
  const pin = byHand();
  fake.client.pinFocus = pin.send;
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const pinning = live.queueWrites.pin('pattern:p1', undefined, 't');
  assert.deepEqual(live.queueWrites.held().focus, { subject: 'pattern:p1' });
  assert.equal(live.queueWrites.held().inFlight.size, 0, 'a Focus is no write in the subjects\' map');
  const snoozing = live.queueWrites.snooze('pattern:p1', 't');
  assert.deepEqual(live.queueWrites.held().focus, { subject: 'pattern:p1' }, 'a later snooze leaves it held');
  assert.equal(live.queueWrites.held().inFlight.get('pattern:p1').kind, 'snooze');
  await landed();
  pin.answer();
  await Promise.all([pinning, snoozing]);
  assert.deepEqual(live.queueWrites.held(), { inFlight: new Map(), focus: null, refused: [], reading: new Map() });
});

test('a write refused after the person undid it holds no refusal, and its Undo is not sent (ADR 629)', async () => {
  const fake = fakeClient();
  const snooze = byHand();
  const restore = byHand();
  fake.client.setGuidancePreference = snooze.send;
  fake.client.restoreGuidancePreference = restore.send;
  const withdrawn = [];
  fake.client.recordDone = () => Promise.reject(refusal(409));
  fake.client.withdrawDone = (body) => { withdrawn.push(body); return Promise.resolve({}); };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const snoozing = live.queueWrites.snooze('pattern:p0', 't');
  const undoing = live.queueWrites.restore('pattern:p0');
  await landed();
  snooze.refuse(409);
  await assert.rejects(snoozing);
  assert.deepEqual(live.queueWrites.held().refused, [], 'the snooze the person undid is not held');
  await undoing;
  assert.deepEqual(restore.calls, [], 'and its restore is not sent');
  // A Done refused after its Undo was pressed likewise leaves nothing, and sends no withdrawal.
  const doing = live.queueWrites.done('pattern:p1', 't');
  const undoingDone = live.queueWrites.undoDone('pattern:p1');
  await assert.rejects(doing);
  await undoingDone;
  assert.deepEqual(live.queueWrites.held().refused, []);
  assert.deepEqual(withdrawn, []);
  // A snooze refused with no newer write on its subject is held as before (#610).
  const alone = live.queueWrites.snooze('pattern:p2', 't');
  await landed();
  snooze.refuse(409);
  await assert.rejects(alone);
  assert.deepEqual(live.queueWrites.held().refused, [{ kind: 'snooze', subject: 'pattern:p2', token: 't' }]);
});

test('a Retry\'s re-sends are no newer write: a Done refused again stays held, and a later Undo is sent (ADR 629)', async () => {
  const fake = fakeClient();
  const subject = 'pattern:p0';
  let saving = false;
  let candidates = history().candidates;
  fake.client.fetchGuidance = (...args) => {
    fake.calls.push({ name: 'guidance', args });
    return Promise.resolve({ analysis_generation: 'g1', input_revision: 7, candidates });
  };
  fake.client.recordDone = () => {
    if (!saving) return Promise.reject(refusal(409));
    candidates = candidates.map((c) => (c.subject === subject
      ? { ...c, acknowledgment: { state: 'waiting', applied_at: '2026-01-02 00:00:00' } } : c));
    return Promise.resolve({});
  };
  fake.client.setGuidancePreference = () => Promise.reject(refusal(409));
  const withdrawn = [];
  fake.client.withdrawDone = (body) => { withdrawn.push(body); return Promise.resolve({}); };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  // A Done refused, then a Snooze on the same card refused: both are held.
  await assert.rejects(live.queueWrites.done(subject, 't'));
  await assert.rejects(live.queueWrites.snooze(subject, 't'));
  const both = [{ kind: 'done', subject, token: 't' }, { kind: 'snooze', subject, token: 't' }];
  assert.deepEqual(live.queueWrites.held().refused, both);
  // Retry sends both again and the engine refuses both: Retry made no newer write, so both stay held.
  assert.deepEqual(await live.queueWrites.retry(), []);
  assert.deepEqual(live.queueWrites.held().refused, both);
  // A Done that then saves, and its Undo: the Undo is sent.
  saving = true;
  await live.queueWrites.done(subject, 't');
  await live.queueWrites.undoDone(subject);
  assert.equal(withdrawn.length, 1, 'the Undo of a saved Done withdraws it');
});

test('only a write\'s own Undo cancels its refusal: a Focus refused after a Snooze on its subject stays held (ADR 629)', async () => {
  const fake = fakeClient();
  const pin = byHand();
  fake.client.pinFocus = pin.send;
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const pinning = live.queueWrites.pin('pattern:p0', undefined, 't');
  const snoozing = live.queueWrites.snooze('pattern:p0', 't');
  await landed();
  pin.refuse(409);
  await assert.rejects(pinning);
  await snoozing;
  assert.deepEqual(live.queueWrites.held().refused, [{ kind: 'pin', subject: 'pattern:p0', token: 't' }],
    'a Snooze does not undo a Focus, so its refusal shows "Not saved" with Retry');
});

test('a write the engine refused outright holds "Not saved" only until a later write or a Retry it refuses again (ADR 666)', async () => {
  const fake = fakeClient();
  fake.client.pinFocus = () => Promise.reject(refusal(400));
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  // Refused outright: shown, with Retry, and a Retry the engine refuses again leaves nothing held.
  await assert.rejects(live.queueWrites.pin('pattern:p0', undefined, 't'));
  assert.deepEqual(live.queueWrites.held().refused, [{ kind: 'pin', subject: 'pattern:p0', token: 't' }]);
  assert.deepEqual(await live.queueWrites.retry(), []);
  assert.deepEqual(live.queueWrites.held().refused, [], 'Retry cannot save it, so it is not held');
  // Refused outright again, then a Snooze on another card: the Snooze's own bar and Undo are not hidden.
  await assert.rejects(live.queueWrites.pin('pattern:p0', undefined, 't'));
  await live.queueWrites.snooze('pattern:p1', 't');
  assert.deepEqual(live.queueWrites.held().refused, [], 'a later write leaves no outright refusal held');
  // A conflict is still held across a later write, for Retry to win (ADR 629).
  fake.client.pinFocus = () => Promise.reject(refusal(409));
  await assert.rejects(live.queueWrites.pin('pattern:p0', undefined, 't'));
  await live.queueWrites.snooze('pattern:p2', 't');
  assert.deepEqual(live.queueWrites.held().refused, [{ kind: 'pin', subject: 'pattern:p0', token: 't' }]);
});

test('the Undo pairs cancel refusals both ways: a Snooze after a refused Restore is sent, a Done after a refused Undo is not (ADR 629)', async () => {
  const fake = fakeClient();
  const restore = byHand();
  fake.client.restoreGuidancePreference = restore.send;
  const snoozed = [];
  fake.client.setGuidancePreference = (subject) => { snoozed.push(subject); return Promise.resolve({}); };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  // A Restore from the Snoozed list, and the item snoozed again before the engine answers.
  const restoring = live.queueWrites.restore('pattern:p5');
  const snoozing = live.queueWrites.snooze('pattern:p5', 't');
  await landed();
  restore.refuse(409);
  await assert.rejects(restoring);
  assert.deepEqual(live.queueWrites.held().refused, [], 'the Snooze made after it undoes the refused Restore');
  await snoozing;
  assert.deepEqual(snoozed, ['pattern:p5'], 'and is sent, so the engine stamps its decision time');
  // A Done, its Undo refused, and Done pressed again: the engine still holds the Done, so it is not sent again.
  const done = [];
  fake.client.recordDone = (body) => { done.push(body); return Promise.resolve({}); };
  fake.client.withdrawDone = () => Promise.reject(refusal(409));
  fake.client.fetchGuidance = () => Promise.resolve({ analysis_generation: 'g1', input_revision: 7,
    candidates: history().candidates.map((c) => (c.subject === 'pattern:p0'
      ? { ...c, acknowledgment: { state: 'waiting', applied_at: '2026-01-02 00:00:00' } } : c)) });
  await live.queueWrites.done('pattern:p0', 't');
  const undoing = live.queueWrites.undoDone('pattern:p0');
  const again = live.queueWrites.done('pattern:p0', 't');
  await assert.rejects(undoing);
  await again;
  assert.deepEqual(live.queueWrites.held().refused, [], 'the Done made after it undoes the refused Undo');
  assert.equal(done.length, 1, 'and is not sent a second time');
});

test('an Undo pressed while its snooze is unanswered keeps the Pattern\'s case file through the snooze\'s re-read (ADR 629)', async () => {
  const served = history();
  const fake = fakeClient(served);
  const snooze = byHand();
  const restore = byHand();
  fake.client.setGuidancePreference = (...args) => {
    const sent = snooze.send(...args);
    served.candidates[0].preference = { set_aside: true };
    return sent;
  };
  fake.client.restoreGuidancePreference = restore.send;
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  assert.ok(live.answers.queue.wearer.cases.p0, 'a ranked Pattern\'s case file is read with the Queue');
  const snoozing = live.queueWrites.snooze('pattern:p0', 't');
  const undoing = live.queueWrites.restore('pattern:p0');
  await landed();
  snooze.answer();
  await snoozing;
  const drawable = () => Boolean(live.answers.queue.wearer.cases.p0) || live.queueWrites.held().reading.has('pattern:p0');
  assert.equal(live.queueWrites.held().inFlight.get('pattern:p0').kind, 'restore');
  assert.ok(drawable(), 'the Pattern the held Restore draws back keeps its case file, or has its read in flight');
  for (let i = 0; i < 5; i += 1) await landed();
  assert.ok(drawable(), 'and keeps it until the Restore is answered');
  served.candidates[0].preference = { set_aside: false };
  restore.answer();
  await undoing;
  assert.ok(live.answers.queue.wearer.cases.p0);
});

test('a Restore on a snoozed Pattern reads its case file before the write is answered (ADR 629)', async () => {
  const fake = fakeClient();
  const restore = byHand();
  fake.client.restoreGuidancePreference = restore.send;
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const files = fake.count('case');
  assert.equal(live.answers.queue.wearer.cases.p5, undefined, 'a snoozed Pattern\'s case file is not read with the Queue');
  const restoring = live.queueWrites.restore('pattern:p5');
  assert.ok(live.queueWrites.held().reading.has('pattern:p5'), 'its case file is read from the moment it is made');
  await landed();
  assert.equal(fake.count('case'), files + 1, 'read before the engine answers the Restore');
  assert.ok(live.answers.queue.wearer.cases.p5, 'and held once read');
  assert.equal(live.queueWrites.held().reading.size, 0);
  restore.answer();
  await restoring;
});

test('a Queue write reads no Trial roster, and leaves Changes to read its own after it (#610)', async () => {
  const { storage, memory } = browser();
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [], memory });
  await live.readTab('queue');
  await live.readTab('changes');
  const rosters = () => fake.count('trials', (c) => !detail(c));
  assert.equal(rosters(), 1);
  await live.queueWrites.snooze('pattern:p0', 't');
  assert.equal(rosters(), 1, 'the snooze resolves with no roster read');
  assert.equal(fake.count('trials', detail), 1, 'nor a read of the active change\'s detail');
  assert.equal(fake.count('guidance'), 2, 'the Queue\'s own answers are read again');
  assert.equal(live.answers.changes.wearer, undefined, 'Changes has nothing to draw until its own read');
  const refreshed = createLive({ client: fakeClient().client, glossary: [],
    memory: createMemory({ storage, build: 'build-1', token: () => 'token-a' }) });
  assert.equal(refreshed.remembered('changes'), false, 'nor after a refresh');
  assert.equal(refreshed.answers.changes.wearer, undefined);
  assert.equal(refreshed.remembered('queue'), true);
  await live.readTab('changes');
  assert.equal(rosters(), 2, 'Changes reads the roster');
  assert.equal(live.answers.changes.wearer.admission.active_kind, 'focus');
});

test('a Changes read a Queue write crosses reads again, and lands only the roster served after the write (#610)', async () => {
  const { storage, memory } = browser();
  const fake = fakeClient();
  let revision = 7;
  let release;
  const stalled = new Promise((resolve) => { release = resolve; });
  let stall = false;
  const roster = fake.client.fetchVerifyTrials;
  fake.client.fetchVerifyTrials = async (opts) => {
    const at = revision;
    const answer = await roster(opts);
    if (opts?.selected) return answer;
    if (stall) { stall = false; await stalled; }
    return { ...answer, input_revision: at };
  };
  fake.client.setGuidancePreference = () => { revision += 1; return Promise.resolve({}); };
  const live = createLive({ client: fake.client, glossary: [], memory });
  await live.readTab('queue');
  stall = true;
  const reading = live.retryTab('changes');
  await landed();
  await live.queueWrites.snooze('pattern:p0', 't');
  const remembered = () => createLive({ client: fakeClient().client, glossary: [],
    memory: createMemory({ storage, build: 'build-1', token: () => 'token-a' }) }).remembered('changes');
  assert.equal(remembered(), false, 'Changes is not landed while its read is in flight');
  release();
  await reading;
  assert.equal(fake.count('trials', (c) => !detail(c)), 3, 'the crossed read reads the roster again');
  assert.equal(live.answers.changes.wearer.input_revision, 8, 'Changes holds the roster served after the snooze');
  assert.equal(remembered(), true, 'and only then is it landed');
});

test('a Changes read made while a Queue write waits for its answer reads again (#610)', async () => {
  const fake = fakeClient();
  let revision = 7;
  let answerWrite;
  let release;
  const stalled = new Promise((resolve) => { release = resolve; });
  let stall = false;
  const roster = fake.client.fetchVerifyTrials;
  fake.client.fetchVerifyTrials = async (opts) => {
    const at = revision;
    const answer = await roster(opts);
    if (opts?.selected) return answer;
    if (stall) { stall = false; await stalled; }
    return { ...answer, input_revision: at };
  };
  fake.client.setGuidancePreference = () => new Promise((resolve) => {
    answerWrite = () => { revision += 1; resolve({}); };
  });
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const written = live.queueWrites.snooze('pattern:p0', 't');
  await landed();
  // The roster is read while the snooze is made but not answered, and lands after it is.
  stall = true;
  const reading = live.retryTab('changes');
  await landed();
  answerWrite();
  await written;
  release();
  await reading;
  assert.equal(live.answers.changes.wearer.input_revision, 8, 'Changes holds the roster served after the snooze');
});

test('Changes never lands without its answer, though a Queue write drops it while the badges land (#610)', async () => {
  const { storage, memory } = browser();
  const fake = fakeClient();
  let release;
  const badges = new Promise((resolve) => { release = resolve; });
  const { fetchPrompts } = fake.client;
  fake.client.fetchPrompts = () => badges.then(fetchPrompts);
  const live = createLive({ client: fake.client, glossary: [], memory });
  const reading = live.readTab('changes');
  await landed();
  assert.ok(live.answers.changes.wearer, 'its roster has landed; the Prompts have not');
  await live.queueWrites.snooze('pattern:p0', 't');
  release();
  await reading;
  assert.ok(live.answers.changes.wearer, 'Changes resolves with an answer to draw');
  const refreshed = createLive({ client: fakeClient().client, glossary: [],
    memory: createMemory({ storage, build: 'build-1', token: () => 'token-a' }) });
  assert.equal(refreshed.remembered('changes'), refreshed.answers.changes.wearer !== undefined,
    'and is remembered only with it');
});

test('a Retry pressed while one is in flight sends nothing more (#610)', async () => {
  const fake = fakeClient();
  let answer;
  const sent = [];
  fake.client.setGuidancePreference = (subject) => {
    sent.push(subject);
    return new Promise((resolve, reject) => { answer = { resolve, reject }; });
  };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const first = live.queueWrites.snooze('pattern:p0', 't');
  await landed();
  answer.reject(refusal(409));
  await assert.rejects(first);
  const retried = live.queueWrites.retry();
  const again = live.queueWrites.retry();
  await landed();
  answer.resolve({});
  await Promise.all([retried, again]);
  assert.deepEqual(sent, ['pattern:p0', 'pattern:p0'], 'the refusal is sent again once');
  assert.deepEqual(live.queueWrites.held().refused, []);
});

test('a Prompt answer resolves once the Prompts land, and reads no day (#610)', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('day');
  for (const iso of ['2026-01-03', '2026-01-04', '2026-01-05']) await live.readDay(iso);
  assert.equal(live.shownDay(), '2026-01-05', 'the day on screen is the one last read');
  const views = fake.count('model-view');
  await live.dayWrites.answer({ detector: 'low', anchorT: '2026-01-05 03:00:00' }, 'no');
  assert.equal(fake.count('prompts'), 2, 'the Prompts are read again before it resolves');
  assert.equal(fake.count('model-view'), views, 'no day is read before it resolves');
  assert.deepEqual(Object.keys(live.answers.day.days), ['2026-01-05'], 'every other visited day is dropped');
  await live.readDay(live.shownDay());
  assert.equal(fake.count('model-view'), views + 1, 'the day on screen is read again after it');
  await live.readDay('2026-01-03');
  assert.equal(fake.count('model-view'), views + 2, 'another visited day is read again when next shown');
});

test('a burst of Prompt answers reads the Prompts again once, and the adapter holds each until it is served (#677)', async () => {
  const fake = fakeClient();
  const pending = [];
  fake.client.answerPrompt = (body) => {
    fake.calls.push({ name: 'answer', args: [body] });
    return new Promise((resolve, reject) => { pending.push({ resolve, reject }); });
  };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('day');
  const lows = ['01:00', '02:00', '03:00'].map((at) => ({ detector: 'low', anchorT: `2026-01-05 ${at}:00` }));
  // Answered row after row, each before the one before it is answered; the screen that made them may be gone.
  const made = lows.map((low) => live.dayWrites.answer(low, 'not-sure').then(() => 'saved', () => 'refused'));
  assert.equal(fake.count('answer'), 3, 'each answer is sent as it is made');
  const held = () => lows.map((low) => live.dayWrites.held().answering(low));
  assert.deepEqual(held(), [true, true, true], 'and held by the adapter');
  pending[0].resolve({});
  await landed();
  assert.equal(fake.count('prompts'), 1, 'no Prompts read while answers are in flight');
  assert.deepEqual(held(), [true, true, true], 'a saved answer the engine has not yet served answered stays held');
  pending[1].reject(refusal(500));
  pending[2].resolve({});
  assert.deepEqual(await Promise.all(made), ['saved', 'refused', 'saved']);
  assert.equal(fake.count('prompts'), 2, 'one Prompts read for the three answers');
  assert.deepEqual(held(), [false, false, false]);
  assert.deepEqual(live.dayWrites.held().refused, [{ prompt: lows[1], answer: 'not-sure' }],
    'the refused answer is held, with its prompt, until it is sent again');
  const again = live.dayWrites.answer(lows[1], 'not-sure');
  assert.deepEqual(live.dayWrites.held().refused, [], 'sending it again holds it in flight instead');
  pending[3].resolve({});
  await again;
  assert.equal(fake.count('prompts'), 3);
  assert.deepEqual(held(), [false, false, false]);
  assert.deepEqual(live.dayWrites.held().refused, []);
});

test('a low and a rise at one anchor are two Prompts, each held apart (#677)', async () => {
  const fake = fakeClient();
  const pending = [];
  fake.client.answerPrompt = (body) => {
    fake.calls.push({ name: 'answer', args: [body] });
    return new Promise((resolve, reject) => { pending.push({ resolve, reject }); });
  };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('day');
  const anchorT = '2026-01-05 03:00:00';
  const low = { detector: 'low', anchorT };
  const rise = { detector: 'missed-meal', anchorT };
  const refused = live.dayWrites.answer(rise, 'no').catch(() => 'refused');
  pending[0].reject(refusal(500));
  assert.equal(await refused, 'refused');
  const made = live.dayWrites.answer(low, 'not-sure');
  assert.deepEqual(live.dayWrites.held().refused, [{ prompt: rise, answer: 'no' }],
    'answering the low leaves the refused rise at its anchor held');
  assert.equal(live.dayWrites.held().answering(low), true);
  assert.equal(live.dayWrites.held().answering(rise), false, 'the rise is not held in flight by the low');
  pending[1].resolve({});
  await made;
  assert.equal(live.dayWrites.held().answering(low), false);
  assert.deepEqual(live.dayWrites.held().refused, [{ prompt: rise, answer: 'no' }]);
});

test('a Prompts read that lands behind a later one changes nothing, so a saved answer stays answered (#677)', async () => {
  const fake = fakeClient();
  const low = (at) => ({ detector: 'low', anchor_t: `2026-01-05 ${at}:00`, answer: null });
  let served = [low('01:00'), low('02:00')];
  const reads = [];
  // Each read serves the Prompts as they stand when it is asked, and lands when the test says.
  fake.client.fetchPrompts = () => {
    const asked = served.map((p) => ({ ...p }));
    return new Promise((resolve) => { reads.push(() => resolve(asked)); });
  };
  fake.client.answerPrompt = async (body) => {
    served = served.map((p) => (p.anchor_t === body.anchor_t ? { ...p, answer: body.answer } : p));
    return {};
  };
  const live = createLive({ client: fake.client, glossary: [] });
  const tab = live.readTab('day');
  await landed();
  reads.shift()();
  await tab;
  const [a, b] = ['01:00', '02:00'].map((at) => ({ detector: 'low', anchorT: `2026-01-05 ${at}:00` }));
  const unanswered = () => live.answers.prompts.filter((p) => p.answer === null).map((p) => p.anchor_t);
  const madeA = live.dayWrites.answer(a, 'not-sure');
  await landed();
  // b is saved while the read after a is in flight, so the Prompts are read again after b too.
  const madeB = live.dayWrites.answer(b, 'not-sure');
  await landed();
  const [afterA, afterB] = reads;
  assert.equal(reads.length, 2, 'a read after each answer, both in flight');
  afterB();
  await landed();
  assert.deepEqual(unanswered(), [], 'the newer read serves both answered');
  assert.equal(live.dayWrites.held().answering(b), false, 'and releases b, saved before it began');
  afterA();
  await landed();
  assert.deepEqual(unanswered(), [], 'the older read, landing last, puts back no answered row');
  await Promise.all([madeA, madeB]);
});

test('a day read that lands behind a later read of it changes nothing (#677)', async () => {
  const fake = fakeClient();
  const iso = '2026-01-05';
  const reads = [];
  fake.client.fetchTimeline = () => {
    const n = reads.length + 1;
    return new Promise((resolve) => { reads.push(() => resolve({ read: n })); });
  };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('day');
  // The day picked, its read in flight, and Log carbs saved on it meanwhile: the write reads it again.
  const picked = live.readDay(iso);
  await landed();
  const logged = live.dayWrites.logCarbs(20, `${iso} 12:00`);
  await landed();
  const [first, second] = reads;
  assert.equal(reads.length, 2, 'both reads of the day in flight');
  second();
  await logged;
  assert.deepEqual(live.answers.day.days[iso].timeline, { read: 2 }, 'the read after the write is drawn');
  first();
  await picked;
  assert.deepEqual(live.answers.day.days[iso].timeline, { read: 2 }, 'the read before it, landing last, is not');
});

test('Done records the card\'s subject from the read it was made on, and a waiting Setting leaves the Queue for Changes', async () => {
  const basal = { subject: 'setting:basal_rate', kind: 'setting', parameter: 'basal_rate', title: 'Basal', units: 'U/h',
    priority: 99, admitted: true, preference: { set_aside: false }, decision: null, acknowledgment: null };
  let served = [basal];
  const fake = fakeClient();
  fake.client.fetchGuidance = (...args) => {
    fake.calls.push({ name: 'guidance', args });
    return Promise.resolve({ analysis_generation: 'g1', input_revision: 7, candidates: served });
  };
  // The roster serves the Settings waiting for the pump, as the engine does (#518).
  const roster = fake.client.fetchVerifyTrials;
  fake.client.fetchVerifyTrials = (opts) => roster(opts).then((answer) => (opts?.selected ? answer : {
    ...answer, waiting: served.filter((c) => c.acknowledgment?.state === 'waiting')
      .map(({ subject, parameter, acknowledgment }) => ({ subject, parameter, acknowledgment })),
  }));
  fake.client.recordDone = (body) => {
    fake.calls.push({ name: 'done', args: [body] });
    served = [{ ...basal, acknowledgment: { state: 'waiting', applied_at: '2026-01-02 00:00:00', read_at: null, blocks: [] } }];
    return Promise.resolve({});
  };
  fake.client.withdrawDone = (body) => {
    fake.calls.push({ name: 'undo', args: [body] });
    served = [basal];
    return Promise.resolve({});
  };
  const { storage, memory } = browser();
  const live = createLive({ client: fake.client, glossary: [], memory });
  await live.readTab('queue');
  assert.equal(live.answers.queue.wearer.guidance.candidates[0].queued, true);
  await live.queueWrites.done('setting:basal_rate', 't');
  const [{ args: [done] }] = fake.calls.filter((c) => c.name === 'done');
  assert.deepEqual({ ...done, request_id: typeof done.request_id },
    { subject: 'setting:basal_rate', request_id: 'string', input_revision: 7, analysis_generation: 'g1', state_token: 't' });
  assert.equal(live.answers.queue.wearer.guidance.candidates[0].queued, false, 'a waiting Setting is not queued');
  // Changes reads its own answer after the Done (ADR 610), and serves the Setting waiting.
  await live.readTab('changes');
  assert.deepEqual(live.answers.changes.wearer.waiting.map((w) => w.subject), ['setting:basal_rate']);
  // A refresh draws the Done state from the remembered answers before the engine answers (#522).
  const refreshed = createLive({ client: fake.client, glossary: [],
    memory: createMemory({ storage, build: 'build-1', token: () => 'token-a' }) });
  assert.equal(refreshed.answers.queue.wearer.guidance.candidates[0].acknowledgment.state, 'waiting');
  assert.equal(refreshed.answers.queue.wearer.guidance.candidates[0].queued, false);
  assert.deepEqual(refreshed.answers.changes.wearer.waiting.map((w) => w.acknowledgment.state), ['waiting']);
  await live.queueWrites.undoDone('setting:basal_rate');
  const [{ args: [undo] }] = fake.calls.filter((c) => c.name === 'undo');
  assert.deepEqual({ ...undo, request_id: typeof undo.request_id },
    { applied_at: '2026-01-02 00:00:00', request_id: 'string', input_revision: 7 });
  assert.equal(live.answers.queue.wearer.guidance.candidates[0].queued, true, 'Undo queues it again');
  await live.readTab('changes');
  assert.deepEqual(live.answers.changes.wearer.waiting, []);
});

// A Queue write names the card it was pressed on (#702, ADR 702). The engine serves each candidate with its
// state token and refuses a write whose token is not its current candidate's outright (412), recording nothing.
const BEFORE_SYNC = { revision: 6, covers_to: '2026-01-01 00:00:00' };
const setting = (subject, token, recommended) => ({ subject, kind: 'setting', parameter: subject.split(':')[1],
  title: 'Setting', units: 'U/h', priority: 1, admitted: true, preference: { set_aside: false }, decision: null,
  acknowledgment: null, state_token: token, action: [{ start_min: 180, end_min: 210, recommended }] });
const settingSlots = (estimate) => [{ slot: 6, label: '03:00', current: 1, recommended: estimate,
  estimate: { value: estimate, lo: 0.9, hi: 1.3 }, days: 9, asserts_move: true, evidence: { night_roster: [] } }];

/** The engine across a sync: before it, a labelled predecessor (#579) whose basal suggestion is 1.10 under
 *  token t1; after it, the current answer, 1.20 under t2. `sync(stall)` lands the sync, and with `stall` the
 *  findings read waits for `release()`, so the Queue's composed read cannot land. */
function drawnEngine() {
  const fake = fakeClient();
  let after = false;
  let stalled = null;
  let open;
  const plans = [];
  const sent = [];
  fake.client.fetchGuidance = (...args) => {
    fake.calls.push({ name: 'guidance', args });
    return Promise.resolve(after
      ? { analysis_generation: 'guidance:1:4:r8', input_revision: 8, candidates: [setting('setting:basal_rate', 't2', 1.2)] }
      : { analysis_generation: 'guidance:1:3:before:6:r7', input_revision: 7,
        candidates: [setting('setting:basal_rate', 't1', 1.1)], input_data_age: BEFORE_SYNC });
  };
  fake.client.fetchDiagnoseFindings = (...args) => {
    fake.calls.push({ name: 'findings', args });
    return stalled ?? Promise.resolve({ outcome_patterns: [], rows: [], ...(after ? {} : { input_data_age: BEFORE_SYNC }) });
  };
  fake.client.fetchAnalysis = () => Promise.resolve(after ? { basal: settingSlots(1.2), ic_blocks: [] }
    : { basal: settingSlots(1.1), ic_blocks: [], input_data_age: BEFORE_SYNC });
  fake.client.recordDone = (body) => {
    sent.push(body);
    if (body.state_token !== (after ? 't2' : 't1')) return Promise.reject(refusal(412));
    plans.push(body);
    return Promise.resolve({});
  };
  return { fake, client: fake.client, plans, sent,
    sync: (stall) => {
      after = true;
      if (stall) stalled = new Promise((resolve) => { open = () => resolve({ outcome_patterns: [], rows: [] }); });
    },
    release: () => { stalled = null; open(); } };
}

for (const path of ['catch-up', 'Retry']) {
  test(`${path}: a Done pressed while the Queue still draws its earlier card names that card's token (#702)`, async () => {
    const engine = drawnEngine();
    const live = createLive({ client: engine.client, glossary: [], pause: () => Promise.resolve() });
    await live.readTab('queue');
    engine.sync(true);
    const reading = path === 'catch-up' ? live.catchUp('queue') : live.retryTab('queue');
    await landed();
    const done = live.queueWrites.done('setting:basal_rate', 't1');
    await landed();
    engine.release();
    await Promise.allSettled([reading, done]);
    assert.equal(engine.sent[0].state_token, 't1', 'the drawn card\'s token, verbatim');
    assert.deepEqual(engine.plans, [], 'which the engine refuses, so nothing is recorded');
  });
}

test('the Queue\'s guidance lands only with the rest of its composed read, so no card is drawn from two reads (#702)', async () => {
  const engine = drawnEngine();
  const live = createLive({ client: engine.client, glossary: [], pause: () => Promise.resolve() });
  await live.readTab('queue');
  engine.sync(true);
  const reading = live.catchUp('queue');
  await landed();
  assert.equal(engine.fake.count('guidance'), 2, 'the new guidance has landed');
  assert.equal(live.answers.queue.wearer.guidance.candidates[0].state_token, 't1',
    'the Queue still draws the earlier card, its findings read in flight');
  assert.equal(live.answers.queue.wearer.analyze.basal[0].estimate.value, 1.1);
  engine.release();
  await reading;
  assert.equal(live.answers.queue.wearer.guidance.candidates[0].state_token, 't2', 'then the whole read lands');
  assert.equal(live.answers.queue.wearer.analyze.basal[0].estimate.value, 1.2);
});

/** The engine at revision A, then at B once `move()` is called, nothing labelled: at each, the basal card under
 *  token `t<rev>` and the pooled analysis it comes from, A's over 9 nights and B's over 10. With `behind`, the
 *  guidance A serves is its labelled predecessor (#579). */
function movingEngine({ behind = false } = {}) {
  const fake = fakeClient();
  let rev = 'A';
  fake.client.fetchGuidance = (...args) => {
    fake.calls.push({ name: 'guidance', args });
    return Promise.resolve({ analysis_generation: `g${rev}`, input_revision: 7,
      candidates: [setting('setting:basal_rate', `t${rev}`, rev === 'A' ? 1.1 : 1.2)],
      ...(behind && rev === 'A' ? { input_data_age: BEFORE_SYNC } : {}) });
  };
  fake.client.fetchAnalysis = (...args) => {
    fake.calls.push({ name: 'analyze', args });
    const value = rev === 'A' ? 1.1 : 1.2;
    return Promise.resolve({ basal: settingSlots(value).map((s) => ({ ...s, days: rev === 'A' ? 9 : 10 })), ic_blocks: [] });
  };
  return { client: fake.client, fake, move: () => { rev = 'B'; }, token: () => `t${rev}` };
}
/** The revision of the card the Queue draws, and of the analysis it prints its number from. */
const drawnFrom = (live) => {
  const { guidance, analyze } = live.answers.queue.wearer;
  return { card: guidance.candidates[0].state_token, analysis: { 1.1: 'tA', 1.2: 'tB' }[analyze.basal[0].estimate.value],
    nights: analyze.basal[0].days };
};

// One card, one analysis (ADR 702 rule 5): whatever reads the Queue's guidance again reads its analysis with it,
// so a Setting card never prints one revision's suggestion beside another's number, nights and dots.
for (const [path, before] of [
  ['a Queue write', () => undefined],
  ['a Day write, then a Queue write', (live) => live.dayWrites.answer(ANSWERED, 'no')],
]) {
  test(`after the engine moves, ${path} draws the card and its analysis from one revision (#702)`, async () => {
    const engine = movingEngine();
    const live = createLive({ client: engine.client, glossary: [], pause: () => Promise.resolve() });
    await live.readTab('queue');
    engine.move();
    await before(live);
    await live.queueWrites.snooze('setting:basal_rate', 'tA').catch(() => undefined);
    assert.deepEqual(drawnFrom(live), { card: 'tB', analysis: 'tB', nights: 10 });
  });
}

for (const [failing, name] of [['guidance', 'fetchGuidance'], ['analysis', 'fetchAnalysis']]) {
  test(`a failed read of the Queue's ${failing} forgets its pair, so the next read draws one revision (#702)`, async () => {
    const engine = movingEngine();
    const read = engine.client[name];
    let failed = false;
    engine.client[name] = (...args) => {
      if (failed) return read(...args);
      failed = true;
      return Promise.reject(new Error('offline'));
    };
    const live = createLive({ client: engine.client, glossary: [], pause: () => Promise.resolve() });
    await live.readTab('queue').catch(() => undefined);
    engine.move();
    await live.readTab('queue');
    assert.deepEqual(drawnFrom(live), { card: 'tB', analysis: 'tB', nights: 10 });
  });
}

test('a catch-up that reads the Queue\'s guidance again reads its analysis with it (#702)', async () => {
  const engine = movingEngine({ behind: true });
  const live = createLive({ client: engine.client, glossary: [], pause: () => Promise.resolve() });
  await live.readTab('queue');
  assert.deepEqual(drawnFrom(live), { card: 'tA', analysis: 'tA', nights: 9 });
  engine.move();
  await live.catchUp('queue');
  assert.deepEqual(drawnFrom(live), { card: 'tB', analysis: 'tB', nights: 10 });
});

test('a Done on a superseded card is refused outright; its Retry re-sends its own token, is refused again and dropped, and nothing is recorded (#702)', async () => {
  const engine = drawnEngine();
  const live = createLive({ client: engine.client, glossary: [] });
  await live.readTab('queue');
  engine.sync(false);
  await assert.rejects(live.queueWrites.done('setting:basal_rate', 't1'));
  assert.deepEqual(live.queueWrites.held().refused, [{ kind: 'done', subject: 'setting:basal_rate', token: 't1' }],
    'held: "Not saved" with Retry');
  assert.equal(live.answers.queue.wearer.guidance.candidates[0].state_token, 't2', 'the Queue draws the current card');
  assert.deepEqual(await live.queueWrites.retry(), [], 'Retry saves nothing');
  assert.deepEqual(engine.sent.map((body) => body.state_token), ['t1', 't1'], 'a Retry never re-points the write');
  assert.deepEqual(live.queueWrites.held().refused, [], 'refused again outright, it is dropped (ADR 666)');
  assert.deepEqual(engine.plans, []);
  await live.queueWrites.done('setting:basal_rate', 't2');
  assert.deepEqual(engine.plans.map((body) => body.state_token), ['t2'], 'a Done on the redrawn card is its own press');
});

test('Queue writes made in a burst each send their own card\'s token beside a fresh read\'s generation, and each saves (#702)', async () => {
  for (const burst of [[['done', 'setting:basal_rate', 'tb'], ['done', 'setting:carb_ratio', 'tc']],
    [['snooze', 'setting:carb_ratio', 'tc'], ['done', 'setting:carb_ratio', 'tc']]]) {
    const fake = fakeClient();
    // Every saved write advances the generation and the revision; no follow-up write changes a token.
    let generation = 1;
    const tokens = { 'setting:basal_rate': 'tb', 'setting:carb_ratio': 'tc' };
    fake.client.fetchGuidance = () => Promise.resolve({ analysis_generation: `g${generation}`,
      input_revision: generation, candidates: Object.entries(tokens).map(([s, t]) => setting(s, t, 1.2)) });
    const sent = [];
    const engine = (subject, body) => {
      sent.push(body);
      if (body.state_token !== tokens[subject]) return Promise.reject(refusal(412));
      if ((body.generation ?? body.analysis_generation) !== `g${generation}`) return Promise.reject(refusal(409));
      generation += 1;
      return Promise.resolve({});
    };
    fake.client.recordDone = (body) => engine(body.subject, body);
    fake.client.setGuidancePreference = (subject, body) => engine(subject, body);
    const live = createLive({ client: fake.client, glossary: [] });
    await live.readTab('queue');
    await Promise.all(burst.map(([kind, subject, token]) => live.queueWrites[kind](subject, token)));
    assert.deepEqual(sent.map((body) => [body.state_token, body.generation ?? body.analysis_generation]),
      [[burst[0][2], 'g1'], [burst[1][2], 'g2']], 'each its own card\'s token, the second on a read after the first');
    assert.deepEqual(live.queueWrites.held().refused, []);
  }
});

test('a Focus sends its card\'s token with its cause or its habit, and an Undo pressed before its Done is answered sends the Done\'s acknowledgment (#702)', async () => {
  const fake = fakeClient();
  let served = [setting('setting:basal_rate', 'tb', 1.2),
    { subject: 'habit:missed_meal', kind: 'habit', lever: 'missed_meal', title: 'Habit', units: null, priority: 1,
      admitted: true, preference: { set_aside: false }, decision: null, state_token: 'th' },
    { subject: 'pattern:p0', pattern_key: 'p0', kind: 'pattern', title: 'Pattern', units: null, priority: 0,
      admitted: true, preference: { set_aside: false }, decision: null, state_token: 'tp' }];
  fake.client.fetchGuidance = () => Promise.resolve({ analysis_generation: 'g1', input_revision: 7, candidates: served });
  const pinned = [];
  fake.client.pinFocus = (body) => { pinned.push(body); return Promise.resolve({}); };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  await live.queueWrites.pin('pattern:p0', 'late_bolus', 'tp');
  await live.queueWrites.pin('habit:missed_meal', undefined, 'th');
  assert.deepEqual(pinned.map(({ request_id: _, ...body }) => body), [
    { pattern_key: 'p0', lever: 'late_bolus', outcome_window: { start_min: 0, end_min: 1440 }, subject: 'pattern:p0',
      input_revision: 7, analysis_generation: 'g1', state_token: 'tp' },
    { lever: 'missed_meal', subject: 'habit:missed_meal', input_revision: 7, analysis_generation: 'g1',
      state_token: 'th' }]);
  // The Undo is made while its Done waits for an answer; it reads the acknowledgment the Done left when sent.
  const done = byHand();
  fake.client.recordDone = (body) => {
    const answered = done.send(body);
    return answered.then(() => {
      served = served.map((c) => (c.subject === 'setting:basal_rate'
        ? { ...c, acknowledgment: { state: 'waiting', applied_at: '2026-01-02 00:00:00' } } : c));
    });
  };
  const withdrawn = [];
  fake.client.withdrawDone = (body) => { withdrawn.push(body); return Promise.resolve({}); };
  const doing = live.queueWrites.done('setting:basal_rate', 'tb');
  const undoing = live.queueWrites.undoDone('setting:basal_rate');
  await landed();
  assert.equal(done.calls[0][0].state_token, 'tb');
  done.answer();
  await Promise.all([doing, undoing]);
  assert.deepEqual(withdrawn.map((body) => body.applied_at), ['2026-01-02 00:00:00']);
  assert.equal('state_token' in withdrawn[0], false, 'an Undo names no suggestion');
});

test('the Overview reads each window\'s profile and basal estimate once, the first window first and the others behind it, its profile shared with Day', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  const windows = (name) => fake.calls.filter((c) => c.name === name).map((c) => c.args[0] ?? 'default');
  await live.readTab('overview');
  assert.equal(windows('time-of-day')[0], 14, 'the tab is shown once its first window lands');
  assert.equal(windows('analyze')[0], 14);
  assert.equal(fake.count('navigator'), 0, 'the Overview draws no days');
  // The other two windows are read behind the first (#566), with no switch to them...
  await new Promise((resolve) => { setImmediate(resolve); });
  assert.deepEqual(windows('time-of-day'), [14, 30, 90]);
  assert.deepEqual(Object.keys(live.answers.overview.wearer.analyze).sort(), ['14', '30', '90']);
  // ...so switching to one reads nothing more.
  await live.readWindow('30');
  await live.readWindow('90');
  await live.readWindow('14');
  assert.deepEqual(windows('time-of-day'), [14, 30, 90], 'every window, each read once');
  assert.deepEqual(windows('analyze'), [14, 'default', 90], 'the 30 d basal estimate is the default analysis');
  await live.readTab('queue');
  assert.deepEqual(windows('analyze'), [14, 'default', 90, 30], 'which the Queue does not share: it reads the pooled one');
  assert.deepEqual(Object.keys(live.answers.overview.wearer.analyze).sort(), ['14', '30', '90']);
  assert.deepEqual(Object.keys(live.answers.overview.wearer.time_of_day).sort(), ['14', '30', '90']);
  await live.readTab('day');
  assert.deepEqual(windows('time-of-day'), [14, 30, 90], 'Day reads the target range from the first window');
});

test('the Queue reads the pooled 30 d analysis under its own read, and the Overview keeps its unpooled one (ADR 702)', async () => {
  const fake = fakeClient();
  const age = { revision: 6, covers_to: '2026-01-01 00:00:00' };
  let earlier = 1;
  fake.client.fetchAnalysis = (...args) => {
    fake.calls.push({ name: 'analyze', args });
    const behind = args[1]?.pool && earlier-- > 0;
    return Promise.resolve({ basal: [], ic_blocks: [], ...(behind ? { input_data_age: age } : {}) });
  };
  const pooled = (c) => c.args[1]?.pool === true;
  const unpooled30 = (c) => c.args[0] === undefined;
  const live = createLive({ client: fake.client, glossary: [], pause: () => Promise.resolve() });
  await live.readTab('queue');
  assert.deepEqual(fake.calls.filter((c) => c.name === 'analyze').map((c) => c.args), [[30, { pool: true }]],
    'the Queue reads the pooled 30 d analysis, and only it');
  assert.equal(live.behind('queue'), true, 'an earlier pooled answer marks the Queue');
  await live.readTab('overview');
  await live.readWindow('30');
  await new Promise((resolve) => { setImmediate(resolve); });
  assert.equal(fake.count('analyze', unpooled30), 1, 'the Overview\'s 30 d basal estimate is its own unpooled read');
  assert.equal(fake.count('analyze', pooled), 1, 'which reads no pooled analysis');
  assert.equal(live.behind('overview'), false, 'the Queue\'s earlier pooled answer is not the Overview\'s');
  await live.catchUp('queue');
  assert.equal(live.behind('queue'), false);
  assert.equal(fake.count('analyze', pooled), 2, 'the Queue catches up on its pooled read');
  assert.equal(fake.count('analyze', unpooled30), 1, 'and not on the Overview\'s');
  await live.retryTab('queue');
  assert.equal(fake.count('analyze', pooled), 3, 'the Queue\'s Retry reads its pooled analysis again');
  assert.equal(fake.count('analyze', unpooled30), 1, 'and not the Overview\'s');
  await live.retryTab('overview');
  assert.equal(fake.count('analyze', unpooled30), 2, 'the Overview\'s Retry reads its own');
  assert.equal(fake.count('analyze', pooled), 3, 'and not the Queue\'s');
});

test('an answer the engine served from before its last sync marks its tab, and only it is read again until current (#566)', async () => {
  const fake = fakeClient();
  const age = { revision: 6, covers_to: '2026-01-01 00:00:00', newest_covers_to: '2026-01-01 01:00:00' };
  let earlier = 2;
  fake.client.fetchExploreTimeOfDay = (...args) => {
    fake.calls.push({ name: 'time-of-day', args });
    return Promise.resolve(args[0] === 14 && earlier-- > 0 ? { window: null, input_data_age: age } : { window: null });
  };
  const pauses = [];
  const live = createLive({ client: fake.client, glossary: [], pause: (ms) => { pauses.push(ms); return Promise.resolve(); } });
  await live.readTab('overview');
  await live.readWindow('14');
  assert.equal(live.behind('overview'), true, 'the 14 d profile is an earlier answer');
  assert.equal(live.stale('overview'), true);
  assert.equal(live.behind('day'), true, 'and so is the Day screen\'s, which reads it');
  assert.equal(live.behind('queue'), false);
  const outcomes = fake.count('outcomes');
  await live.catchUp('overview');
  assert.equal(live.behind('overview'), false, 'read again until current');
  assert.equal(live.stale('overview'), false, 'and the mark clears by itself');
  assert.equal(live.behind('day'), false);
  assert.deepEqual(pauses, [1000, 2000], 'a pause before each read again, growing');
  assert.equal(fake.count('time-of-day', (c) => c.args[0] === 14), 3);
  assert.equal(fake.count('time-of-day', (c) => c.args[0] !== 14), 2, 'the current windows are not read again');
  assert.equal(fake.count('outcomes'), outcomes, 'nor anything else the tab drew');
  assert.equal(live.answers.overview.wearer.time_of_day['14'].input_data_age, undefined);
});

test('the Overview counts only what its selected window draws as behind, and catches up only that (#651)', async () => {
  const fake = fakeClient();
  const age = { revision: 6, covers_to: '2026-01-01 00:00:00' };
  let earlier = 1;
  fake.client.fetchAnalysis = (...args) => {
    fake.calls.push({ name: 'analyze', args });
    return Promise.resolve({ basal: [], ic_blocks: [], ...(args[0] === 90 && earlier-- > 0 ? { input_data_age: age } : {}) });
  };
  const live = createLive({ client: fake.client, glossary: [], pause: () => Promise.resolve() });
  await live.readTab('overview');
  await live.readWindow('14');
  await new Promise((resolve) => { setImmediate(resolve); });
  assert.ok(live.answers.overview.wearer.analyze['90'], 'the 90 d window is read behind the first');
  assert.equal(live.behind('overview'), false, 'an earlier 90 d answer is not on screen');
  await live.catchUp('overview');
  assert.equal(fake.count('analyze', (c) => c.args[0] === 90), 1, 'and is not read again while it is not');
  await live.readWindow('90');
  assert.equal(live.behind('overview'), true, 'once 90 d is selected, it is');
  await live.catchUp('overview');
  assert.equal(live.behind('overview'), false);
  assert.equal(fake.count('analyze', (c) => c.args[0] === 90), 2);
});

test('a Queue drawn from an earlier case file is marked until its case files are current (#581)', async () => {
  const fake = fakeClient();
  const age = { revision: 6, covers_to: '2026-01-01 00:00:00' };
  let earlier = 1;
  const { fetchDiagnoseFindingCase } = fake.client;
  fake.client.fetchDiagnoseFindingCase = async (opts) => {
    const answer = await fetchDiagnoseFindingCase(opts);
    return earlier-- > 0 ? { ...answer, input_data_age: age } : answer;
  };
  const live = createLive({ client: fake.client, glossary: [], pause: () => Promise.resolve() });
  await live.readTab('queue');
  assert.equal(live.behind('queue'), true, 'a case file the Queue drew is an earlier answer');
  const preparations = fake.count('case-preparation');
  await live.catchUp('queue');
  assert.equal(live.behind('queue'), false, 'read again until current');
  assert.equal(fake.count('case-preparation'), preparations + 1, 'its preparation read again with it');
});

test('a Queue or Changes drawn from an answer served while a sync landed is marked until current (#579)', async () => {
  const fake = fakeClient(history({ activeKind: 'trial' }));
  const age = { revision: 6, covers_to: '2026-01-01 00:00:00' };
  const earlier = { guidance: 1, findings: 1, focus: 1, roster: 1, detail: 1 };
  const once = (name, answer) => (earlier[name]-- > 0 ? { ...answer, input_data_age: age } : answer);
  const { fetchGuidance, fetchDiagnoseFindings, fetchFocuses, fetchVerifyTrials } = fake.client;
  fake.client.fetchGuidance = async () => once('guidance', await fetchGuidance());
  fake.client.fetchDiagnoseFindings = async () => once('findings', await fetchDiagnoseFindings());
  fake.client.fetchFocuses = async () => once('focus', await fetchFocuses());
  fake.client.fetchVerifyTrials = async (opts) => once(opts?.selected ? 'detail' : 'roster', await fetchVerifyTrials(opts));
  const live = createLive({ client: fake.client, glossary: [], pause: () => Promise.resolve() });
  await Promise.all([live.readTab('queue'), live.readTab('changes')]);
  assert.equal(live.behind('queue'), true, 'the Queue drew earlier answers');
  assert.equal(live.behind('changes'), true, 'and so did Changes');
  assert.equal(live.behind('overview'), false);
  await Promise.all([live.catchUp('queue'), live.catchUp('changes')]);
  assert.equal(live.behind('queue'), false, 'read again until current');
  assert.equal(live.behind('changes'), false);
  assert.equal(fake.count('guidance'), 2);
  assert.equal(fake.count('findings'), 2);
  assert.equal(fake.count('focus'), 2);
  assert.equal(fake.count('trials', detail), 2, 'the active Trial\'s detail, once again');
});

test('an answer that stays behind is read again while the page is visible, the pause growing to a ceiling, until current (#651)', async () => {
  const fake = fakeClient();
  let earlier = 11;
  fake.client.fetchMealSize = (...args) => {
    fake.calls.push({ name: 'meal-size', args });
    return Promise.resolve({ window: null, sizes: [],
      ...(args[0] === 14 && earlier-- > 0 ? { input_data_age: { revision: 1, covers_to: '2026-01-01 00:00:00' } } : {}) });
  };
  const pauses = [];
  const live = createLive({ client: fake.client, glossary: [], pause: (ms) => { pauses.push(ms); return Promise.resolve(); } });
  await live.readTab('overview');
  await Promise.all([live.catchUp('overview'), live.catchUp('overview')]);
  assert.equal(live.behind('overview'), false, 'read again until current, never given up on');
  assert.deepEqual(pauses, [1000, 2000, 4000, 8000, 15000, 30000, 60000, 120000, 240000, 300000, 300000],
    'the early pauses, then doubling to five minutes, which repeats; one catch-up at a time');
  assert.equal(fake.count('meal-size', (c) => c.args[0] === 14), 12);
});

test('a catch-up stops once its tab is no longer on screen, and goes on when asked for again (#651)', async () => {
  const fake = fakeClient();
  let earlier = 4;
  fake.client.fetchMealSize = (...args) => {
    fake.calls.push({ name: 'meal-size', args });
    return Promise.resolve({ window: null, sizes: [],
      ...(args[0] === 14 && earlier-- > 0 ? { input_data_age: { revision: 1, covers_to: '2026-01-01 00:00:00' } } : {}) });
  };
  let tab = 'overview';
  const pauses = [];
  const live = createLive({ client: fake.client, glossary: [],
    pause: (ms) => { pauses.push(ms); if (pauses.length === 2) tab = 'queue'; return Promise.resolve(); } });
  await live.readTab('overview');
  await live.catchUp('overview', () => tab === 'overview');
  assert.equal(live.behind('overview'), true, 'still marked');
  assert.equal(fake.count('meal-size', (c) => c.args[0] === 14), 2, 'no read once the person left the tab');
  tab = 'overview';
  await live.catchUp('overview', () => tab === 'overview');
  assert.equal(live.behind('overview'), false, 'back on it, read again until current');
});

test('a window whose read failed is no longer marked once a read of that window succeeds (#652)', async () => {
  const fake = fakeClient();
  let fail = 2;
  fake.client.fetchInsulin = (window) => (window === 30 && fail-- > 0 ? Promise.reject(new Error('no answer'))
    : Promise.resolve({ window: null, delivery_days: 0 }));
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('overview');
  await new Promise((resolve) => { setImmediate(resolve); });
  await assert.rejects(live.readWindow('30'));
  assert.equal(live.stale('overview'), true);
  await live.readWindow('14');
  assert.equal(live.stale('overview'), false, 'the window on screen was read');
  await live.readWindow('30');
  assert.equal(live.stale('overview'), false, 'switching back reads the failed window again, and it lands');
});

test('a hidden page reads nothing again, and a catch-up asked for once it is visible again goes on (#651)', async () => {
  const fake = fakeClient();
  let earlier = 4;
  fake.client.fetchMealSize = (...args) => {
    fake.calls.push({ name: 'meal-size', args });
    return Promise.resolve({ window: null, sizes: [],
      ...(args[0] === 14 && earlier-- > 0 ? { input_data_age: { revision: 1, covers_to: '2026-01-01 00:00:00' } } : {}) });
  };
  let visible = true;
  const pauses = [];
  const live = createLive({ client: fake.client, glossary: [], visible: () => visible,
    pause: (ms) => { pauses.push(ms); if (pauses.length === 2) visible = false; return Promise.resolve(); } });
  await live.readTab('overview');
  await live.catchUp('overview');
  assert.equal(live.behind('overview'), true, 'still marked');
  assert.equal(fake.count('meal-size', (c) => c.args[0] === 14), 2, 'the read due once the page was hidden was not made');
  await live.catchUp('overview');
  assert.equal(fake.count('meal-size', (c) => c.args[0] === 14), 2, 'nor any while it stays hidden');
  visible = true;
  await live.catchUp('overview');
  assert.equal(live.behind('overview'), false, 'once visible, read again until current');
});

test('a failed read keeps its tab marked until that tab\'s own read or Retry succeeds, a window read landing meanwhile (#652)', async () => {
  const fake = fakeClient();
  let fail = 1;
  const { fetchOutcomes } = fake.client;
  fake.client.fetchOutcomes = (window) => (window === 30 && fail-- > 0
    ? Promise.reject(new Error('refused')) : fetchOutcomes(window));
  const live = createLive({ client: fake.client, glossary: [] });
  await assert.rejects(live.readTab('overview'));
  assert.equal(live.stale('overview'), true, 'the earlier metrics are not current');
  await live.readWindow('14');
  assert.equal(live.stale('overview'), true, 'a profile landing does not clear it');
  await live.catchUp('overview');
  assert.equal(live.stale('overview'), true, 'nor does a catch-up with nothing behind');
  assert.equal(live.stale('queue'), false, 'the other tabs are not marked');
  await live.retryTab('overview');
  assert.equal(live.stale('overview'), false, 'Retry reads it again, and it is current');
});

test('a tab read that began before a failure does not clear it as it lands (#652)', async () => {
  const fake = fakeClient();
  let release;
  const { fetchOutcomes } = fake.client;
  fake.client.fetchOutcomes = (window) => (window === 14
    ? new Promise((resolve) => { release = () => resolve(fetchOutcomes(window)); }) : fetchOutcomes(window));
  fake.client.fetchInsulin = (window) => (window === 30 ? Promise.reject(new Error('refused'))
    : Promise.resolve({ window: null, delivery_days: 0 }));
  const live = createLive({ client: fake.client, glossary: [] });
  const tab = live.readTab('overview');
  await assert.rejects(live.readWindow('30'));
  release();
  await tab;
  assert.equal(live.stale('overview'), true, 'the 30 d window failed after that read began');
});

test('a window read that fails marks its tab, and the tab\'s Retry reads the selected window first (#653)', async () => {
  const fake = fakeClient();
  let fail = 2;
  fake.client.fetchInsulin = (window) => (window === 30 && fail-- > 0 ? Promise.reject(new Error('no answer'))
    : Promise.resolve({ window: null, delivery_days: 0 }));
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('overview');
  await new Promise((resolve) => { setImmediate(resolve); });
  assert.equal(live.stale('overview'), false, 'a window read behind the first, not on screen, marks nothing');
  await assert.rejects(live.readWindow('30'), 'the window switched to cannot be read');
  assert.equal(live.stale('overview'), true, 'Unavailable with Retry, its earlier answers kept');
  await live.retryTab('overview');
  assert.equal(live.stale('overview'), false);
  assert.ok(live.answers.overview.wearer.insulin['30'], 'Retry read the window on screen');
});

test('concurrent tabs share one request for an answer in flight', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  await Promise.all([live.readTab('queue'), live.readTab('changes'), readSettings(live)]);
  assert.equal(fake.count('guidance'), 1);
  assert.equal(fake.count('trials', (c) => !detail(c)), 1);
});

test('Settings reads no guidance, and its root resolves once the status has landed', async () => {
  const fake = fakeClient();
  // The pump profile and the account are the slow reads; the root must not wait on them.
  let landPump;
  fake.client.fetchPumpSettings = () => new Promise((resolve) => { landPump = resolve; });
  const live = createLive({ client: fake.client, glossary: [] });
  const pump = live.settings.read('pump');
  let pumpLanded = false;
  pump.then(() => { pumpLanded = true; });
  await live.settings.read('status');
  await live.settings.read('account');
  assert.equal(pumpLanded, false, 'the status and account resolved while the pump profile is still in flight');
  assert.equal(live.answers.status.ok.last_attempt_at, null, 'the status the root draws is read');
  landPump({ configured: false });
  await pump;
  await live.settings.badges();
  assert.equal(fake.count('guidance'), 0, 'no guidance read');
  assert.equal(fake.count('status'), 1);
  assert.deepEqual(live.answers.settings.pump_settings.wearer, { configured: false });
});

test('a status read that says signed in is the status the adapter holds (ADR 534)', async () => {
  const fake = fakeClient();
  fake.client.fetchStatus = () => Promise.resolve({ last_attempt_at: null, last_success_at: null, last_error: null,
    signed_in: true });
  const live = createLive({ client: fake.client, glossary: [] });
  assert.equal(live.answers.status.ok.signed_in, undefined, 'nothing is held before the read');
  await live.settings.read('status');
  assert.equal(live.answers.status.ok.signed_in, true);
});

test('Retry on a Settings part reads only that part again', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  await readSettings(live);
  await live.settings.retry('pump');
  assert.equal(fake.count('pump'), 2);
  assert.equal(fake.count('credentials'), 1);
  assert.equal(fake.count('status'), 1);
});

test('a picked day reads what the engine counted on it once, kept to what the chart marks', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readDay('2026-01-05');
  await live.readDay('2026-01-05');
  assert.equal(fake.count('model-view'), 1);
  assert.deepEqual(fake.calls.find((c) => c.name === 'model-view').args, ['2026-01-05']);
  assert.deepEqual(live.answers.day.days['2026-01-05'].model_view, {
    date: '2026-01-05',
    findings: [{ t: '2026-01-05 13:10:00', kind: 'meal', bg: null,
      levers: [{ lever: 'late_bolus', title: 'Late bolus' }] }],
  });
});

test('stepping quickly through days reads the day landed on, not every day passed (#655)', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  const days = ['2026-01-03', '2026-01-04', '2026-01-05', '2026-01-06'];
  await Promise.all(days.map((iso) => live.readDay(iso)));
  assert.deepEqual(fake.calls.filter((c) => c.name === 'model-view').map((c) => c.args[0]), ['2026-01-06']);
  assert.deepEqual(Object.keys(live.answers.day.days), ['2026-01-06']);
  assert.equal(live.shownDay(), '2026-01-06');
});

test('a day that cannot be read rejects, and is read again when it is asked for again (#654)', async () => {
  const fake = fakeClient();
  let refuse = true;
  const timeline = fake.client.fetchTimeline;
  fake.client.fetchTimeline = (range) => (refuse ? Promise.reject(new Error('unavailable')) : timeline(range));
  const live = createLive({ client: fake.client, glossary: [] });
  await assert.rejects(live.readDay('2026-01-05'));
  refuse = false;
  await live.readDay('2026-01-05');
  assert.ok(live.answers.day.days['2026-01-05']);
});

// Log carbs' clock (#658, ADR 658): the store's wall clock, read fresh each time
// Log carbs opens, never the browser's zone. `ahead` hours past UTC: fourteen and
// a half is a zone no browser running these tests is in.
const servedClock = (ahead) => new Date(Date.now() + ahead * 3600000).toISOString().slice(0, 19).replace('T', ' ');
/** Whether `clock` reads `ahead` hours past UTC, to the minute. */
const reads = (clock, ahead) => Math.abs(Date.parse(`${clock()}:00Z`) - Date.parse(`${servedClock(ahead)}Z`)) < 61000;

test('Log carbs reads the store\'s clock with no day read at all, as when no day can be read (#658)', async () => {
  const fake = fakeClient();
  fake.client.fetchCarbs = () => Promise.resolve({ carb_entries: [], now: servedClock(14.5) });
  const live = createLive({ client: fake.client, glossary: [] });
  assert.ok(reads(await live.readClock(), 14.5));
});

test('Log carbs reads the store\'s clock fresh after a reload, though the days drawn are remembered (#658)', async () => {
  const fake = fakeClient();
  let clocks = 0;
  fake.client.fetchCarbs = () => { clocks += 1; return Promise.resolve({ carb_entries: [], now: servedClock(14.5) }); };
  const memory = { load: () => ({ tabs: ['day'], answers: { day: { states: {}, days: { '2026-01-05': {} }, prompts: {}, months: {} } } }),
    save: () => undefined };
  const live = createLive({ client: fake.client, glossary: [], memory });
  assert.ok(live.answers.day.days['2026-01-05'], 'the remembered day draws');
  assert.ok(reads(await live.readClock(), 14.5));
  assert.equal(clocks, 1);
});

test('each opening reads the clock again, so a page left open follows the store across a clock change (#658)', async () => {
  const fake = fakeClient();
  let ahead = 14.5;
  fake.client.fetchCarbs = () => Promise.resolve({ carb_entries: [], now: servedClock(ahead) });
  const live = createLive({ client: fake.client, glossary: [] });
  assert.ok(reads(await live.readClock(), 14.5));
  ahead = 13.5;
  await live.readDay('2026-01-05');
  assert.ok(reads(await live.readClock(), 13.5));
  assert.deepEqual(Object.keys(live.answers.day.days['2026-01-05'].carbs), ['carb_entries'], 'the clock is not kept as the day');
});

test('a clock the engine cannot serve rejects; nothing is guessed (#658)', async () => {
  const fake = fakeClient();
  fake.client.fetchCarbs = () => Promise.reject(new Error('unavailable'));
  await assert.rejects(createLive({ client: fake.client, glossary: [] }).readClock());
});

test('Log carbs posts the whole time it is given, on that date', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  // A Retry after midnight still logs the entry on the day it was saved for.
  await live.dayWrites.logCarbs(30, '2025-05-14 23:59');
  const [logged] = fake.calls.filter((c) => c.name === 'log').map((c) => c.args[0]);
  assert.deepEqual({ t: logged.t, grams: logged.grams, certainty: logged.certainty, source: logged.source },
    { t: '2025-05-14 23:59:00', grams: 30, certainty: 'exact', source: 'manual' });
});

test('Log carbs reads its entry\'s day again last, so the day lands as the write resolves', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readDay('2025-05-14');
  await live.readDay('2025-05-15');
  const before = fake.calls.length;
  await live.dayWrites.logCarbs(30, '2025-05-14 12:00');
  const reread = fake.calls.slice(before).filter((c) => c.name === 'timeline').map((c) => c.args[0].start.slice(0, 10));
  assert.deepEqual(reread, ['2025-05-15', '2025-05-14']);
});

test('a whole-profile Trial and a candidate of an unknown kind are read through, never dropped or fatal', async () => {
  const served = history({ activeKind: 'trial' });
  Object.assign(served.trials[29], { parameter: 'profile', slot: null, before: null, after: null });
  served.candidates.push({ subject: 'habit:missed_meal', kind: 'habit', title: 'Habit', units: null, priority: 99,
    admitted: true, preference: { set_aside: false }, decision: null });
  const fake = fakeClient(served);
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('changes');
  await live.readTab('queue');
  const active = live.answers.changes.wearer.trials.find((t) => t.id === 'trial:29');
  assert.equal(active.parameter, 'profile');
  assert.ok(active.reassessment, 'the active profile Trial is reassessed like any Trial');
  const unknown = live.answers.queue.wearer.guidance.candidates.find((c) => c.subject === 'habit:missed_meal');
  assert.equal(unknown.queued, true);
});

test('the Day screen reads each other month once, and the navigator\'s own month not at all', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('day');
  assert.equal(fake.count('navigator'), 1);
  await live.readMonth('2026-01');
  assert.equal(fake.count('navigator'), 1, 'the month already read is not read again');
  await live.readMonth('2025-12');
  await live.readMonth('2025-12');
  assert.equal(fake.count('navigator'), 2, 'stepping back reads the previous month once');
  assert.deepEqual(fake.calls.filter((c) => c.name === 'navigator').map((c) => c.args[0]), [undefined, '2025-12']);
  assert.equal(live.answers.day.months['2025-12'].month, '2025-12');
});

test('a month that cannot be read is read again on the next ask', async () => {
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('day');
  const real = fake.client.fetchDayNavigator;
  fake.client.fetchDayNavigator = (month) => (month === '2025-12' ? Promise.reject(new Error('down')) : real(month));
  await assert.rejects(live.readMonth('2025-12'));
  fake.client.fetchDayNavigator = real;
  await live.readMonth('2025-12');
  assert.equal(live.answers.day.months['2025-12'].month, '2025-12');
});

// --- Remembered answers (#522) -------------------------------------------------

/** A Storage, in memory, with a switch that refuses every access. */
function fakeStorage() {
  const items = new Map();
  let refusing = false;
  const guard = () => { if (refusing) throw new Error('SecurityError'); };
  return {
    get length() { guard(); return items.size; },
    key: (i) => { guard(); return [...items.keys()][i] ?? null; },
    getItem: (k) => { guard(); return items.has(k) ? items.get(k) : null; },
    setItem: (k, v) => { guard(); items.set(k, String(v)); },
    removeItem: (k) => { guard(); items.delete(k); },
    keys: () => [...items.keys()],
    refuse: () => { refusing = true; },
  };
}

/** A browser's memory under one build and a token that can change. */
function browser(storage = fakeStorage(), build = 'build-1') {
  const holder = { token: 'token-a' };
  const memory = createMemory({ storage, build, token: () => holder.token });
  return { storage, memory, holder };
}

test('a refresh draws the remembered answers before the engine answers, then reads them again', async () => {
  const { storage, memory } = browser();
  const first = createLive({ client: fakeClient().client, glossary: [], memory });
  await first.readTab('queue');
  assert.equal(first.remembered('queue'), false, 'answers read this visit are not drawn from memory');

  // The page is refreshed: a new adapter over the same browser, and an engine that has not answered yet.
  let answer;
  const pending = new Promise((resolve) => { answer = resolve; });
  const fake = fakeClient();
  const slow = { ...fake.client, fetchGuidance: (...args) => pending.then(() => fake.client.fetchGuidance(...args)) };
  const refreshed = createLive({ client: slow, glossary: [], memory: createMemory({ storage, build: 'build-1', token: () => 'token-a' }) });
  assert.equal(refreshed.remembered('queue'), true);
  assert.equal(refreshed.remembered('overview'), false, 'a tab never read is not remembered');
  assert.equal(refreshed.answers.queue.wearer.guidance.candidates.length, 20, 'drawn before the engine answers');
  const read = refreshed.readTab('queue');
  assert.equal(refreshed.remembered('queue'), true, 'still drawn from memory while it is read again');
  answer();
  await read;
  assert.equal(fake.count('guidance'), 1, 'and read again behind what it shows');
  assert.equal(refreshed.remembered('queue'), false);
});

test('remembered answers are never read under another token or another build', async () => {
  const { storage, memory, holder } = browser();
  await createLive({ client: fakeClient().client, glossary: [], memory }).readTab('changes');
  holder.token = 'token-b';
  assert.equal(createLive({ client: fakeClient().client, glossary: [], memory }).remembered('changes'), false);
  const rebuilt = createMemory({ storage, build: 'build-2', token: () => 'token-a' });
  assert.equal(createLive({ client: fakeClient().client, glossary: [], memory: rebuilt }).remembered('changes'), false);
  // Saving under the new token drops what the old one kept.
  await createLive({ client: fakeClient().client, glossary: [], memory }).readTab('day');
  assert.equal(storage.keys().length, 1);
  holder.token = 'token-a';
  assert.equal(createLive({ client: fakeClient().client, glossary: [], memory }).remembered('changes'), false);
});

test('storage that refuses access keeps nothing, and every tab reads as before', async () => {
  const { storage, memory } = browser();
  storage.refuse();
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [], memory });
  await live.readTab('queue');
  assert.equal(live.remembered('queue'), false);
  assert.equal(fake.count('guidance'), 1);
});

test('a new token forgets every answer, and the next read asks the engine again', async () => {
  const { memory } = browser();
  const fake = fakeClient();
  const live = createLive({ client: fake.client, glossary: [{ term: 'kept' }], memory });
  await live.readTab('queue');
  live.reset();
  assert.deepEqual(live.answers.queue.wearer.guidance.candidates, []);
  assert.deepEqual(live.answers.glossary, [{ term: 'kept' }]);
  await live.readTab('queue');
  assert.equal(fake.count('guidance'), 2);
});

test('a remembered Settings part and a picked day draw at once after a refresh', async () => {
  const { storage, memory } = browser();
  const live = createLive({ client: fakeClient().client, glossary: [], memory });
  await live.settings.read('account');
  await live.readDay('2026-01-05');
  const refreshed = createLive({ client: fakeClient().client, glossary: [], memory: createMemory({ storage, build: 'build-1', token: () => 'token-a' }) });
  assert.equal(refreshed.remembered('settings account'), true);
  assert.ok(refreshed.answers.day.days['2026-01-05'].model_view);
});

test('a held signed-in status is drawn on the next visit before the engine answers (ADR 534)', async () => {
  // A signed-in browser holds no token.
  const { storage, memory, holder } = browser();
  holder.token = null;
  const fake = fakeClient();
  fake.client.fetchStatus = () => Promise.resolve({ last_attempt_at: null, last_success_at: null, last_error: null,
    signed_in: true });
  await createLive({ client: fake.client, glossary: [], memory }).settings.read('status');

  const refreshed = createLive({ client: fakeClient().client, glossary: [],
    memory: createMemory({ storage, build: 'build-1', token: () => null }) });
  assert.equal(refreshed.remembered('settings status'), true);
  assert.equal(refreshed.answers.status.ok.signed_in, true, 'held before any read');
});

/** A browser holding no token, whose held status says signed in: one status read that said so has landed. */
async function heldSignedIn() {
  const { storage, memory, holder } = browser();
  holder.token = null;
  const fake = fakeClient();
  fake.client.fetchStatus = () => Promise.resolve({ last_attempt_at: null, last_success_at: null, last_error: null,
    signed_in: true });
  await createLive({ client: fake.client, glossary: [], memory }).settings.read('status');
  const again = () => createMemory({ storage, build: 'build-1', token: () => null });
  return { again };
}

/** A client whose status read fails with `error`. */
function failingStatus(error) {
  const fake = fakeClient();
  fake.client.fetchStatus = () => Promise.reject(error);
  return fake.client;
}

test('a refused status read drops a held signed-in answer, and the next visit holds not signed in (ADR 534)', async () => {
  const { again } = await heldSignedIn();
  const live = createLive({ client: failingStatus(refusal(401)), glossary: [], memory: again() });
  assert.equal(live.answers.status.ok.signed_in, true, 'held before the read');
  await assert.rejects(live.settings.read('status'), (error) => error.status === 401, 'the refusal still rejects');
  assert.equal(live.answers.status.ok.signed_in, false);

  const next = createLive({ client: fakeClient().client, glossary: [], memory: again() });
  assert.equal(next.answers.status.ok.signed_in, false, 'held before any read');
});

test('a status read that cannot reach the engine, or fails on it, leaves a held signed-in answer (ADR 534)', async () => {
  for (const error of [refusal(null), refusal(500)]) {
    const { again } = await heldSignedIn();
    const live = createLive({ client: failingStatus(error), glossary: [], memory: again() });
    await assert.rejects(live.settings.read('status'));
    assert.equal(live.answers.status.ok.signed_in, true, `after a ${error.status ?? 'network'} failure`);
    const next = createLive({ client: fakeClient().client, glossary: [], memory: again() });
    assert.equal(next.answers.status.ok.signed_in, true, `remembered after a ${error.status ?? 'network'} failure`);
  }
});

test('a refused status read in a browser that holds no status draws as before: no sync attempt, not signed in (ADR 534)', async () => {
  const { memory } = browser();
  const live = createLive({ client: failingStatus(refusal(401)), glossary: [], memory });
  const before = { ...live.answers.status.ok };
  await assert.rejects(live.settings.read('status'));
  assert.deepEqual(live.answers.status.ok, { ...before, signed_in: false });
  assert.equal(live.remembered('settings status'), false, 'a refusal lands no Settings part');
});

test('a refresh draws Changes\' comparison from memory, kept to what the screen draws (#524)', async () => {
  const { storage, memory } = browser();
  const served = history({ activeKind: 'trial' });
  const fake = fakeClient(served);
  const trace = { alignment: 'clock', start_min: 120, start: 0, end: 180, episodes: 3, left_off: 0, bins: [], traces: null };
  const comparison = {
    availability: { state: 'available', reason: null },
    outcomes: [{ key: 'tir', unit: '%', before: 90, after: 95, assessment: { state: 'unclear' } }],
    denominators: { before: { readings: 900, contributing_meals: 4, coverage: [{ date: '2026-01-01' }] },
      after: { readings: 800, contributing_meals: 3, coverage: [] } },
    views: {
      before: { trace, basal: { delivered: 1, programmed: 1, above: 0, below: 0, minutes: 60 },
        occurrences: [{ trace: { cgm: [{ minute: 0, bg: 100 }] } }], clock: [], rest_windows: [] },
      after: { trace, basal: null, occurrences: [], clock: [], rest_windows: [] },
    },
  };
  const roster = fake.client.fetchVerifyTrials;
  fake.client.fetchVerifyTrials = (opts = {}) => (opts.selected
    ? Promise.resolve({ selected: { reassessment: { comparison } } }) : roster(opts));
  await createLive({ client: fake.client, glossary: [], memory }).readTab('changes');

  const refreshed = createLive({ client: fakeClient(served).client, glossary: [],
    memory: createMemory({ storage, build: 'build-1', token: () => 'token-a' }) });
  assert.equal(refreshed.remembered('changes'), true);
  const kept = refreshed.answers.changes.wearer.trials.find((t) => t.id === 'trial:29').reassessment;
  assert.deepEqual(kept, {
    availability: { state: 'available' },
    outcomes: comparison.outcomes,
    denominators: { before: { contributing_meals: 4 }, after: { contributing_meals: 3 } },
    views: { before: { trace, basal: comparison.views.before.basal }, after: { trace, basal: null } },
  });
});

test('Day keeps its lows and its rises, remembered as their cards draw them, and a rise is answered as a rise (#529)', async () => {
  const { storage, memory } = browser();
  const fake = fakeClient();
  const cgm = [{ t: '2026-01-05 12:00:00', bg: 140 }, { t: '2026-01-05 13:00:00', bg: 290 }];
  const served = [
    { detector: 'low', anchor_t: '2026-01-04 03:15:00', key_t: '2026-01-04 03:15:00', key_bg: 55,
      question: 'Did you treat this low?', context: 'Glucose dropped to 55 mg/dL.', age_days: 1.4, cgm, answer: null },
    { detector: 'missed-meal', anchor_t: '2026-01-05 12:40:00', key_t: '2026-01-05 13:00:00', key_bg: 290,
      question: 'Did you eat here?', context: 'Glucose rose to 290 mg/dL with no bolus logged.', age_days: 0.5, cgm, answer: null },
  ];
  fake.client.fetchPrompts = () => Promise.resolve(served);
  const live = createLive({ client: fake.client, glossary: [], memory });
  await live.readTab('day');
  const marks = served.map(({ detector, anchor_t, key_t, key_bg, answer }) => ({ detector, anchor_t, key_t, key_bg, cgm, answer }));
  assert.deepEqual(live.answers.prompts, marks);

  const refreshed = createLive({ client: fakeClient().client, glossary: [],
    memory: createMemory({ storage, build: 'build-1', token: () => 'token-a' }) });
  assert.deepEqual(refreshed.answers.prompts, marks, 'the browser keeps no question or context sentence');

  await live.dayWrites.answer({ detector: 'missed-meal', anchorT: '2026-01-05 12:40:00' }, 'no');
  assert.deepEqual(fake.calls.find((c) => c.name === 'answer').args[0],
    { detector: 'missed-meal', anchor_t: '2026-01-05 12:40:00', answer: 'no' });
});

test('the Queue and Overview keep only what their charts draw, so the remembered answers stay small (ADR 523)', async () => {
  const fake = fakeClient();
  const night = { date: '2024-05-01', delivered_rate: 0.5, programmed_rate: 0.6, points: [1, 2, 3] };
  const slot = (n, asserts) => ({
    slot: n, label: '00:00', current: 0.6, recommended: 0.5, asserts_move: asserts, direction: asserts ? 'lower' : null,
    estimate: { value: 0.5, lo: 0.4, hi: 0.6, n: 9, method: 'bootstrap-median' }, days: 9, guidance: {},
    evidence: { night_roster: [night], points: [1, 2, 3] },
  });
  const run = { t: '2024-05-01T08:00:00', true_ic: 8 };
  fake.client.fetchAnalysis = () => Promise.resolve({
    basal: [slot(0, true), slot(1, false)],
    ic_blocks: [{ block_id: 0, start_min: 0, end_min: 1440, current_values: [10], recommended: 9, asserts_move: true,
      estimate: { value: 8, lo: 7, hi: 9, n: 8 }, harm: {}, evidence: { runs: [run], ledger: {}, counted_runs: [run] } }],
  });
  fake.client.fetchDiagnoseFindingCase = () => Promise.resolve({ projection: {}, occurrences: [], traces: {
    anchor: 'nadir', window_min: [0, 180],
    pattern: { anchors: ['2024-05-01 07:00:00'], episodes: [[{ minute: 0, bg: 60 }]], points: [] },
    typical: { anchors: ['2024-05-02 07:00:00'], points: [] },
    causes: [{ subject: 'habit:over_treated_low',
      pattern: { anchors: ['2024-05-01 07:00:00'], episodes: [[{ minute: 0, bg: 60 }]], points: [] } }],
  } });
  fake.client.fetchGuidance = () => Promise.resolve({ analysis_generation: 'g1', candidates: [
    { subject: 'pattern:highs_after_treating_lows', kind: 'pattern', admitted: true, preference: { set_aside: false } }] });
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  await live.readWindow('14');
  const queue = live.answers.queue.wearer;
  assert.deepEqual(queue.cases.highs_after_treating_lows.traces, {
    anchor: 'nadir', window_min: [0, 180], pattern: { episodes: [[{ minute: 0, bg: 60 }]], points: [] }, typical: { points: [] },
    // Each cause's own trace, without its anchor list (ADR 593).
    causes: [{ subject: 'habit:over_treated_low', pattern: { episodes: [[{ minute: 0, bg: 60 }]], points: [] } }],
  });
  // A block's suggestion is the guidance candidate's action, never the analysis's (ADR 702 rule 5).
  assert.deepEqual(queue.analyze.ic_blocks, [{ block_id: 0, start_min: 0, end_min: 1440, current_values: [10],
    estimate: { value: 8, lo: 7, hi: 9 }, evidence: { counted_runs: [run] } }]);
  assert.equal('recommended' in queue.analyze.basal[0], false);
  assert.deepEqual(queue.analyze.basal.map((b) => [b.slot, b.evidence.night_roster]),
    [[0, [{ date: '2024-05-01', delivered_rate: 0.5, programmed_rate: 0.6 }]]]);
  assert.deepEqual(live.answers.overview.wearer.analyze['14'].basal[1], {
    slot: 1, current: 0.6, asserts_move: false, direction: null, estimate: { value: 0.5, lo: 0.4, hi: 0.6 },
  });
});

test('a standalone habit\'s case file is read, queued or snoozed, and kept to its count and chart (ADR 528)', async () => {
  const fake = fakeClient();
  const habit = (lever, setAside) => ({ subject: `habit:${lever}`, kind: 'habit', lever, title: 'Habit', units: null,
    priority: 1, admitted: true, preference: { set_aside: setAside }, decision: null });
  fake.client.fetchGuidance = () => Promise.resolve({ analysis_generation: 'g1', candidates: [
    habit('missed_meal', false), habit('other_habit', true),
    { ...habit('unadmitted', false), admitted: false }] });
  fake.client.fetchDiagnoseFindings = () => Promise.resolve({ outcome_patterns: [], rows: [
    { id: 'finding:missed_meal', kind: 'habit', chips: ['highs'] },
    { id: 'finding:other_habit', kind: 'habit', chips: ['highs'] },
    { id: 'finding:unadmitted', kind: 'habit', chips: ['highs'] }] });
  const finding = [];
  fake.client.fetchDiagnoseFindingCase = ({ finding_id: id }) => {
    finding.push(id);
    return Promise.resolve({ projection: {}, occurrences: [], verdict_counts: {},
      summary: { claimed: 2, denominator: 6, noun: 'highs' },
      traces: { anchor: 'meal_start', window_min: [-60, 300],
        pattern: { anchors: ['2024-05-24 13:30:00'], episodes: [[{ minute: -60, bg: 110 }]], points: [] },
        typical: { anchors: ['2024-05-26 12:00:00'], points: [] } } });
  };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  assert.deepEqual(finding.sort(), ['finding:missed_meal', 'finding:other_habit'], 'each admitted habit, by its finding');
  const queue = live.answers.queue.wearer;
  assert.deepEqual(queue.cases.missed_meal, {
    summary: { claimed: 2, denominator: 6, noun: 'highs' },
    traces: { anchor: 'meal_start', window_min: [-60, 300], pattern: { episodes: [[{ minute: -60, bg: 110 }]], points: [] },
      typical: { points: [] } },
  });
  assert.deepEqual(queue.findings.rows.map((r) => r.id), ['finding:missed_meal', 'finding:other_habit']);
});

test('Focus on a standalone habit pins its lever under the habit\'s own subject, with no Pattern or outcome window', async () => {
  const fake = fakeClient();
  fake.client.fetchGuidance = () => Promise.resolve({ analysis_generation: 'g1', candidates: [
    { subject: 'habit:missed_meal', kind: 'habit', lever: 'missed_meal', title: 'Habit', units: null, priority: 1,
      admitted: true, preference: { set_aside: false }, decision: null },
    { subject: 'pattern:p0', pattern_key: 'p0', kind: 'pattern', title: 'Pattern', units: null, priority: 0,
      admitted: true, preference: { set_aside: false }, decision: null }] });
  const pinned = [];
  fake.client.pinFocus = (body) => { pinned.push(body); return Promise.resolve({}); };
  fake.client.resolveFocus = () => Promise.resolve({});
  fake.client.finishTrial = () => Promise.resolve({});
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  await live.queueWrites.pin('habit:missed_meal', undefined, 't');
  await live.queueWrites.pin('pattern:p0', undefined, 't');
  const [habit, pattern] = pinned.map(({ request_id: id, ...rest }) => (assert.match(id, /^[0-9a-f]{32}$/), rest));
  assert.deepEqual(habit, { lever: 'missed_meal', subject: 'habit:missed_meal', input_revision: 7, analysis_generation: 'g1',
    state_token: 't' });
  assert.deepEqual(pattern, { pattern_key: 'p0', outcome_window: { start_min: 0, end_min: 1440 }, subject: 'pattern:p0',
    input_revision: 7, analysis_generation: 'g1', state_token: 't' });
});

test('a cause\'s Focus sends its lever with the Pattern, under a request identity naming both (ADR 594)', async () => {
  const fake = fakeClient();
  const sent = [];
  let refuse = true;
  fake.client.pinFocus = (body) => {
    sent.push(body);
    if (refuse) { refuse = false; return Promise.reject(new Error('not saved')); }
    return Promise.resolve({});
  };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  // Late bolus is refused, then Carb undercount is pressed, then Late bolus retried.
  await assert.rejects(live.queueWrites.pin('pattern:p0', 'late_bolus', 't'));
  await live.queueWrites.pin('pattern:p0', 'carb_undercount', 't');
  await live.queueWrites.pin('pattern:p0', 'late_bolus', 't');
  const [late, carb, retried] = sent;
  const { request_id: id, ...body } = late;
  assert.deepEqual(body, { pattern_key: 'p0', lever: 'late_bolus', outcome_window: { start_min: 0, end_min: 1440 },
    subject: 'pattern:p0', input_revision: 7, analysis_generation: 'g1', state_token: 't' });
  assert.equal(carb.lever, 'carb_undercount');
  assert.notEqual(carb.request_id, late.request_id, 'two causes of one Pattern, two identities');
  assert.equal(retried.request_id, late.request_id, 'a Retry keeps its own cause\'s identity');
  // Without a lever, the Pattern's Focus is sent as before.
  await live.queueWrites.pin('pattern:p1', undefined, 't');
  assert.equal('lever' in sent.at(-1), false);
});

test('the Overview reads each window\'s Meal size once, the first window first, kept to what the card draws (#501, #565, #566)', async () => {
  const fake = fakeClient();
  const size = (from, to, count) => ({ carbs_from: from, carbs_to: to, count,
    climb: { median: 62, p25: 55, p75: 70 }, at_3h: { count: 1, median: 4, p25: 4, p75: 4 } });
  fake.client.fetchMealSize = (...args) => {
    fake.calls.push({ name: 'meal-size', args });
    return Promise.resolve({ window: { start: '2024-02-01 00:00:00', end: '2024-05-01 00:00:00', data_days: args[0] },
      horizon_hours: 3, sizes: [size(null, 25, 0), size(25, 40, 1), size(40, 60, 0), size(60, null, 0)] });
  };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('overview');
  assert.equal(fake.calls.find((c) => c.name === 'meal-size').args[0], 14, 'the first window first');
  for (const window of ['30', '90', '14', '30']) await live.readWindow(window);
  await live.readTab('overview');
  assert.deepEqual(fake.calls.filter((c) => c.name === 'meal-size').map((c) => c.args[0]), [14, 30, 90],
    'each window once');
  assert.deepEqual(live.answers.overview.wearer.meal_size['90'], {
    window: { data_days: 90 },
    horizon_hours: 3,
    sizes: [size(null, 25, 0), size(25, 40, 1), size(40, 60, 0), size(60, null, 0)],
  }, 'each size as served, the window kept to its days');
  await live.retryTab('overview');
  await new Promise((resolve) => { setImmediate(resolve); });
  const again = fake.calls.filter((c) => c.name === 'meal-size').slice(3).map((c) => c.args[0]);
  assert.equal(again[0], 30, 'the Overview\'s Retry reads the window on screen first (#653)');
  assert.deepEqual(again.sort((a, b) => a - b), [14, 30, 90], 'and every window again, once');
});

test('the Overview reads each window\'s insulin once, the first window first, trimmed to what the cards draw, and again on Retry and until current (#634)', async () => {
  const fake = fakeClient();
  const part = (units, share) => ({ units, share });
  const figures = (days) => ({
    window: { start: '2024-02-01 00:00:00', end: '2024-05-01 00:00:00', data_days: days },
    delivery_days: days,
    daily_dose: { units: 40 },
    basal: part(18, 0.45),
    bolus: part(22, 0.55),
    boluses: { count: 6, manual: { count: 4, share: 0.67 }, control_iq: { count: 2, share: 0.33 } },
    carbs: { grams: 150 },
    by_type: { food: part(14, 0.64), correction: part(3, 0.14), override: part(2, 0.09), control_iq: part(3, 0.14) },
    by_method: { standard: part(19, 0.86), extended: part(0, 0), quick: part(0, 0), control_iq: part(3, 0.14) },
  });
  let behind = true;
  fake.client.fetchInsulin = (...args) => {
    fake.calls.push({ name: 'insulin', args });
    return Promise.resolve({ ...figures(args[0]), by_day: [{ date: '2024-04-30' }],
      ...(args[0] === 14 && behind ? { input_data_age: { revision: 1, covers_to: '2026-01-01 00:00:00' } } : {}) });
  };
  const live = createLive({ client: fake.client, glossary: [], pause: () => Promise.resolve() });
  await live.readTab('overview');
  assert.equal(fake.calls.find((c) => c.name === 'insulin').args[0], 14, 'the first window first');
  for (const window of ['30', '90', '30', '14']) await live.readWindow(window);
  assert.deepEqual(fake.calls.filter((c) => c.name === 'insulin').map((c) => c.args[0]), [14, 30, 90],
    'each window once');
  assert.deepEqual(live.answers.overview.wearer.insulin['90'], figures(90), 'kept to the shape ADR 632 serves');
  // An answer from before the last write marks the Overview on its window, and is read again until current (#566).
  assert.equal(live.behind('overview'), true, 'the 14 d insulin is an earlier answer');
  behind = false;
  await live.catchUp('overview');
  assert.equal(live.behind('overview'), false, 'read again until current');
  assert.deepEqual(fake.calls.filter((c) => c.name === 'insulin').map((c) => c.args[0]), [14, 30, 90, 14],
    'only the window that was behind');
  await live.retryTab('overview');
  await new Promise((resolve) => { setImmediate(resolve); });
  const again = fake.calls.filter((c) => c.name === 'insulin').slice(4).map((c) => c.args[0]);
  assert.equal(again[0], 14, 'the Overview\'s Retry reads its first window first');
  assert.deepEqual(again.sort((a, b) => a - b), [14, 30, 90], 'and every window again, once');
});

test('the Overview reads each window\'s low events once, the first window first, trimmed to what the card draws, and again on Retry and until current (#692)', async () => {
  const fake = fakeClient();
  const figures = (days) => ({
    window: { start: '2024-02-01 00:00:00', end: '2024-05-01 00:00:00', data_days: days },
    lows: 4,
    previous: { start: '2024-01-01 00:00:00', end: '2024-02-01 00:00:00', lows: 3, reading_days: days, data_days: days },
    answers: { confirmed_rescue: 2, explicit_no: 1, not_sure: 1 },
    carb_logged_lows: 1,
    preempted_lows: 2,
    observed_days: days - 1,
  });
  let behind = true;
  fake.client.fetchLowEvents = (...args) => {
    fake.calls.push({ name: 'low-events', args });
    return Promise.resolve({ ...figures(args[0]), lows_by_day: [{ date: '2024-04-30' }],
      ...(args[0] === 14 && behind ? { input_data_age: { revision: 1, covers_to: '2026-01-01 00:00:00' } } : {}) });
  };
  const live = createLive({ client: fake.client, glossary: [], pause: () => Promise.resolve() });
  await live.readTab('overview');
  assert.equal(fake.calls.find((c) => c.name === 'low-events').args[0], 14, 'the first window first');
  for (const window of ['30', '90', '30', '14']) await live.readWindow(window);
  assert.deepEqual(fake.calls.filter((c) => c.name === 'low-events').map((c) => c.args[0]), [14, 30, 90],
    'each window once');
  assert.deepEqual(live.answers.overview.wearer.low_events['90'], figures(90),
    'kept to the fields gen_ui_fixtures._low_event keeps, a served extra dropped');
  // An answer from before the last write marks the Overview on its window, and is read again until current (#566).
  assert.equal(live.behind('overview'), true, 'the 14 d low events are an earlier answer');
  behind = false;
  await live.catchUp('overview');
  assert.equal(live.behind('overview'), false, 'read again until current');
  assert.deepEqual(fake.calls.filter((c) => c.name === 'low-events').map((c) => c.args[0]), [14, 30, 90, 14],
    'only the window that was behind');
  await live.retryTab('overview');
  await new Promise((resolve) => { setImmediate(resolve); });
  const again = fake.calls.filter((c) => c.name === 'low-events').slice(4).map((c) => c.args[0]);
  assert.equal(again[0], 14, 'the Overview\'s Retry reads its first window first');
  assert.deepEqual(again.sort((a, b) => a - b), [14, 30, 90], 'and every window again, once');
});

test('a low events read that fails for the window switched to marks the Overview stale, and Retry clears it (#692)', async () => {
  const fake = fakeClient();
  let failing = true;
  fake.client.fetchLowEvents = (...args) => {
    fake.calls.push({ name: 'low-events', args });
    return args[0] === 30 && failing ? Promise.reject(new Error('unreachable')) : Promise.resolve({ window: null });
  };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('overview');
  await assert.rejects(live.readWindow('30'));
  assert.equal(live.stale('overview'), true, 'the window on screen failed');
  failing = false;
  await live.retryTab('overview');
  assert.equal(live.stale('overview'), false, 'Retry read it');
});

// The Day writes and the Overview's reads they change (#692, design.md "Day writes change the Overview's
// answers"): a Prompt answer the reads that drop false lows by the answers or count them, a carb write the
// reads that count the Carb log. No write reads them again itself; the Overview reads them when next shown.
const ANSWERED = { detector: 'low', anchorT: '2026-01-05 03:00:00' };
const DAY_WRITES = {
  carbs: (live) => live.dayWrites.answer(ANSWERED, 'carbs'),
  no: (live) => live.dayWrites.answer(ANSWERED, 'no'),
  'false-low': (live) => live.dayWrites.answer(ANSWERED, 'false-low'),
  'Log carbs': (live) => live.dayWrites.logCarbs(30, '2026-01-05 12:00'),
  'a grams edit': (live) => live.dayWrites.grams(7, 20),
};
const ANSWER_READS = { 'low-events': 3, 'time-of-day': 3, 'meal-size': 3, outcomes: 3, analyze: 3, insulin: 0 };
const CARB_READS = { 'low-events': 3, insulin: 3, analyze: 3, 'time-of-day': 0, 'meal-size': 0, outcomes: 0 };
const OVERVIEW_READS = Object.keys(ANSWER_READS);
const counted = (fake, since = {}) => Object.fromEntries(OVERVIEW_READS.map((name) => [name, fake.count(name) - (since[name] ?? 0)]));

/** How many times each Overview read is made again once `write` is made on the Day tab and the Overview is
 *  next shown, with the Queue and the Overview read before it. */
async function overviewReadsAfter(write, { refused = false } = {}) {
  const fake = fakeClient();
  if (refused) {
    const no = () => Promise.reject(refusal(409));
    Object.assign(fake.client, { answerPrompt: no, createCarb: no, updateCarb: no });
  }
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  await live.readTab('overview');
  await landed();
  const before = counted(fake);
  await write(live).catch(() => undefined);
  assert.deepEqual(counted(fake, before), Object.fromEntries(OVERVIEW_READS.map((name) => [name, 0])),
    'the write reads none of them itself');
  await live.readTab('overview');
  await landed();
  return { fake, again: counted(fake, before) };
}

for (const kind of ['carbs', 'no', 'false-low']) {
  test(`after a Prompt answer (${kind}) the Overview reads again what the answers change, and not the insulin (#692)`, async () => {
    const { fake, again } = await overviewReadsAfter(DAY_WRITES[kind]);
    assert.deepEqual(again, ANSWER_READS);
    assert.deepEqual(fake.calls.filter((c) => c.name === 'analyze').slice(-3).map((c) => c.args[0]).sort(),
      [14, 90, undefined], 'the analysis, and the 14 and 90 d basal estimates');
    for (const name of ['low-events', 'time-of-day', 'meal-size', 'outcomes']) {
      assert.deepEqual(fake.calls.filter((c) => c.name === name).slice(-3).map((c) => c.args[0]).sort(),
        [14, 30, 90], `${name}: every window once`);
    }
  });
}

for (const kind of ['Log carbs', 'a grams edit']) {
  test(`after ${kind} the Overview reads again what the Carb log changes, and not the profiles, Meal size or outcomes (#692)`, async () => {
    const { fake, again } = await overviewReadsAfter(DAY_WRITES[kind]);
    assert.deepEqual(again, CARB_READS);
    for (const name of ['low-events', 'insulin']) {
      assert.deepEqual(fake.calls.filter((c) => c.name === name).slice(-3).map((c) => c.args[0]).sort(),
        [14, 30, 90], `${name}: every window once`);
    }
  });
}

test('a refused Day write forgets the same Overview reads as a saved one (#692)', async () => {
  for (const [kind, expected] of [['no', ANSWER_READS], ['Log carbs', CARB_READS], ['a grams edit', CARB_READS]]) {
    const { again } = await overviewReadsAfter(DAY_WRITES[kind], { refused: true });
    assert.deepEqual(again, expected, kind);
  }
});

// A Day write changes what the Queue and Changes read (#702, piece 3): the findings, the guidance and its pooled
// analysis, and the Focus list's pinnable Patterns read the analysis, and the Trial roster's comparisons the meals
// and the Carb log. So it forgets them, saved or refused, as it forgets the Overview's, and each tab reads them
// when next shown, drawing what it had until then. The write reads none of them itself.
const queueReads = (fake) => ({ guidance: fake.count('guidance'), findings: fake.count('findings'),
  focus: fake.count('focus'), pooled: fake.count('analyze', (c) => c.args[1]?.pool === true),
  roster: fake.count('trials', (c) => !detail(c)) });
for (const refused of [false, true]) {
  for (const [kind, write] of Object.entries(DAY_WRITES)) {
    test(`after ${kind}${refused ? ', refused,' : ''} the Queue and Changes read again when next shown, each drawn as it was until its read lands (#702)`, async () => {
      const fake = fakeClient();
      if (refused) {
        const no = () => Promise.reject(refusal(409));
        Object.assign(fake.client, { answerPrompt: no, createCarb: no, updateCarb: no });
      }
      const live = createLive({ client: fake.client, glossary: [] });
      await live.readTab('queue');
      await live.readTab('changes');
      const drawn = { queue: live.answers.queue.wearer, changes: live.answers.changes.wearer };
      const before = queueReads(fake);
      await write(live).catch(() => undefined);
      assert.deepEqual(queueReads(fake), before, 'the write reads none of them itself');
      assert.equal(live.answers.queue.wearer, drawn.queue, 'the Queue draws as it was');
      assert.equal(live.answers.changes.wearer, drawn.changes, 'Changes draws as it was');
      // The roster read waits, so Changes is shown with its new read in flight.
      const roster = fake.client.fetchVerifyTrials;
      let release;
      fake.client.fetchVerifyTrials = (opts) => (opts?.selected ? roster(opts)
        : new Promise((resolve) => { release = () => resolve(roster(opts)); }));
      const showing = live.readTab('changes');
      await landed();
      assert.equal(typeof release, 'function', 'the roster is being read again');
      assert.equal(live.answers.changes.wearer, drawn.changes, 'Changes keeps drawing it until its read lands');
      release();
      await showing;
      fake.client.fetchVerifyTrials = roster;
      assert.notEqual(live.answers.changes.wearer, drawn.changes, 'then draws its new answer');
      await live.readTab('queue');
      assert.notEqual(live.answers.queue.wearer, drawn.queue, 'the Queue is composed again');
      const again = { guidance: 1, findings: 1, focus: 1, pooled: 1, roster: 1 };
      const counted = (now) => Object.fromEntries(Object.entries(now).map(([name, n]) => [name, n - before[name]]));
      assert.deepEqual(counted(queueReads(fake)), again, 'each read once more, the roster shared by both tabs');
      await live.readTab('queue');
      await live.readTab('changes');
      assert.deepEqual(counted(queueReads(fake)), again, 'and not again');
    });
  }
}

// The Queue a Day write moved the engine under (#702, ADR 702). A Done pressed before the Queue reads again names
// the card it was pressed on by its state token, beside a fresh read's generation, so the engine refuses it when
// the write moved that card's suggestion, and never records one other than the one drawn. Shown again, the Queue
// reads afresh and draws its card and analysis from one revision, the earlier one until the whole read lands.
test('a Done after a Day write names the drawn card\'s token, and the Queue reads again when next shown (#692, #702)', async () => {
  for (const [kind, write] of Object.entries(DAY_WRITES)) {
    const engine = movingEngine();
    const moved = (run) => (...args) => { engine.move(); return run(...args); };
    Object.assign(engine.client, { answerPrompt: moved(engine.client.answerPrompt),
      createCarb: moved(engine.client.createCarb), updateCarb: moved(engine.client.updateCarb) });
    const sent = [];
    const plans = [];
    engine.client.recordDone = (body) => {
      sent.push(body);
      if (body.state_token !== engine.token()) return Promise.reject(refusal(412));
      plans.push(body);
      return Promise.resolve({});
    };
    const live = createLive({ client: engine.client, glossary: [] });
    await live.readTab('queue');
    await write(live);
    assert.deepEqual(drawnFrom(live), { card: 'tA', analysis: 'tA', nights: 9 }, `${kind}: drawn as it was`);
    await assert.rejects(live.queueWrites.done('setting:basal_rate', 'tA'), (error) => error.status === 412);
    assert.equal(sent[0].state_token, 'tA', `${kind}: the drawn card's token, verbatim`);
    assert.equal(sent[0].analysis_generation, 'gB', `${kind}: beside a fresh read's generation`);
    assert.deepEqual(plans, [], `${kind}: refused, so nothing is recorded`);
    assert.deepEqual(drawnFrom(live), { card: 'tB', analysis: 'tB', nights: 10 }, `${kind}: the current card`);

    const shown = movingEngine();
    Object.assign(shown.client, { answerPrompt: (...args) => { shown.move(); return Promise.resolve({ carb_entry_id: null }); },
      createCarb: () => { shown.move(); return Promise.resolve({}); },
      updateCarb: () => { shown.move(); return Promise.resolve({}); } });
    const findings = shown.client.fetchDiagnoseFindings;
    let release;
    const other = createLive({ client: shown.client, glossary: [] });
    await other.readTab('queue');
    await write(other);
    shown.client.fetchDiagnoseFindings = (...args) => new Promise((resolve) => { release = () => resolve(findings(...args)); });
    const reading = other.readTab('queue');
    await landed();
    assert.equal(shown.fake.count('guidance'), 2, `${kind}: shown again, the Queue reads its guidance again`);
    assert.deepEqual(drawnFrom(other), { card: 'tA', analysis: 'tA', nights: 9 },
      `${kind}: one revision while its findings read is in flight`);
    release();
    await reading;
    assert.deepEqual(drawnFrom(other), { card: 'tB', analysis: 'tB', nights: 10 }, `${kind}: then the current one`);
  }
});

// Stale beats falsely current (#652): a read that fails after a Day write keeps the tab's last coherent answer,
// marked, and its Retry reads it; a refused Queue write held meanwhile keeps its bar.
for (const [tab, failing] of [['queue', 'fetchDiagnoseFindings'], ['changes', 'fetchVerifyTrials']]) {
  test(`a ${tab === 'queue' ? 'Queue' : 'Changes'} read that fails after a Day write keeps it drawn as it was, marked, and its Retry reads it (#702)`, async () => {
    const fake = fakeClient();
    fake.client.setGuidancePreference = () => Promise.reject(refusal(409));
    const live = createLive({ client: fake.client, glossary: [] });
    await live.readTab('queue');
    await live.queueWrites.snooze('pattern:p0', 't0').catch(() => undefined);
    await live.readTab('changes');
    const held = live.queueWrites.held().refused;
    assert.equal(held.length, 1, 'a refused Snooze is held: "Not saved" with Retry');
    const drawn = live.answers[tab].wearer;
    await live.dayWrites.answer(ANSWERED, 'no');
    const read = fake.client[failing];
    fake.client[failing] = () => Promise.reject(new Error('offline'));
    await assert.rejects(live.readTab(tab));
    assert.equal(live.answers[tab].wearer, drawn, 'the last coherent answer stays drawn');
    assert.equal(live.stale(tab), true, 'marked stale');
    assert.deepEqual(live.queueWrites.held().refused, held, 'the held write keeps its bar');
    fake.client[failing] = read;
    await live.retryTab(tab);
    assert.equal(live.stale(tab), false, 'Retry read it');
    assert.notEqual(live.answers[tab].wearer, drawn);
    assert.deepEqual(live.queueWrites.held().refused, held, 'and the held write still keeps its bar');
  });
}

// The Day tab's navigator and the months it stepped to count Lows without the false lows the Prompt answers
// mark (#697), so a Prompt answer reads them again with the Prompts, Day being on screen; the navigator reads
// no Carb log, so a carb write leaves them (#692).
test('a Prompt answer reads the navigator and every month read again, and a carb write does not (#692)', async () => {
  for (const [kind, again] of [['false-low', 1], ['no', 1], ['Log carbs', 0], ['a grams edit', 0]]) {
    const fake = fakeClient();
    const live = createLive({ client: fake.client, glossary: [] });
    await live.readTab('day');
    await live.readMonth('2025-12');
    const reads = (month) => fake.count('navigator', (c) => c.args[0] === month);
    const [own, other] = [reads(undefined), reads('2025-12')];
    const held = live.answers.day.months['2025-12'];
    await DAY_WRITES[kind](live).catch(() => undefined);
    assert.equal(live.answers.day.months['2025-12'] !== undefined, true, `${kind}: the month stays drawn`);
    assert.equal(reads(undefined), own + again, `${kind}: the navigator`);
    assert.equal(reads('2025-12'), other + again, `${kind}: the month read before`);
    await live.readTab('day');
    await live.readMonth('2025-12');
    assert.equal(reads(undefined), own + again, `${kind}: read once, not again when next shown`);
    if (!again) assert.equal(live.answers.day.months['2025-12'], held, `${kind}: the month as it was`);
  }
});

// Only the newest read of an answer draws what it serves (#677, #702). A read begun before a Day write, or before
// a Retry, can land after the read made since; it lands behind it and changes nothing, so the screen never draws
// the earlier answer as current.
/** `fetch`'s first call is answered as it is made, and held until the returned `release()`; every later call
 *  answers at once. */
function slowFirst(client, fetch) {
  const read = client[fetch];
  let release;
  let first = true;
  client[fetch] = (...args) => {
    if (!first) return read(...args);
    first = false;
    const answer = read(...args);
    return new Promise((resolve) => { release = () => resolve(answer); });
  };
  return () => release();
}

test('a Queue read begun before a Day write that lands after the Queue read again changes nothing (#702)', async () => {
  const engine = movingEngine();
  engine.client.answerPrompt = () => { engine.move(); return Promise.resolve({ carb_entry_id: null }); };
  const release = slowFirst(engine.client, 'fetchDiagnoseFindings');
  const live = createLive({ client: engine.client, glossary: [] });
  const old = live.readTab('queue').catch(() => undefined);
  await landed();
  await live.dayWrites.answer(ANSWERED, 'false-low');
  await live.readTab('queue');
  assert.deepEqual(drawnFrom(live), { card: 'tB', analysis: 'tB', nights: 10 }, 'shown again: the current card');
  release();
  await old;
  await landed();
  assert.deepEqual(drawnFrom(live), { card: 'tB', analysis: 'tB', nights: 10 }, 'the earlier read lands behind it');
  assert.equal(live.stale('queue'), false);
});

test('a Queue Retry read that lands after a Queue write\'s own read changes nothing (#702)', async () => {
  const engine = movingEngine();
  engine.client.recordDone = () => { engine.move(); return Promise.resolve({}); };
  const live = createLive({ client: engine.client, glossary: [] });
  await live.readTab('queue');
  const release = slowFirst(engine.client, 'fetchDiagnoseFindings');
  const old = live.retryTab('queue').catch(() => undefined);
  await landed();
  await live.queueWrites.done('setting:basal_rate', 'tA');
  assert.deepEqual(drawnFrom(live), { card: 'tB', analysis: 'tB', nights: 10 }, 'the Done reads the Queue again');
  release();
  await old;
  await landed();
  assert.deepEqual(drawnFrom(live), { card: 'tB', analysis: 'tB', nights: 10 }, 'the Retry read lands behind it');
});

test('a Changes read begun before a Day write that lands after Changes is read again changes nothing (#702)', async () => {
  const fake = fakeClient();
  let revision = 7;
  const roster = fake.client.fetchVerifyTrials;
  fake.client.fetchVerifyTrials = async (opts) => {
    const at = revision;
    const served = await roster(opts);
    return opts?.selected ? served : { ...served, input_revision: at };
  };
  fake.client.answerPrompt = () => { revision = 8; return Promise.resolve({ carb_entry_id: null }); };
  const release = slowFirst(fake.client, 'fetchVerifyTrials');
  const live = createLive({ client: fake.client, glossary: [] });
  const old = live.readTab('changes').catch(() => undefined);
  await landed();
  await live.dayWrites.answer(ANSWERED, 'no');
  await live.readTab('changes');
  assert.equal(live.answers.changes.wearer.input_revision, 8, 'shown again: the current roster');
  release();
  await old;
  await landed();
  assert.equal(live.answers.changes.wearer.input_revision, 8, 'the earlier read lands behind it');
});

// The Overview's and Day's reads a Day write re-begins (#692, #697): each, read before the write and landing after
// the read made since, lands behind it. `rev` is the revision the fake answers at, and `drawn` what the screen holds.
const RACES = {
  'low events': { fetch: 'fetchLowEvents', tab: 'overview', answer: (rev) => ({ window: null, lows: rev }),
    drawn: (live) => live.answers.overview.wearer.low_events['14'].lows },
  'glucose profile': { fetch: 'fetchExploreTimeOfDay', tab: 'overview', answer: (rev) => ({ rev }),
    drawn: (live) => live.answers.overview.wearer.time_of_day['14'].rev },
  'Meal size': { fetch: 'fetchMealSize', tab: 'overview', answer: (rev) => ({ window: null, sizes: rev }),
    drawn: (live) => live.answers.overview.wearer.meal_size['14'].sizes },
  insulin: { fetch: 'fetchInsulin', tab: 'overview', write: 'Log carbs',
    answer: (rev) => ({ window: null, delivery_days: rev }),
    drawn: (live) => live.answers.overview.wearer.insulin['14'].delivery_days },
  outcomes: { fetch: 'fetchOutcomes', tab: 'overview', answer: (rev) => ({ rev }),
    drawn: (live) => live.answers.outcomes['14'].rev },
  'basal estimate': { fetch: 'fetchAnalysis', tab: 'overview',
    answer: (rev) => ({ basal: [{ slot: rev, current: 1, asserts_move: false, direction: null, estimate: null }], ic_blocks: [] }),
    drawn: (live) => live.answers.overview.wearer.analyze['14'].basal[0].slot },
  navigator: { fetch: 'fetchDayNavigator', tab: 'day', answer: (rev, month) => ({ month: month ?? '2026-01', days: [], rev }),
    drawn: (live) => live.answers.overview.wearer.day_navigator.rev },
};
for (const [name, race] of Object.entries(RACES)) {
  test(`a read of the ${name} begun before a Day write that lands after the read made since changes nothing (#702)`, async () => {
    const fake = fakeClient();
    let rev = 1;
    const answered = (run) => (...args) => { rev = 2; return run(...args); };
    fake.client[race.fetch] = (...args) => Promise.resolve(race.answer(rev, ...args));
    Object.assign(fake.client, { answerPrompt: answered(fake.client.answerPrompt),
      createCarb: answered(fake.client.createCarb) });
    const release = slowFirst(fake.client, race.fetch);
    const live = createLive({ client: fake.client, glossary: [] });
    const old = live.readTab(race.tab).catch(() => undefined);
    await landed();
    await DAY_WRITES[race.write ?? 'false-low'](live);
    await live.readTab(race.tab);
    await landed();
    assert.equal(race.drawn(live), 2, 'read since: the current answer');
    release();
    await old;
    await landed();
    assert.equal(race.drawn(live), 2, 'the earlier read lands behind it');
  });
}

test('a month read begun before a Prompt answer that lands after the read made since changes nothing (#702)', async () => {
  const fake = fakeClient();
  let rev = 1;
  fake.client.fetchDayNavigator = (month) => Promise.resolve({ month: month ?? '2026-01', days: [], rev });
  fake.client.answerPrompt = () => { rev = 2; return Promise.resolve({ carb_entry_id: null }); };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('day');
  const release = slowFirst(fake.client, 'fetchDayNavigator');
  const old = live.readMonth('2025-12').catch(() => undefined);
  await landed();
  await live.dayWrites.answer(ANSWERED, 'false-low');
  assert.equal(live.answers.day.months['2025-12'].rev, 2, 'the answer reads the month again');
  release();
  await old;
  await landed();
  assert.equal(live.answers.day.months['2025-12'].rev, 2, 'the earlier read lands behind it');
});

// A Carb log entry near a pending Prompt covers it, and the engine stops asking it (#128), so a Carb log write reads
// the Prompts again as it resolves, as a Prompt answer does: the badge and Day's lists move then (#702 review).
for (const kind of ['Log carbs', 'a grams edit']) {
  test(`${kind} reads the Prompts again, saved or refused (#702)`, async () => {
    for (const refused of [false, true]) {
      const fake = fakeClient();
      if (refused) {
        Object.assign(fake.client, { createCarb: () => Promise.reject(refusal(409)),
          updateCarb: () => Promise.reject(refusal(409)) });
      }
      const live = createLive({ client: fake.client, glossary: [] });
      await live.readTab('day');
      const before = fake.count('prompts');
      await DAY_WRITES[kind](live).catch(() => undefined);
      assert.equal(fake.count('prompts'), before + 1, `${refused ? 'refused' : 'saved'}: read once as the write resolves`);
      await live.readTab('day');
      assert.equal(fake.count('prompts'), before + 1, 'and not again when shown');
    }
  });
}

// A superseded read is no answer (#702 review 2): it hands its callers the newest read of its key, so a tab whose
// first read was superseded resolves only once the read made since has drawn, never with nothing drawn, and only
// the newest read's answer is remembered. An older read's failure after a newer success leaves the tab current.
/** Each call of `fetch` is answered as it is made and held until its own release, `releases[i]()`, or its own
 *  failure, `fails[i]()`. */
function holdEach(client, fetch) {
  const read = client[fetch];
  const releases = [];
  const fails = [];
  client[fetch] = (...args) => {
    const answer = read(...args);
    return new Promise((resolve, reject) => {
      releases.push(() => resolve(answer));
      fails.push(() => reject(new Error('offline')));
    });
  };
  return { releases, fails };
}
/** A memory that keeps every save, as the app saves it. */
function savesMemory() {
  const saves = [];
  return { saves, memory: { load: () => null, save: (state) => saves.push(JSON.parse(JSON.stringify(state))) } };
}

test('a first Queue read a Day write superseded resolves only once the Queue read since has drawn, and is never remembered (#702)', async () => {
  const fake = fakeClient();
  const held = holdEach(fake.client, 'fetchDiagnoseFindings');
  const { saves, memory } = savesMemory();
  const live = createLive({ client: fake.client, glossary: [], memory });
  let settled = false;
  const first = live.readTab('queue').then(() => { settled = true; });
  await landed();
  await DAY_WRITES['false-low'](live);
  const second = live.readTab('queue');
  await landed();
  held.releases[0]();
  await landed();
  assert.equal(settled, false, 'the superseded read does not resolve the tab');
  assert.equal(live.answers.queue.wearer.guidance.candidates.length, 0, 'and draws nothing');
  held.releases[1]();
  await Promise.all([first, second]);
  assert.equal(live.answers.queue.wearer.guidance.candidates.length, 20, 'it resolves once the read since has drawn');
  assert.equal(live.stale('queue'), false);
  assert.ok(saves.filter((s) => s.tabs.includes('queue')).every((s) => s.answers.queue.wearer.guidance.candidates.length === 20),
    'no save holds the Queue as landed without its answer');
});

test('a first Overview read a Day write superseded resolves only once the read since has drawn (#702)', async () => {
  const fake = fakeClient();
  const read = fake.client.fetchLowEvents;
  let rev = 1;
  fake.client.fetchLowEvents = (...args) => read(...args).then((answer) => ({ ...answer, lows: rev }));
  fake.client.answerPrompt = () => { rev = 2; return Promise.resolve({ carb_entry_id: null }); };
  const held = holdEach(fake.client, 'fetchLowEvents');
  const live = createLive({ client: fake.client, glossary: [] });
  let settled = false;
  const first = live.readTab('overview').then(() => { settled = true; });
  await landed();
  await DAY_WRITES['false-low'](live);
  const second = live.readTab('overview');
  await landed();
  held.releases[0]();
  await landed();
  assert.equal(settled, false, 'the superseded read does not resolve the Overview');
  assert.equal(live.answers.overview.wearer.low_events['14'], undefined, 'and draws nothing');
  held.releases.slice(1).forEach((release) => release());
  await Promise.all([first, second]);
  assert.equal(live.answers.overview.wearer.low_events['14'].lows, 2, 'it resolves once the read since has drawn');
  assert.equal(live.stale('overview'), false);
});

test('a month read a Prompt answer superseded resolves only once the month read since has drawn (#702)', async () => {
  const fake = fakeClient();
  let rev = 1;
  fake.client.fetchDayNavigator = (month) => Promise.resolve({ month: month ?? '2026-01', days: [], rev });
  fake.client.answerPrompt = () => { rev = 2; return Promise.resolve({ carb_entry_id: null }); };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('day');
  const held = holdEach(fake.client, 'fetchDayNavigator');
  let settled = false;
  const first = live.readMonth('2025-12').then(() => { settled = true; });
  await landed();
  const answering = live.dayWrites.answer(ANSWERED, 'false-low');
  await landed();
  held.releases[0]();
  await landed();
  assert.equal(settled, false, 'the superseded month read does not resolve');
  assert.equal(live.answers.day.months['2025-12'], undefined, 'and draws nothing');
  // The month read since reads its navigator first, then its month.
  for (let i = 0; i < 3; i += 1) {
    held.releases.slice(1).forEach((release) => release());
    await landed();
  }
  await Promise.all([first, answering]);
  assert.equal(live.answers.day.months['2025-12'].rev, 2, 'it resolves once the month read since has drawn');
});

test('an older Overview read that fails after the read since has drawn leaves the Overview current (#702)', async () => {
  const fake = fakeClient();
  const held = holdEach(fake.client, 'fetchLowEvents');
  const live = createLive({ client: fake.client, glossary: [] });
  const first = live.readTab('overview');
  await landed();
  await DAY_WRITES['false-low'](live);
  const second = live.readTab('overview');
  await landed();
  held.releases.slice(1).forEach((release) => release());
  await second;
  assert.equal(live.stale('overview'), false, 'the read since drew');
  held.fails[0]();
  await first;
  await landed();
  assert.equal(live.stale('overview'), false, 'the older read\'s failure is no failure of the Overview');
  assert.ok(live.answers.overview.wearer.low_events['14']);
});

// The behind mark is the newest read's (#566, #702): a newer read served the labelled predecessor marks its tab, and
// an older read landing after it with a current answer leaves the mark.
test('an older current Low events read landing after a newer labelled one leaves the Overview stale (#702)', async () => {
  const fake = fakeClient();
  let rev = 1;
  fake.client.fetchLowEvents = () => Promise.resolve(rev === 1 ? { window: null, lows: 1 }
    : { window: null, lows: 2, input_data_age: BEFORE_SYNC });
  fake.client.answerPrompt = () => { rev = 2; return Promise.resolve({ carb_entry_id: null }); };
  const release = slowFirst(fake.client, 'fetchLowEvents');
  const live = createLive({ client: fake.client, glossary: [] });
  const old = live.readTab('overview').catch(() => undefined);
  await landed();
  await DAY_WRITES['false-low'](live);
  await live.readTab('overview');
  await landed();
  assert.equal(live.stale('overview'), true, 'the newest read is behind');
  release();
  await old;
  await landed();
  assert.equal(live.answers.overview.wearer.low_events['14'].lows, 2);
  assert.equal(live.stale('overview'), true, 'still marked behind');
});

test('an older current guidance read landing after a newer labelled one leaves the Queue stale (#702)', async () => {
  const engine = movingEngine();
  const guidance = engine.client.fetchGuidance;
  engine.client.fetchGuidance = (...args) => guidance(...args).then((answer) => (answer.analysis_generation === 'gB'
    ? { ...answer, input_data_age: BEFORE_SYNC } : answer));
  engine.client.answerPrompt = () => { engine.move(); return Promise.resolve({ carb_entry_id: null }); };
  const release = slowFirst(engine.client, 'fetchGuidance');
  const live = createLive({ client: engine.client, glossary: [] });
  const old = live.readTab('queue').catch(() => undefined);
  await landed();
  await live.dayWrites.answer(ANSWERED, 'false-low');
  await live.readTab('queue');
  await landed();
  assert.equal(live.stale('queue'), true, 'the newest read is behind');
  release();
  await old;
  await landed();
  assert.equal(live.stale('queue'), true, 'still marked behind');
  assert.equal(drawnFrom(live).card, 'tB');
});

test('a Queue whose last ranked Pattern is snoozed is no longer marked by an earlier case file (#702)', async () => {
  const fake = fakeClient();
  const candidates = history().candidates.map((c, i) => ({ ...c, preference: { set_aside: i !== 0 } }));
  fake.client.fetchGuidance = () => Promise.resolve({ analysis_generation: 'g1', candidates });
  const caseFile = fake.client.fetchDiagnoseFindingCase;
  fake.client.fetchDiagnoseFindingCase = (...args) => caseFile(...args)
    .then((answer) => ({ ...answer, input_data_age: BEFORE_SYNC }));
  fake.client.setGuidancePreference = () => { candidates[0].preference = { set_aside: true }; return Promise.resolve({}); };
  const live = createLive({ client: fake.client, glossary: [], pause: () => new Promise(() => {}) });
  await live.readTab('queue');
  assert.equal(live.stale('queue'), true, 'its one ranked Pattern\'s case file is an earlier answer');
  await live.queueWrites.snooze('pattern:p0', 't');
  assert.equal(live.stale('queue'), false, 'with no case file read, nothing marks it');
});

test('a Restore\'s case file landing after the Queue read since leaves that read\'s case file (#702)', async () => {
  const fake = fakeClient();
  const candidates = history().candidates;
  fake.client.fetchGuidance = () => Promise.resolve({ analysis_generation: 'g1', candidates });
  // Each case file is marked by the order it was read in.
  let read = 0;
  const caseFile = fake.client.fetchDiagnoseFindingCase;
  fake.client.fetchDiagnoseFindingCase = (...args) => {
    read += 1;
    const n = read;
    return caseFile(...args).then((answer) => ({ ...answer, traces: { ...answer.traces, window_min: [n, 240] } }));
  };
  fake.client.restoreGuidancePreference = () => { candidates[5].preference = { set_aside: false }; return Promise.resolve({}); };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const held = holdEach(fake.client, 'fetchDiagnoseFindingCase');
  const restores = read + 1;
  const restoring = live.queueWrites.restore('pattern:p5');
  for (let i = 0; i < 5; i += 1) {
    await landed();
    held.releases.slice(1).forEach((release) => release());
  }
  await restoring;
  const since = live.answers.queue.wearer.cases.p5.traces.window_min;
  assert.notEqual(since[0], restores, 'the Queue read since the Restore holds its own case file');
  held.releases[0]();
  await landed();
  await landed();
  assert.deepEqual(live.answers.queue.wearer.cases.p5.traces.window_min, since, 'the earlier case file is dropped');
});

test('a Queue read in flight when Changes reads the roster again draws the roster read since (#702)', async () => {
  const fake = fakeClient();
  let revision = 7;
  const roster = fake.client.fetchVerifyTrials;
  fake.client.fetchVerifyTrials = async (opts) => {
    const at = revision;
    const served = await roster(opts);
    return opts?.selected ? served : { ...served, input_revision: at };
  };
  const release = slowFirst(fake.client, 'fetchVerifyTrials');
  const live = createLive({ client: fake.client, glossary: [] });
  const reading = live.readTab('queue');
  await landed();
  revision = 8;
  await live.retryTab('changes');
  release();
  await reading;
  assert.equal(live.answers.queue.wearer.trials.input_revision, 8, 'the newest roster');
  assert.equal(live.answers.changes.wearer.input_revision, 8);
});

test('a status read a Retry superseded changes nothing when it lands (#702)', async () => {
  const fake = fakeClient();
  let signedIn = true;
  fake.client.fetchStatus = () => Promise.resolve({ ...NO_STATUS_SERVED, signed_in: signedIn });
  const release = slowFirst(fake.client, 'fetchStatus');
  const live = createLive({ client: fake.client, glossary: [] });
  const first = live.readTab('queue');
  await landed();
  signedIn = false;
  await live.retryTab('queue');
  assert.equal(live.answers.status.ok.signed_in, false, 'the Retry\'s status');
  release();
  await first;
  await landed();
  assert.equal(live.answers.status.ok.signed_in, false, 'the earlier status lands behind it');
});
const NO_STATUS_SERVED = { last_attempt_at: null, last_success_at: null, last_error: null };

test('a Queue read whose roster landed before Changes read it again draws the roster read since (#702)', async () => {
  const fake = fakeClient();
  let revision = 7;
  const roster = fake.client.fetchVerifyTrials;
  fake.client.fetchVerifyTrials = async (opts) => {
    const at = revision;
    const served = await roster(opts);
    return opts?.selected ? served : { ...served, input_revision: at };
  };
  const held = holdEach(fake.client, 'fetchDiagnoseFindingCasePreparation');
  const live = createLive({ client: fake.client, glossary: [] });
  const reading = live.readTab('queue');
  await landed();
  assert.equal(held.releases.length, 1, 'the Queue\'s parts landed, its case files are being read');
  revision = 8;
  await live.retryTab('changes');
  for (let i = 0; i < 3; i += 1) {
    held.releases.forEach((release) => release());
    await landed();
  }
  await reading;
  assert.equal(live.answers.queue.wearer.trials.input_revision, 8, 'the newest roster');
});

test('a Changes read whose roster landed before the Queue read it again draws the roster read since (#702)', async () => {
  const fake = fakeClient();
  let revision = 7;
  const roster = fake.client.fetchVerifyTrials;
  const details = [];
  fake.client.fetchVerifyTrials = async (opts) => {
    const at = revision;
    const served = await roster(opts);
    if (!opts?.selected) return { ...served, input_revision: at };
    return new Promise((resolve) => details.push(() => resolve(served)));
  };
  const live = createLive({ client: fake.client, glossary: [] });
  const reading = live.readTab('changes');
  await landed();
  assert.equal(details.length, 1, 'Changes\' roster landed, its active change is being read');
  revision = 8;
  const retrying = live.retryTab('queue');
  for (let i = 0; i < 3; i += 1) {
    details.forEach((release) => release());
    await landed();
  }
  await Promise.all([reading, retrying]);
  assert.equal(live.answers.changes.wearer.input_revision, 8, 'the newest roster');
});

// Review round 3 (#702).
/** A roster read that serves `at().input_revision`, and the labelled predecessor while `at().labelled`. */
function rosterAt(client, at) {
  const roster = client.fetchVerifyTrials;
  client.fetchVerifyTrials = async (opts) => {
    const { revision, labelled } = at();
    const served = await roster(opts);
    if (opts?.selected) return served;
    return { ...served, input_revision: revision, ...(labelled ? { input_data_age: BEFORE_SYNC } : {}) };
  };
}

test('a Restore answered before its case file draws the restored card with that case file (#702)', async () => {
  const fake = fakeClient();
  const candidates = history().candidates;
  fake.client.fetchGuidance = () => Promise.resolve({ analysis_generation: 'g1', candidates });
  fake.client.restoreGuidancePreference = () => { candidates[5].preference = { set_aside: false }; return Promise.resolve({}); };
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  // The engine answers one request at a time: the Restore before the case file read beside it.
  const held = holdEach(fake.client, 'fetchDiagnoseFindingCase');
  const restoring = live.queueWrites.restore('pattern:p5');
  const reading = live.queueWrites.held().reading.get('pattern:p5');
  for (let i = 0; i < 5; i += 1) await landed();
  assert.ok(held.releases.length > 1, 'the Queue\'s read after the Restore is reading its case files');
  held.releases[0]();
  await reading;
  assert.ok(live.answers.queue.wearer.cases.p5, 'the restored card has its case file while the Queue reads again');
  for (let i = 0; i < 5; i += 1) { held.releases.forEach((release) => release()); await landed(); }
  await restoring;
});

test('a Queue read whose roster landed while its findings were read draws the roster Changes read since (#702)', async () => {
  const fake = fakeClient();
  let revision = 7;
  rosterAt(fake.client, () => ({ revision }));
  const held = holdEach(fake.client, 'fetchDiagnoseFindings');
  const live = createLive({ client: fake.client, glossary: [] });
  const reading = live.readTab('queue');
  await landed();
  revision = 8;
  await live.retryTab('changes');
  assert.equal(live.answers.changes.wearer.input_revision, 8);
  for (let i = 0; i < 3; i += 1) { held.releases.forEach((release) => release()); await landed(); }
  await reading;
  assert.equal(live.answers.queue.wearer.trials.input_revision, 8, 'the newest roster');
});

test('a Queue drawn from an earlier roster stays stale after Changes reads the roster again current (#702)', async () => {
  const fake = fakeClient();
  let labelled = true;
  rosterAt(fake.client, () => ({ revision: labelled ? 7 : 8, labelled }));
  const live = createLive({ client: fake.client, glossary: [], pause: () => new Promise(() => {}) });
  await live.readTab('queue');
  assert.equal(live.stale('queue'), true);
  labelled = false;
  await live.retryTab('changes');
  assert.equal(live.answers.queue.wearer.trials.input_revision, 7, 'the Queue still draws the earlier roster');
  assert.equal(live.stale('queue'), true, 'so it is still marked');
});

test('Changes drawn from an earlier roster stays stale after the Queue catches its roster up, and its own catch-up reads it (#702)', async () => {
  const fake = fakeClient();
  let labelled = true;
  rosterAt(fake.client, () => ({ revision: labelled ? 7 : 8, labelled }));
  const live = createLive({ client: fake.client, glossary: [], pause: () => Promise.resolve() });
  await live.readTab('changes');
  await live.readTab('queue');
  assert.equal(live.stale('changes'), true);
  labelled = false;
  await live.catchUp('queue');
  assert.equal(live.stale('queue'), false);
  await live.readTab('changes');
  assert.equal(live.answers.changes.wearer.input_revision, 7, 'Changes still draws the earlier roster');
  assert.equal(live.stale('changes'), true, 'so it is still marked');
  await live.catchUp('changes');
  assert.equal(live.answers.changes.wearer.input_revision, 8);
  assert.equal(live.stale('changes'), false);
});

test('a superseded Queue read reads no case files, and a superseded Changes read no active change (#702)', async () => {
  const fake = fakeClient();
  const release = slowFirst(fake.client, 'fetchDiagnoseFindingCasePreparation');
  const live = createLive({ client: fake.client, glossary: [] });
  const first = live.readTab('queue');
  await landed();
  await DAY_WRITES['false-low'](live);
  const second = live.readTab('queue');
  await landed();
  await landed();
  release();
  await Promise.all([first, second]);
  await landed();
  const n = (name) => fake.calls.filter((c) => c.name === name).length;
  assert.equal(n('case-preparation'), 2, 'one preparation per Queue read');

  const other = fakeClient();
  const roster = slowFirst(other.client, 'fetchVerifyTrials');
  const changes = createLive({ client: other.client, glossary: [] });
  const before = changes.readTab('changes');
  await landed();
  await DAY_WRITES['false-low'](changes);
  const after = changes.readTab('changes');
  await landed();
  roster();
  await Promise.all([before, after]);
  const details = other.calls.filter((c) => c.name === 'trials' && c.args[0]?.selected).length;
  assert.equal(details, 1, 'one active-change read, the newest read\'s');
});

test('a superseded read whose newer read failed reads again, and its tab settles only with that read (#702)', async () => {
  const fake = fakeClient();
  const held = holdEach(fake.client, 'fetchLowEvents');
  const live = createLive({ client: fake.client, glossary: [] });
  let first = 'pending';
  const reading = live.readTab('overview').then(() => { first = 'ok'; }, () => { first = 'failed'; });
  await landed();
  await DAY_WRITES['false-low'](live);
  const second = live.readTab('overview').catch(() => 'failed');
  await landed();
  const before = held.releases.length;
  held.fails.slice(1).forEach((fail) => fail());
  assert.equal(await second, 'failed');
  held.releases[0]();
  for (let i = 0; i < 5; i += 1) await landed();
  assert.ok(held.releases.length > before, 'the superseded read began a new read of its forgotten key');
  assert.equal(first, 'pending', 'and waits for it');
  held.releases.slice(before).forEach((release) => release());
  await reading;
  assert.equal(first, 'ok');
  assert.ok(live.answers.overview.wearer.low_events['14']);
});

test('a Queue read a write\'s read superseded, then a Day write, reads the roster again, not the roster the write held (#702)', async () => {
  const fake = fakeClient();
  let revision = 7;
  rosterAt(fake.client, () => ({ revision }));
  const live = createLive({ client: fake.client, glossary: [] });
  await live.readTab('queue');
  const held = holdEach(fake.client, 'fetchDiagnoseFindings');
  const retrying = live.retryTab('queue');
  await landed();
  // A Snooze's own Queue read, composed with the roster the Queue holds, supersedes the Retry's.
  const snoozing = live.queueWrites.snooze('pattern:p0', 't');
  for (let i = 0; i < 3; i += 1) await landed();
  assert.equal(held.releases.length, 2, 'the Retry\'s Queue read and the write\'s are in flight');
  revision = 8;
  await DAY_WRITES['false-low'](live);
  held.releases[0]();
  for (let i = 0; i < 3; i += 1) { held.releases.forEach((release) => release()); await landed(); }
  await Promise.all([retrying, snoozing]);
  assert.equal(live.answers.queue.wearer.trials.input_revision, 8, 'the roster the Day write forgot is read again');
});

test('a Queue read whose roster is read again while in flight reads its case files once (#702)', async () => {
  const fake = fakeClient();
  const release = slowFirst(fake.client, 'fetchVerifyTrials');
  const live = createLive({ client: fake.client, glossary: [] });
  const reading = live.readTab('queue');
  await landed();
  const retrying = live.retryTab('changes');
  await landed();
  release();
  await Promise.all([reading, retrying]);
  await landed();
  assert.equal(fake.calls.filter((c) => c.name === 'case-preparation').length, 1, 'one preparation for one Queue read');
});
