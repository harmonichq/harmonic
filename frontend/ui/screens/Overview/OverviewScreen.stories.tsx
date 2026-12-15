import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { serve, type Answers } from '../../answers';
import { expectDirections } from '../../direction-check';
import { fixtures } from '../../fixtures';
import { expectHoursApart } from '../../hours-check';
import type { Window } from '../../overview-model';
import { expectTabBarEnds } from '../../tabbar-check';
import { expectAtPaneTop, expectHeaderEmpty } from '../../title-check';
import { OverviewScreen, type OverviewScreenProps } from './OverviewScreen';

// The Overview screen in each state §1.3 lists, every value the simulated
// wearer's served answer, laid out as locked on 2026-12-12 (§2.5 2026-12-10
// #694, ADR 694; the stories keep the lock's names):
// - The bands, at 14 d: A1440, A1280, A1120 (the 968 px body where the layout
//   changes shape), Tablet1180, Edge1119, A1024, Tablet820, A768 and APhone.
//   From a 1120 px viewport two columns to the fold, left the window switch,
//   the metrics and the Low events card, right the glucose profile and the
//   basal estimate; then Meal size across, then the Insulin summary and the
//   Bolus review as halves. From 768 to 1119 px the switch and the metrics
//   beside the profile, the Low events card, the basal estimate and Meal size
//   each across the body, then the halves. Phone: the summary, Low events, the
//   basal estimate, Meal size, the Insulin summary, the Bolus review.
// - A1280Below: the page scrolled to its end at 1280 × 720.
// - 30 d against the 30 days before; 90 d, whose previous 90 days the 84-day
//   history does not reach: the span alone, no changes (A1280Window30,
//   A1280Window90, Window30Phone, Window90Phone).
// - Choosing 30 d moves every card together (A1280Choose30, APhoneChoose30).
// - No data: the unsynced store, which serves every metric as null.
// - Reading: a window not yet read, every card its skeleton.
// - Loading, today's three blocks; Unavailable; Stale, the last answers under
//   Unavailable and Retry.
// Every card stands 24 px under what precedes it at its own content's height,
// nothing wraps and the profile's legend is one line from an 864 px viewport
// (below it only the two wraps today's Overview already had), the screen is
// the frame's height, and only the pane or the page scrolls. At 90 d the basal
// card marks the slots the engine stages a move for.
const meta: Meta<typeof OverviewScreen> = {
  title: 'Screens/Overview',
  component: OverviewScreen,
};
export default meta;

type Story = StoryObj<typeof OverviewScreen>;
type Play = NonNullable<Story['play']>;

const box = (el: Element) => el.getBoundingClientRect();
const el = (root: HTMLElement, selector: string) => root.querySelector<HTMLElement>(selector)!;
const CARDS = ['ui-low-events', 'ui-basal', 'ui-meal-size', 'ui-insulin-summary', 'ui-bolus-review'] as const;
/** Each card by its class; the basal estimate, which has none of its own, by its title. */
const card = (root: HTMLElement, name: (typeof CARDS)[number]) => (name === 'ui-basal'
  ? [...root.querySelectorAll<HTMLElement>('.ui-scard')].find((c) => c.querySelector('h2')?.textContent === 'Basal estimate')!
  : el(root, `.${name}`));
/** How tall a card's own content is: its last child's foot and the card's
 *  bottom padding, whatever height the grid stretched it to. */
const contentHeight = (c: Element) => [...c.children].at(-1)!.getBoundingClientRect().bottom - box(c).top + 16;
/** The 24 px between two parts, the second below (or beside) the first. */
const GAP = 24;
const gap = async (after: number, before: number) => expect(Math.abs(after - before - GAP)).toBeLessThan(0.5);

/** A line box per text: rects that overlap vertically are one line. */
const lines = (target: Node) => {
  const range = document.createRange();
  range.selectNodeContents(target);
  let count = 0;
  let bottom = -Infinity;
  for (const r of [...range.getClientRects()].filter((r) => r.width > 0).sort((a, b) => a.top - b.top)) {
    if (r.top >= bottom - 2) count += 1;
    bottom = Math.max(bottom, r.bottom);
  }
  return count;
};
/** What wraps in the summary and the cards, outside the charts' drawings: any
 *  line of text, a box that holds only text and inline elements (a title with
 *  its slot, a value with its unit, a label), on more than one line. */
