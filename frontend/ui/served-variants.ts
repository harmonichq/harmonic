// Served-shape variants for the stories (#495): answers the engine serves that
// the generated wearer does not happen to, each derived from a generated
// answer with only the field under test changed, so the stories cover the
// screens' handling of them. Each is added under its own store name; none
// changes a generated store, except Day's navigator, which the Day model reads
// at one fixed key and `withNavigator` swaps only for one story's render.
//
// - A Trial whose parameter the app has no name for, as a newer engine might serve.
// - A Queue whose ranking holds candidates the Queue cannot draw: a correction
//   factor, which no Queue row draws, an I:C Setting the findings serve no
//   admitted row for, a Pattern the findings
//   hold no row for, a standalone habit the case files serve nothing for, and a
//   candidate of a kind the app does not know.
// - A Pattern whose trace chart is served with nothing to draw (ADR 523).
// - A day navigator with no readings, as a store before its first sync serves it.
// - The logged-carbs day before its first entry was logged, which a Log carbs
//   story's save then logs (`BeforeFirstLog`).
// - A Queue screen as the engine serves it after a story's write or read: the
//   store read after a saved Focus, or a read state that changes once the screen
//   has opened (`ServedAfter`).
// - A day with no Control-IQ boluses: the latest day's timeline with
//   `insulin_totals.control_iq_bolus` served as 0 and its `total` the served
//   sum of the other three, as the engine adds them (timeline.insulin_totals).
// - The synced status as a sign-in session's browser is served it, `signed_in`
//   true (§2.5, 2026-11-28 #534), ahead of the engine serving the field.
import { createElement, useEffect, useState, type ReactNode } from 'react';
import { answers } from './answers';
import { fixtures } from './fixtures';
import type { QueueStore } from './queue-model';
import { QueueScreen, type QueueScreenProps } from './screens/Queue/QueueScreen';

type Json = Record<string, unknown>;
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/** A Changes store whose one Trial is retargeted to `parameter`, as the engine
 *  serves it. */
function trialAs(from: 'wearer', parameter: string): Json {
  const store = clone(fixtures.changes[from]) as Json & { trials: Json[] };
  for (const trial of store.trials) Object.assign(trial, { parameter, slot: null, before: null, after: null });
  return store;
}

/** Every store this module adds, by section: the story check (scripts/ui-stories.mjs)
 *  reads them beside the generated answers, at their own keys only. */
type Section = 'changes' | 'queue' | 'days' | 'status';
const added: Record<Section, Record<string, unknown>> = { changes: {}, queue: {}, days: {}, status: {} };
function add(section: Section, name: string, store: unknown) {
  const into = (section === 'days' ? fixtures.day.days : section === 'status' ? fixtures.settings.status
    : fixtures[section]) as Record<string, unknown>;
  if (name in into) throw new Error(`${section}.${name} is a generated store`);
  added[section][name] = store;
  into[name] = store;
}
(globalThis as { __uiVariants?: typeof added }).__uiVariants = added;

add('changes', 'wearer-unnamed', trialAs('wearer', 'reservoir_volume'));

/** The synced status as served to a browser a sign-in session admitted (§2.5, 2026-11-28 #534):
 *  `signed_in` true, every sync field as generated. */
add('status', 'synced-signed-in', { ...clone(fixtures.settings.status.synced), signed_in: true });
export const STATUS_SIGNED_IN = 'synced-signed-in' as keyof typeof fixtures.settings.status;

/** The wearer's Queue with every Setting candidate queued, one queued Pattern
 *  the findings serve no row for, one queued habit no case file is served for,
 *  and one candidate of a kind the app does not know. */
const queue = clone(fixtures.queue.wearer) as typeof fixtures.queue.wearer;
for (const candidate of queue.guidance.candidates) {
  if (candidate.kind === 'setting') Object.assign(candidate, { admitted: true, set_aside: false, queued: true });
}
const pattern = queue.guidance.candidates.find((c) => c.kind === 'pattern')!;
queue.guidance.candidates.push(
  { ...pattern, subject: 'pattern:unserved', title: 'Unserved', priority: 1000, queued: true },
  { ...pattern, subject: 'habit:missed_meal', kind: 'habit', title: 'Unserved', priority: 1001, queued: true },
  { ...pattern, subject: 'reminder:unknown', kind: 'reminder', title: 'Unknown', priority: 1002, queued: true },
);
add('queue', 'wearer-undrawable', queue);

/** The wearer's Queue with one Pattern's trace chart served with nothing to draw
 *  (ADR 523): no episode has its early readings and no bin of either cohort has
 *  three readings, as a history too short or too gappy serves it. */
const blank = clone(fixtures.queue.wearer) as typeof fixtures.queue.wearer;
const blankKey = fixtures.states.traces_episodes.pattern as keyof typeof blank.cases;
Object.assign(blank.cases[blankKey].traces, { pattern: { episodes: [], points: [] }, typical: { points: [] } });
add('queue', 'wearer-traces-empty', blank);

