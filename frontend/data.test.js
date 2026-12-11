// The app's one client (data.js), through its public namespace with a fake
// transport. Runs under Node's built-in test runner with no npm deps:
//   node --test 'frontend/**/*.test.js'
import test from 'node:test';
import assert from 'node:assert/strict';

import { ApiTransportError, TOKEN_KEY, makeDeps, saveToken } from './data.js';

/** A fake fetch answering every call with `body` at `status`, recording each call. */
function fakeFetch(body = {}, status = 200) {
  const calls = [];
  const fetch = async (url, opts) => {
    calls.push({ url, opts: opts || {} });
    const ok = status >= 200 && status < 300;
    return { ok, status, statusText: ok ? 'OK' : 'Error', json: async () => body };
  };
  return { fetch, calls };
}

function withToken(token, fn) {
  const prev = globalThis.localStorage;
  globalThis.localStorage = { getItem: (key) => (key === TOKEN_KEY ? token : null) };
  try { return fn(); } finally { globalThis.localStorage = prev; }
}

const body = (call) => JSON.parse(call.opts.body);

test('each read asks for its endpoint', async () => {
  const { fetch, calls } = fakeFetch();
  const api = makeDeps({ fetch });
  await api.fetchStatus();
  await api.fetchCredentials();
  await api.fetchPumpSettings();
  await api.fetchGuidance();
  await api.fetchDiagnoseFindings();
  await api.fetchAnalysis();
  await api.fetchDiagnoseFindingCasePreparation();
  await api.fetchFocuses();
  await api.fetchExploreTimeOfDay();
  await api.fetchDayNavigator();
  await api.fetchDayNavigator('2026-03');
  await api.fetchPrompts();
  assert.deepEqual(calls.map((c) => c.url), [
    '/api/status', '/api/credentials', '/api/pump-settings', '/api/guidance', '/api/diagnose/findings',
    '/api/analyze', '/api/diagnose/finding-case-file-preparation', '/api/focus', '/api/explore/time-of-day',
    '/api/day-navigator', '/api/day-navigator?month=2026-03', '/api/prompts',
  ]);
  assert.ok(calls.every((c) => !c.opts.method));
});

// The build targets browsers older than URLSearchParams' `size` (Safari 16.4, Chrome 111), where it reads
// undefined: the query must not hang on it.
test('the analysis keeps its query where URLSearchParams has no size', async () => {
  const size = Object.getOwnPropertyDescriptor(URLSearchParams.prototype, 'size');
  Object.defineProperty(URLSearchParams.prototype, 'size', { get: () => undefined, configurable: true });
  try {
    const { fetch, calls } = fakeFetch();
    const api = makeDeps({ fetch });
    await api.fetchAnalysis(14);
    await api.fetchAnalysis(30, { pool: true });
    await api.fetchAnalysis();
    assert.deepEqual(calls.map((c) => c.url), ['/api/analyze?window=14', '/api/analyze?window=30&pool=true', '/api/analyze']);
  } finally {
    Object.defineProperty(URLSearchParams.prototype, 'size', size);
  }
});

test('parameterised reads encode their query', async () => {
  const { fetch, calls } = fakeFetch();
  const api = makeDeps({ fetch });
  await api.fetchOutcomes(30);
  await api.fetchAnalysis(14);
  await api.fetchAnalysis(30, { pool: true });
  await api.fetchAnalysis(undefined, { pool: true });
  await api.fetchExploreTimeOfDay(90);
  await api.fetchVerifyTrials();
  await api.fetchVerifyTrials({ selected: 'trial:1', kind: 'focus', assessment: 'retained' });
  await api.fetchTimeline({ start: '2026-09-29T00:00:00', end: '2026-09-30T00:00:00' });
  await api.fetchCarbs({ start: '2026-09-29T00:00:00', end: '2026-09-30T00:00:00' });
  await api.fetchModelView('2026-09-29');
  await api.fetchDiagnoseFindingCase({ projection_id: 'p 1', finding_id: 'pattern:x', alignment: 'event' });
  assert.deepEqual(calls.map((c) => c.url), [
    '/api/outcomes?window=30',
    '/api/analyze?window=14',
    '/api/analyze?window=30&pool=true',
    '/api/analyze?pool=true',
    '/api/explore/time-of-day?days=90',
    '/api/verify/trials',
    '/api/verify/trials?selected=trial%3A1&kind=focus&assessment=retained',
    '/api/timeline?start=2026-09-29T00%3A00%3A00&end=2026-09-30T00%3A00%3A00',
    '/api/carbs?start=2026-09-29T00%3A00%3A00&end=2026-09-30T00%3A00%3A00',
    '/api/model-view?date=2026-09-29',
    '/api/diagnose/finding-case-file?projection_id=p+1&finding_id=pattern%3Ax&alignment=event',
  ]);
});