const inline = (node: Element) => getComputedStyle(node).display.startsWith('inline');
const wrapped = (root: HTMLElement) => [...el(root, '.ui-overview__body').querySelectorAll<HTMLElement>('*')]
  .filter((node) => !node.closest('svg') && !inline(node) && node.checkVisibility()
    && getComputedStyle(node).display !== 'contents' && node.textContent!.trim()
    && [...node.children].every(inline) && lines(node) > 1)
  .map((node) => node.textContent);
/** How many rows a legend's keys take. */
const rows = (legend: Element) => new Set([...legend.children].map((key) => Math.round(box(key).top))).size;

/** Two wraps today's Overview already has, at the same widths, which the
 *  restructure neither causes nor cures: the time-in-ranges bar's band labels,
 *  where the metrics column is under 285 px (a viewport under 785 px); and the
 *  glucose profile's legend, two rows where the profile is under 304 px (a
 *  viewport under 864 px). */
const TODAYS_WRAPS = ['54–69', '70–180', '181–250'];
const LEGEND_ONE_ROW = 864;

/** The app's frame: the screen is the frame's height, the document no taller,
 *  and the pane or the page the one thing that scrolls. Nothing wraps, and the
 *  profile's legend is one row, from an 864 px viewport; below it, at most
 *  today's band labels in a narrow metrics column, and the legend in two rows. */
const framed: Play = async ({ canvasElement }) => {
  // Measured with the app's own font loaded, never its wider fallback.
  await document.fonts.ready;
  const screen = el(canvasElement, '.ui-overview');
  const shot = canvasElement.closest<HTMLElement>('[data-shot]') ?? el(canvasElement, '[data-shot]');
  await expect(Math.round(box(screen).height)).toBe(Math.round(box(shot).height));
  await expect(document.documentElement.scrollHeight)
    .toBeLessThanOrEqual(Math.max(innerHeight, Math.round(box(shot).bottom)));
  const metrics = canvasElement.querySelector('.ui-overview__metrics');
  const narrowMetrics = metrics !== null && box(metrics).width < 285 && metrics.querySelector('.ui-tir') !== null;
  // At most the allowed wraps, never exactly them: with other fonts the band labels fit.
  const allowed = narrowMetrics ? TODAYS_WRAPS : [];
  await expect(wrapped(canvasElement).filter((text) => !allowed.includes(text!))).toEqual([]);
  const legend = canvasElement.querySelector('.ui-profile__legend');
  if (legend) await expect(rows(legend)).toBeLessThanOrEqual(box(shot).width >= LEGEND_ONE_ROW ? 1 : 2);
};

/** The Insulin summary and the Bolus review: halves side by side, 24 px apart
 *  and 24 px under Meal size, one height, as tall as the taller one's content. */
const halves = async (root: HTMLElement) => {
  const [meals, summary, review] = (['ui-meal-size', 'ui-insulin-summary', 'ui-bolus-review'] as const)
    .map((name) => card(root, name));
  const [m, s, r] = [meals, summary, review].map(box);
  await expect(Math.round(s.top)).toBe(Math.round(r.top));
  await gap(s.top, m.bottom);
  await gap(r.left, s.right);
  await expect(Math.abs(s.width - r.width)).toBeLessThan(0.5);
  await expect(Math.abs(s.height - r.height)).toBeLessThan(0.5);
  await expect(Math.abs(s.height - Math.max(contentHeight(summary), contentHeight(review)))).toBeLessThan(0.5);
};

/** Desktop from a 968 px body: the two columns, left the switch, the metrics and
 *  Low events, right the profile and the basal estimate, each card 24 px under
 *  what precedes it; then Meal size across at its own content's height, 24 px
 *  under the taller column, then the halves; each column's last card at its
 *  own content's height. `fold`: both columns end inside the pane's first
 *  screen, no card of theirs cut. */