export const CHANGES_UNNAMED = 'wearer-unnamed' as keyof typeof fixtures.changes;
export const QUEUE_UNDRAWABLE = 'wearer-undrawable' as keyof typeof fixtures.queue;
export const QUEUE_TRACES_EMPTY = 'wearer-traces-empty' as keyof typeof fixtures.queue;

/** The latest day as served on a day Control-IQ gave no automatic bolus. */
const noControlIq = (() => {
  const day = clone(fixtures.day.days[fixtures.day.states.latest as keyof typeof fixtures.day.days]);
  const totals = day.timeline.insulin_totals!;
  totals.control_iq_bolus = 0;
  totals.total = totals.basal + totals.meal + totals.correction + totals.control_iq_bolus;
  return day;
})();
add('days', 'latest-no-control-iq', noControlIq);
export const DAY_NO_CONTROL_IQ = 'latest-no-control-iq';

/** The day the stories show with logged carbs, as served before its first entry
 *  was logged: its first carb entry left out. */
const LOGGED_DAY = fixtures.day.states.with_carbs as keyof typeof fixtures.day.days;
const loggedDay = fixtures.day.days[LOGGED_DAY];
const beforeFirstLog = (() => {
  const day = clone(loggedDay);
  day.carbs.carb_entries.splice(0, 1);
  return day;
})();

/** Draw `children` with the logged-carbs day served before its first entry was
 *  logged while `unlogged`, and as generated otherwise; put back as generated
 *  when it is no longer drawn. */
export function BeforeFirstLog({ unlogged, children }: { unlogged: boolean; children: ReactNode }) {
  const days = answers.day.days as Record<string, unknown>;
  days[LOGGED_DAY] = unlogged ? beforeFirstLog : loggedDay;
  useEffect(() => () => { days[LOGGED_DAY] = loggedDay; }, [days]);
  return children;
}

/** The navigator before the first sync: every served day, none with readings. */
const unsynced = (() => {
  const navigator = clone(fixtures.overview.wearer.day_navigator);
  for (const day of navigator.days) Object.assign(day, { has_data: false, lows: 0, highs: 0, tir: 0, curve: [] });
  return navigator;
})();

/** Draw `children` with Day's navigator serving no readings, then put it back. */
export function WithoutReadings({ children }: { children: ReactNode }) {
  const served = answers.overview.wearer;
  const original = fixtures.overview.wearer.day_navigator;
  served.day_navigator = unsynced as typeof original;
  useEffect(() => () => { served.day_navigator = original; }, [served, original]);
  return children;
}

/** A month the Day screen can step to, as the engine serves `/api/day-navigator?month=…`: every week
 *  that touches it, Monday first, its days the served May navigator's days with readings in turn (dates
 *  changed), so even a six-week month's last week has a day to pick (#649). */
function monthOf(month: string) {
  const navigator = clone(fixtures.overview.wearer.day_navigator);
  const served = navigator.days.filter((day) => day.has_data);
  const first = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  const lead = (first.getUTCDay() + 6) % 7;
  first.setUTCDate(first.getUTCDate() - lead);
  const weeks = Math.ceil((lead + end.getUTCDate()) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => {
    const date = new Date(first);
    date.setUTCDate(first.getUTCDate() + i);
    return { ...clone(served[i % served.length]), iso: date.toISOString().slice(0, 10) };
  });
  return { ...navigator, month, days };
}
const STEPPABLE = ['2025-03', '2025-04'];
const stepped = Object.fromEntries(STEPPABLE.map((month) => [month, monthOf(month)]));
(globalThis as { __uiMonths?: Record<string, unknown> }).__uiMonths = stepped;

/** The Day screen's month reader for a story: March and April 2025 are served, and any month in
 *  `failing` cannot be read. What was read in is taken back out when the story ends (the cleanup). */
export function monthReader(failing: string[] = []): { readMonth: (month: string) => Promise<void>; cleanup: () => void } {
  const day = answers.day as { months?: Record<string, unknown> };
  return {
    readMonth: async (month) => {
      if (failing.includes(month) || !(month in stepped)) throw new Error(`no ${month}`);
      day.months = { ...day.months, [month]: stepped[month] };
    },
    cleanup: () => { delete day.months; },
  };
}

/** The Queue screen as the engine serves it after a story's write or read: once
 *  a Focus write saves, the generated store read after it (`focused`), as the live
 *  adapter reads the engine again before a write resolves; and, once the screen
 *  has opened, the read state `then` (a drill-down opened, then its answers
 *  loading, unavailable or stale). */
export function ServedAfter({ focused, then, ...props }: QueueScreenProps & {
  focused?: QueueStore; then?: QueueScreenProps['state'];
}) {
  const [store, setStore] = useState(props.store);
  const [state, setState] = useState(props.state);
  useEffect(() => { if (then) setState(then); }, [then]);
  const writes = props.writes && focused ? {
    ...props.writes,
    pin: async (subject: string, lever: string | undefined, token: string) => {
      await props.writes!.pin(subject, lever, token);
      setStore(focused);
    },
  } : props.writes;
  return createElement(QueueScreen, { ...props, store, state, writes });
}