test('each write sends its method and JSON body', async () => {
  const { fetch, calls } = fakeFetch();
  const api = makeDeps({ fetch });
  await api.saveCredentials({ email: 'a@example.invalid', password: 'p', region: 'US' });
  await api.setGuidancePreference('pattern:highs after meals', { generation: 'g1', state_token: 't1' });
  await api.restoreGuidancePreference('pattern:highs after meals');
  await api.pinFocus({ pattern_key: 'k', outcome_window: { start_min: 0, end_min: 1440 } });
  await api.resolveFocus(7);
  await api.finishTrial('trial:1', { request_id: 'r', input_revision: 3 });
  await api.createCarb({ t: '2026-09-29 12:00:00', grams: 30, certainty: 'exact', source: 'manual' });
  await api.updateCarb(12, { grams: 15, certainty: 'exact' });
  await api.answerPrompt({ detector: 'low', anchor_t: '2026-09-29 03:00:00', answer: 'no' });
  assert.deepEqual(calls.map((c) => [c.opts.method, c.url]), [
    ['POST', '/api/credentials'],
    ['PUT', '/api/guidance/preferences/pattern%3Ahighs%20after%20meals'],
    ['DELETE', '/api/guidance/preferences/pattern%3Ahighs%20after%20meals'],
    ['POST', '/api/focus'],
    ['POST', '/api/focus/7/resolve'],
    ['POST', '/api/verify/trials/trial%3A1/finish'],
    ['POST', '/api/carbs'],
    ['PATCH', '/api/carbs/12'],
    ['POST', '/api/prompts/answer'],
  ]);
  assert.deepEqual(body(calls[1]), { generation: 'g1', state_token: 't1', reason: null });
  assert.equal(calls[2].opts.body, undefined);
  // A Prompt answer, and the grams typed after its Yes, outlive the page that sent them (#677); no other write asks to.
  assert.deepEqual(calls.map((c) => c.opts.keepalive ?? false), [false, false, false, false, false, false, false, true, true]);
  assert.equal(calls[4].opts.body, undefined);
  assert.deepEqual(body(calls[7]), { grams: 15, certainty: 'exact' });
  assert.equal(calls[0].opts.headers['Content-Type'], 'application/json');
});

test('the stored token rides every request as a Bearer header', async () => {
  const { fetch, calls } = fakeFetch();
  const api = makeDeps({ fetch });
  await withToken('synthetic-token', () => api.fetchStatus());
  await api.fetchStatus();
  assert.equal(calls[0].opts.headers.Authorization, 'Bearer synthetic-token');
  assert.equal(calls[1].opts.headers.Authorization, undefined);
});

test('a refused request rejects with its status, code and served words', async () => {
  const detail = { code: 'immature_trial', message: 'The Trial has not matured.' };
  const { fetch } = fakeFetch({ detail }, 409);
  await assert.rejects(makeDeps({ fetch }).finishTrial('t', {}), (error) => {
    assert.ok(error instanceof ApiTransportError);
    assert.equal(error.status, 409);
    assert.equal(error.code, 'immature_trial');
    assert.equal(error.message, 'The Trial has not matured.');
    return true;
  });
  const plain = fakeFetch({ detail: 'guidance is unavailable' }, 503);
  await assert.rejects(makeDeps({ fetch: plain.fetch }).fetchGuidance(), { status: 503, message: 'guidance is unavailable' });
});

test('a saved token rides the next request as its Bearer', async () => {
  const prev = globalThis.localStorage;
  const kept = new Map();
  globalThis.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  try {
    const { fetch, calls } = fakeFetch();
    const api = makeDeps({ fetch });
    await api.fetchStatus();
    assert.equal(calls[0].opts.headers.Authorization, undefined);
    saveToken('synthetic-token');
    assert.equal(kept.get(TOKEN_KEY), 'synthetic-token');
    await api.fetchStatus();
    assert.equal(calls[1].opts.headers.Authorization, 'Bearer synthetic-token');
  } finally { globalThis.localStorage = prev; }
});

test('saving a token where storage refuses access does not throw', () => {
  const prev = globalThis.localStorage;
  globalThis.localStorage = { setItem: () => { throw new Error('SecurityError'); } };
  try { assert.doesNotThrow(() => saveToken('synthetic-token')); } finally { globalThis.localStorage = prev; }
});

test('a request with no answer by its deadline rejects, and is cancelled (#653)', async () => {
  let signal;
  const fetch = (url, opts) => { signal = opts.signal; return new Promise(() => {}); };
  const api = makeDeps({ fetch, deadline: 5 });
  await assert.rejects(api.fetchInsulin(30), (error) => error instanceof ApiTransportError && error.status === null);
  assert.equal(signal.aborted, true, 'the browser stops waiting for it too');
});