const wide = (fold: boolean): Play => async (context) => {
  await framed(context);
  const root = context.canvasElement;
  const [control, metrics, profileBox] = ['.ui-overview__control', '.ui-overview__metrics', '.ui-overview__profile']
    .map((s) => box(el(root, s)));
  const [low, basal, meals] = (['ui-low-events', 'ui-basal', 'ui-meal-size'] as const).map((name) => box(card(root, name)));
  await expect(metrics.top).toBeGreaterThan(control.bottom);
  await gap(low.top, metrics.bottom);
  await expect(Math.abs(low.left - control.left)).toBeLessThan(0.5);
  await expect(profileBox.left).toBeGreaterThan(low.right);
  await expect(Math.abs(profileBox.top - control.top)).toBeLessThan(0.5);
  await gap(basal.top, profileBox.bottom);
  await expect(Math.abs(basal.left - profileBox.left)).toBeLessThan(0.5);
  await gap(meals.top, Math.max(low.bottom, basal.bottom));
  await expect(Math.abs(meals.left - low.left)).toBeLessThan(0.5);
  await expect(Math.abs(meals.right - basal.right)).toBeLessThan(0.5);
  await expect(Math.abs(meals.height - contentHeight(card(root, 'ui-meal-size')))).toBeLessThan(0.5);
  for (const name of ['ui-low-events', 'ui-basal'] as const) {
    await expect(Math.abs(box(card(root, name)).height - contentHeight(card(root, name)))).toBeLessThan(0.5);
  }
  await halves(root);
  if (fold) {
    await expect(Math.max(low.bottom, basal.bottom)).toBeLessThanOrEqual(box(el(root, '[data-scroll="page"]')).bottom);
  }
};

/** From 768 to 1119 px: the switch and the metrics beside the profile, the
 *  basal estimate across the body beneath them, above Meal size and the halves,
 *  each 24 px under what precedes it, and the Low events card across the body
 *  under the summary, above the basal estimate. The profile draws
 *  its five hours apart (#650). `fold`: the summary and the Low events card end
 *  inside the pane's first screen. */
const narrowed = (fold = false): Play => async (context) => {
  await framed(context);
  const root = context.canvasElement;
  const body = box(el(root, '.ui-overview__body'));
  const [metrics, profileBox] = ['.ui-overview__metrics', '.ui-overview__profile'].map((s) => box(el(root, s)));
  const [low, basal, meals] = (['ui-low-events', 'ui-basal', 'ui-meal-size'] as const).map((name) => box(card(root, name)));
  await expect(profileBox.left).toBeGreaterThan(metrics.right);
  await expect(Math.abs(profileBox.top - box(el(root, '.ui-overview__control')).top)).toBeLessThan(0.5);
  await gap(low.top, Math.max(metrics.bottom, profileBox.bottom));
  await expect(Math.abs(low.width - body.width)).toBeLessThan(0.5);
  await gap(basal.top, Math.max(low.bottom, profileBox.bottom));
  await expect(Math.abs(basal.width - body.width)).toBeLessThan(0.5);
  await gap(meals.top, basal.bottom);
  await halves(root);
  await expect(await expectHoursApart(root)).toHaveLength(5);
  if (fold) {
    await expect(Math.max(low.bottom, profileBox.bottom)).toBeLessThanOrEqual(box(el(root, '[data-scroll="page"]')).bottom);
  }
};

/** Phone: one column, the summary, then Low events, the basal estimate, Meal
 *  size, the Insulin summary, the Bolus review, each 24 px under the last, one
 *  width; Meal size in proportion with the basal estimate (#559). The summary
 *  is the page's first screenful: the profile ends inside it. The tab bar
 *  ends the screen: 64 px above the device's inset (§2.5, 2026-10-19). */
const stacked: Play = async (context) => {
  await framed(context);
  const root = context.canvasElement;
  await expect(box(el(root, '.ui-overview__profile')).bottom)
    .toBeLessThanOrEqual(box(el(root, '[data-scroll="page"]')).bottom);
  const order = [box(el(root, '.ui-overview__profile')), ...CARDS.map((name) => box(card(root, name)))];
  for (let i = 1; i < order.length; i += 1) {
    await gap(order[i].top, order[i - 1].bottom);
    await expect(Math.abs(order[i].width - order[0].width)).toBeLessThan(0.5);
  }
  await expect(box(card(root, 'ui-meal-size')).height).toBeLessThanOrEqual(box(card(root, 'ui-basal')).height * 1.4);
  await expectTabBarEnds(root);
};

/** The page scrolls as one: scrolled to its end, the last card, the Bolus
 *  review, is in view. */
const scrolledToEnd = async (root: HTMLElement) => {
  const pane = el(root, '[data-scroll="page"]');
  pane.scrollTop = pane.scrollHeight;
  await new Promise(requestAnimationFrame);
  const cards = root.querySelectorAll('.ui-scard');
  await expect(cards[cards.length - 1].classList.contains('ui-bolus-review')).toBe(true);
  const review = box(card(root, 'ui-bolus-review'));
  await expect(review.top).toBeGreaterThanOrEqual(box(pane).top);
  await expect(review.bottom).toBeLessThanOrEqual(box(pane).bottom);
};

/** The window's date line, and its changes, compare with the period before it
 *  when that period has data, and otherwise show the span alone. */
const comparesWith = (window: Window, previous: boolean): Play => async ({ canvasElement }) => {
  const line = canvasElement.querySelector('.ui-overview__period')!;
  await expect(line.querySelector(`[data-source="outcomes.${window}.span_start"]`)).not.toBeNull();
  await expect(line.textContent!.includes('vs previous')).toBe(previous);
  const changes = canvasElement.querySelectorAll(`[data-source*="outcomes.${window}.previous.metrics."]`);
  await expect(changes.length > 0).toBe(previous);
  // Every metric's change is green or red by the way it moved (§2.5, 2026-10-19).
  await expect((await expectDirections(canvasElement, '.ui-metric', '.ui-metric__label')).length)
    .toBe(previous ? 6 : 0);
};

/** Every card says No data, and the summary its dashes. */
const noData: Play = async (context) => {
  await framed(context);
  const root = context.canvasElement;
  await expect(CARDS.map((name) => card(root, name).querySelector('.ui-scard__none')?.textContent))
    .toEqual(CARDS.map(() => 'No data'));
};

/** A window not read yet: the profile's and every card's skeleton. */
const reading: Play = async (context) => {
  await framed(context);
  const root = context.canvasElement;
  await expect(root.querySelector('.ui-overview__profile .ui-skeleton')).not.toBeNull();
  await expect(CARDS.map((name) => card(root, name).getAttribute('aria-busy'))).toEqual(CARDS.map(() => 'true'));
};

/** Stale (§2.5, 2026-10-14): the last answers, every card's among them, under
 *  Unavailable and Retry; Meal size keeps drawing its whiskers. */
const stale: Play = async (context) => {
  await framed(context);
  const root = context.canvasElement;
  await expect(within(root).getByRole('button', { name: 'Retry' })).not.toBeNull();
  for (const part of ['time_of_day', 'meal_size', 'insulin', 'low_events']) {
    await expect(root.querySelector(`[data-source^="overview.wearer.${part}.14."]`)).not.toBeNull();
  }
  await expect(root.querySelectorAll('.ui-meal-size [data-whisker]').length).toBeGreaterThan(0);
};

/** Choosing 30 d moves everything together: the metrics, the profile, the
 *  basal estimate, Meal size (#565), Low events (#692) and the insulin cards
 *  (#634). */
const choose30: Play = async (context) => {
  const root = context.canvasElement;
  const at = (path: string) => root.querySelector(`[data-source^="${path}"]`);
  // The basal estimate prints no served value, so its drawing is compared:
  // the 14 and 30 d windows serve different estimates.
  const basal = () => card(root, 'ui-basal').innerHTML;
  const basal14 = basal();
  for (const part of ['time_of_day', 'meal_size', 'insulin', 'low_events']) {
    await expect(at(`overview.wearer.${part}.14.`)).not.toBeNull();
  }
  await userEvent.click(within(root).getByRole('button', { name: '30 d' }));
  await expect(within(root).getByRole('button', { name: '30 d' })).toHaveAttribute('aria-pressed', 'true');
  await expect(root.querySelector('[data-source="outcomes.30.metrics.tir"]')).not.toBeNull();
  for (const part of ['time_of_day', 'meal_size', 'insulin', 'low_events']) {
    await expect(at(`overview.wearer.${part}.30.`)).not.toBeNull();
    await expect(at(`overview.wearer.${part}.14.`)).toBeNull();
  }
  await expect(card(root, 'ui-basal').getAttribute('aria-busy')).toBeNull();
  await expect(basal()).not.toBe(basal14);
  await framed(context);
};

/** The frame and the args; each story names its play itself, so the indexer tags it "play-fn". */
const at = (width: number, height: number, args: Omit<OverviewScreenProps, 'layout'>): Story => ({
  args: { layout: width < 768 ? 'phone' : 'desktop', ...args },
  parameters: { frame: { width, height, padding: 0 } },
});
const wearer = { store: 'wearer' } as const;

/** The answers a window not yet read leaves out: its profile, its basal
 *  estimate, Meal size, the Low events card and the insulin cards, as the live
 *  adapter holds none of them until the window's reads land. Served for the
 *  one story, then the fixtures again. */