test('the low events read asks for its window, and one with no answer rejects with no status (#692)', async () => {
  const { fetch, calls } = fakeFetch();
  await makeDeps({ fetch }).fetchLowEvents(30);
  assert.equal(calls[0].url, '/api/explore/low-events?days=30');
  const unanswered = () => new Promise(() => {});
  await assert.rejects(makeDeps({ fetch: unanswered, deadline: 5 }).fetchLowEvents(14),
    (error) => error instanceof ApiTransportError && error.status === null);
});

test('a body that never finishes arriving is held to the same deadline (#653)', async () => {
  const fetch = async () => ({ ok: true, status: 200, json: () => new Promise(() => {}) });
  await assert.rejects(makeDeps({ fetch, deadline: 5 }).fetchOutcomes(14), ApiTransportError);
});

test('a write is never given up on at the read deadline: it waits for its answer (#653)', async () => {
  const calls = [];
  const fetch = (url, opts) => {
    calls.push(opts);
    return new Promise((resolve) => { setTimeout(() => resolve({ ok: true, status: 200, json: async () => ({ saved: true }) }), 30); });
  };
  const api = makeDeps({ fetch, deadline: 5 });
  assert.deepEqual(await api.recordDone({ subject: 's' }), { saved: true }, 'Done answers after the read deadline');
  assert.deepEqual(await api.setGuidancePreference('s', { generation: 'g' }), { saved: true }, 'so does a Snooze');
  assert.ok(calls.every((opts) => opts.signal === undefined), 'and neither can be cancelled');
});

test('an answer inside its deadline is the answer', async () => {
  const { fetch } = fakeFetch({ window: 14 });
  assert.deepEqual(await makeDeps({ fetch, deadline: 1000 }).fetchOutcomes(14), { window: 14 });
});

/** Run `fn` on a page at `path` + `search`, recording each whole-page navigation. */
async function onPage(path, search, fn) {
  const prev = globalThis.location;
  const went = [];
  globalThis.location = { pathname: path, search, assign: (url) => went.push(url) };
  try { await fn(); } finally { globalThis.location = prev; }
  return went;
}

const SIGN_IN_REFUSAL = { detail: { code: 'sign_in_required', message: 'Sign in to read or change this.', sign_in: '/auth/sign-in' } };

test('a refusal naming sign-in sends the page there, asking to return to where it was (#534)', async () => {
  const { fetch } = fakeFetch(SIGN_IN_REFUSAL, 401);
  const api = makeDeps({ fetch });
  const went = await onPage('/day', '?date=2026-06-03', async () => {
    await assert.rejects(api.fetchStatus(), { status: 401, code: 'sign_in_required' });
  });
  assert.deepEqual(went, ['/auth/sign-in?next=%2Fday%3Fdate%3D2026-06-03']);
});

test('a write refused naming sign-in sends the page there too (#534)', async () => {
  const { fetch } = fakeFetch(SIGN_IN_REFUSAL, 401);
  const went = await onPage('/settings', '', async () => {
    await assert.rejects(makeDeps({ fetch }).saveCredentials({ email: 'a@example.invalid', password: 'p' }));
  });
  assert.deepEqual(went, ['/auth/sign-in?next=%2Fsettings']);
});

test('the page goes to sign in at most once, however many reads are refused (#534)', async () => {
  const { fetch } = fakeFetch(SIGN_IN_REFUSAL, 401);
  const api = makeDeps({ fetch });
  const went = await onPage('/', '', async () => {
    await Promise.allSettled([api.fetchStatus(), api.fetchGuidance(), api.fetchFocuses()]);
    await assert.rejects(api.fetchStatus());
  });
  assert.deepEqual(went, ['/auth/sign-in?next=%2F']);
});

test('a refusal without the sign-in route does not navigate (#534)', async () => {
  const refusals = [
    [{ detail: 'missing or invalid bearer token' }, 401],
    [{ detail: { code: 'sign_in_required', sign_in: 'https://elsewhere.example.com/auth/sign-in' } }, 401],
    [{ detail: { code: 'sign_in_required', sign_in: '//elsewhere.example.com' } }, 401],
    [{ detail: { code: 'sign_in_required', sign_in: '/auth/sign-in?next=/x' } }, 401],
    [SIGN_IN_REFUSAL, 403],
  ];
  for (const [body, status] of refusals) {
    const { fetch } = fakeFetch(body, status);
    const went = await onPage('/day', '', async () => {
      await assert.rejects(makeDeps({ fetch }).fetchStatus(), { status });
    });
    assert.deepEqual(went, [], JSON.stringify(body));
  }
  const token = fakeFetch({ detail: 'missing or invalid bearer token' }, 401);
  await onPage('/day', '', async () => {
    await assert.rejects(makeDeps({ fetch: token.fetch }).fetchStatus(),
      { status: 401, message: 'missing or invalid bearer token', code: null });
  });
});