const PER_WINDOW = ['time_of_day', 'analyze', 'meal_size', 'low_events', 'insulin'] as const;
const unread = (window: Window) => () => {
  const parts = fixtures.overview.wearer as unknown as Record<string, Record<string, unknown>>;
  const wearerUnread = { ...parts };
  for (const part of PER_WINDOW) {
    wearerUnread[part] = Object.fromEntries(Object.entries(parts[part]).filter(([w]) => w !== window));
  }
  serve({ ...fixtures, overview: { ...fixtures.overview, wearer: wearerUnread } } as unknown as Answers);
  return () => serve(fixtures);
};

// The bands, populated at 14 d. The nav's selected Overview names the screen,
// so its header draws nothing and the window switch starts the page (§2.5,
// 2026-10-20).
export const A1440: Story = {
  ...at(1440, 900, wearer),
  play: async (context) => {
    await wide(true)(context);
    await comparesWith('14', true)(context);
    await expectHeaderEmpty(context.canvasElement, 'Overview');
    await expectAtPaneTop(el(context.canvasElement, '.ui-overview__body'));
  },
};
export const A1280: Story = { ...at(1280, 720, wearer), play: wide(true) };
// A story frame draws no scrollbar gutter, so A1120 pins the 968 px body a 1120 px viewport gives with
// overlay scrollbars; with a classic scrollbar the app switches about 15 px later (ADR 692, ADR 694).
export const A1120: Story = { ...at(1120, 720, wearer), play: wide(true) };
export const Tablet1180: Story = { ...at(1180, 1024, wearer), play: wide(true) };
export const Edge1119: Story = { ...at(1119, 900, wearer), play: narrowed() };
export const A1024: Story = { ...at(1024, 768, wearer), play: narrowed(true) };
export const Tablet820: Story = { ...at(820, 1024, wearer), play: narrowed() };
export const A768: Story = { ...at(768, 1024, wearer), play: narrowed() };
export const APhone: Story = {
  ...at(390, 844, wearer),
  play: async (context) => {
    await stacked(context);
    await comparesWith('14', true)(context);
    await expectHeaderEmpty(context.canvasElement, 'Overview');
    await scrolledToEnd(context.canvasElement);
  },
};
// The page below the fold at 1280 × 720: Meal size and the two halves.
export const A1280Below: Story = {
  ...at(1280, 720, wearer),
  play: async (context) => {
    await wide(false)(context);
    await scrolledToEnd(context.canvasElement);
  },
};
// The other windows: 30 d with its changes, 90 d with none.
export const A1280Window30: Story = {
  ...at(1280, 720, { ...wearer, window: '30' }),
  play: async (context) => {
    await wide(true)(context);
    await comparesWith('30', true)(context);
  },
};
export const A1280Window90: Story = {
  ...at(1280, 720, { ...wearer, window: '90' }),
  play: async (context) => {
    await wide(true)(context);
    await comparesWith('90', false)(context);
  },
};
export const Window30Phone: Story = { ...at(390, 844, { ...wearer, window: '30' }), play: comparesWith('30', true) };
export const Window90Phone: Story = { ...at(390, 844, { ...wearer, window: '90' }), play: comparesWith('90', false) };
export const A1280Choose30: Story = { ...at(1280, 720, wearer), play: choose30 };
export const APhoneChoose30: Story = { ...at(390, 844, wearer), play: choose30 };
// The states.
export const A1280NoData: Story = { ...at(1280, 720, { store: 'wearer-unsynced' }), play: noData };
export const APhoneNoData: Story = { ...at(390, 844, { store: 'wearer-unsynced' }), play: noData };
export const A1280Reading: Story = { ...at(1280, 720, wearer), beforeEach: unread('14'), play: reading };
export const APhoneReading: Story = { ...at(390, 844, wearer), beforeEach: unread('14'), play: reading };
export const A1280Loading: Story = { ...at(1280, 720, { ...wearer, state: 'loading' }), play: framed };
export const APhoneLoading: Story = { ...at(390, 844, { ...wearer, state: 'loading' }), play: framed };
export const UnavailableDesktop = at(1440, 900, { ...wearer, state: 'unavailable' });
export const UnavailablePhone = at(390, 844, { ...wearer, state: 'unavailable' });
export const A1280Stale: Story = { ...at(1280, 720, { ...wearer, state: 'stale' }), play: stale };
export const APhoneStale: Story = { ...at(390, 844, { ...wearer, state: 'stale' }), play: stale };
