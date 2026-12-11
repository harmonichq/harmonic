import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { answers, sourced } from '../../answers';
import {
  basalEstimate, bolusReview, insulinSummary, lowEvents, mealSize, metric, period, profile, tirBands, type MetricKey,
  type Window,
} from '../../overview-model';
import { BasalCard } from '../../components/BasalCard/BasalCard';
import { BolusReviewCard } from '../../components/BolusReviewCard/BolusReviewCard';
import { GlucoseProfile } from '../../components/GlucoseProfile/GlucoseProfile';
import { InsulinSummaryCard } from '../../components/InsulinSummaryCard/InsulinSummaryCard';
import { LowEventsCard } from '../../components/LowEventsCard/LowEventsCard';
import { MealSizeCard } from '../../components/MealSizeCard/MealSizeCard';
import { MetricFigure } from '../../components/MetricFigure/MetricFigure';
import { NavBar } from '../../components/NavBar/NavBar';
import { Num } from '../../Num';
import { ScreenHeader } from '../../components/ScreenHeader/ScreenHeader';
import { lacksCoverage, SegmentedControl } from '../../components/SegmentedControl/SegmentedControl';
import { TimeInRangeBar } from '../../components/TimeInRangeBar/TimeInRangeBar';
import { expectHoursApart } from '../../hours-check';
import { expectTabBarEnds } from '../../tabbar-check';
import { OverviewScreen } from './OverviewScreen';
import '../../shared.css';
import './OverviewScreen.css';
import './OverviewRestructure.css';

// The Overview restructure's lock mock (#694, structure A, the operator's
// "Maybe A." of 2026-12-10): the shipped cards, unchanged, composed in the
// approved structure and framed as the app frames the Overview, the rail and
// one pane, or the phone's header, page and tab bar; the document never
// scrolls, only the pane or the page. Not the shipped screen: the build piece
// puts this on OverviewScreen once the lock is "locked".
//
// Desktop, from a 1120 px viewport: two columns to the fold, the window
// switch, the metrics and the Low events card on the left, the glucose profile
// and the basal estimate on the right; then Meal size across, then the Insulin
// summary and the Bolus review as halves. From 768 to 1119 px the basal
// estimate drops below the columns, across the body. Phone: the summary, Low
// events, the basal estimate, Meal size, the Insulin summary, the Bolus review.
//
// Two votes are drawn both ways (docs/design/recommendations-redesign.md,
// §2.5 2026-12-10 #694): `bottoms`, whether the shorter column's last card
// reaches the taller column's foot; and `narrow`, where the Low events card
// sits from 768 to 1119 px. The defaults are the coordinating session's calls,
// drawn pending the operator's "locked": own height, and across.

type Layout = 'phone' | 'desktop';
type Store = 'wearer' | 'wearer-unsynced';
type Props = {
  layout: Layout;
  store: Store;
  /** `reading`: a window not yet read, every card its skeleton; the rest as OverviewScreen. */
  state?: 'ready' | 'reading' | 'loading' | 'unavailable' | 'stale';
  window?: Window;
  bottoms?: 'own' | 'even';
  narrow?: 'left' | 'across';
};

const WINDOWS: Window[] = ['14', '30', '90'];
const OTHER_METRICS: MetricKey[] = ['mean_glucose', 'gmi', 'cv', 'tbr_lvl1', 'tar_lvl1'];
const PHONE_PLOT = 160;
const dayCount = () => sourced<number>('prompts[answer=null].length');
const outcomes = (store: Store) => (store === 'wearer'
  ? answers.outcomes : answers.overview['wearer-unsynced'].outcomes) as Record<Window, {
    window_days: number; coverage: { days: number }; metrics: { tir: number | null };
  }>;
const outcomesRoot = (store: Store) => (store === 'wearer' ? 'outcomes' : 'overview.wearer-unsynced.outcomes');

/** The summary's parts and the cards, read as OverviewScreen reads them. */
function OverviewA({
  layout, store, state = 'ready', window: initial = '14', bottoms = 'own', narrow = 'across',
}: Props) {
  const [window, setWindow] = useState<Window>(initial);
  if (state === 'loading' || state === 'unavailable') return <OverviewScreen layout={layout} store={store} state={state} />;
  const reading = state === 'reading';
  const served = outcomes(store);
  const hasData = served[window].metrics.tir !== null;
  const header = state === 'stale'
    ? <ScreenHeader title="Overview" trailing="unavailable" layout={layout} />
    : <ScreenHeader title="Overview" layout={layout} />;
  const span = period(store, window);
  const control = (
    <div className="ui-overview__control">
      <SegmentedControl
        options={WINDOWS.map((w) => ({
          days: sourced<number>(`${outcomesRoot(store)}.${w}.window_days`),
          disabled: hasData && lacksCoverage(served[w]),
        }))}
        selected={served[window].window_days}
        onChange={(days) => setWindow(String(days) as Window)} />
      {span && (
        <p className="ui-overview__period">
          <Num value={span.start} /> – <Num value={span.end} />
          {span.previous && <> · vs previous <Num value={span.previous} /> d</>}
        </p>
      )}
    </div>
  );
  const metrics = (
    <section className="ui-overview__metrics">
      <MetricFigure data={metric(store, window, 'tir')} />
      {hasData && store === 'wearer'
        ? <div className="ui-overview__bar"><TimeInRangeBar bands={tirBands(window)} /></div>
        : <p className="ui-overview__none">No data</p>}
      <div className="ui-overview__grid">
        {OTHER_METRICS.map((key) => <MetricFigure key={key} data={metric(store, window, key)} />)}
      </div>
    </section>
  );
  const servedProfile = store === 'wearer' ? (reading ? null : profile('wearer', window)) : undefined;
  const glucoseProfile = (
    <section className="ui-overview__profile">
      {servedProfile === undefined ? <p className="ui-overview__none">No data</p>
        : servedProfile === null ? <span className="ui-skeleton ui-overview__skeleton" aria-hidden="true" />
          : <GlucoseProfile data={servedProfile} plotHeight={layout === 'phone' ? PHONE_PLOT : undefined} />}
    </section>
  );
  const read = <T,>(value: T) => (reading ? null : value);
  const low = <LowEventsCard data={read(lowEvents(store, window))} />;
  const basal = <BasalCard data={read(store === 'wearer' ? basalEstimate('wearer', window) : 'none')} />;
  const meals = <MealSizeCard data={read(mealSize(store, window))} />;
  const summary = <InsulinSummaryCard data={read(insulinSummary(store, window))} />;
  const review = <BolusReviewCard data={read(bolusReview(store, window))} />;

  if (layout === 'phone') {
    return (
      <div className="ui-overview ui-overview--phone">
        <div className="ui-overview__head">{header}</div>
        <main className="ui-overview__main" data-scroll="page">
          <div className="ui-overview__body">
            {control}{metrics}{glucoseProfile}
            <div className="ui-overview__stack">{low}{basal}{meals}{summary}{review}</div>
          </div>
        </main>
        <NavBar layout="tabbar" selected="overview" dayCount={dayCount()} />
      </div>
    );
  }
  return (
    <div className="ui-overview ui-overview--desktop">
      <NavBar layout="rail" selected="overview" dayCount={dayCount()} />
      <section className="ui-overview__pane" data-scroll="page">
        {header}
        <div className="ui-overview__body">
          <div className={`ui-overview__top ui-overview__top--${bottoms} ui-overview__top--${narrow}`}>
            <div className="ui-overview__left">{control}{metrics}</div>
            {low}
            <div className="ui-overview__right">{glucoseProfile}{basal}</div>
          </div>
          <div className="ui-overview__below">
            {meals}
            <div className="ui-overview__halves">{summary}{review}</div>
          </div>
        </div>
      </section>
    </div>
  );
}


const meta: Meta<typeof OverviewA> = {
  title: 'Screens/Overview Restructure',
  component: OverviewA,
};
export default meta;
type Story = StoryObj<typeof OverviewA>;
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
 *  profile's legend is one row, from an 864 px viewport; below it, only
 *  today's band labels in a narrow metrics column, and the legend in two rows. */
const framed: Play = async ({ canvasElement }) => {
  await document.fonts.ready;
  const screen = el(canvasElement, '.ui-overview');
  const shot = canvasElement.closest<HTMLElement>('[data-shot]') ?? el(canvasElement, '[data-shot]');
  await expect(Math.round(box(screen).height)).toBe(Math.round(box(shot).height));
  await expect(document.documentElement.scrollHeight)
    .toBeLessThanOrEqual(Math.max(innerHeight, Math.round(box(shot).bottom)));
  const metrics = canvasElement.querySelector('.ui-overview__metrics');
  const narrowMetrics = metrics !== null && box(metrics).width < 285 && metrics.querySelector('.ui-tir') !== null;
  await expect(wrapped(canvasElement)).toEqual(narrowMetrics ? TODAYS_WRAPS : []);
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
 *  under the taller column, then the halves. `own`: each column's last card at
 *  its own content's height; `even`: both end level. `fold`: both columns end
 *  inside the pane's first screen, no card of theirs cut. */
const wide = (fold: boolean, bottoms: 'own' | 'even' = 'own'): Play => async (context) => {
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
  if (bottoms === 'own') {
    for (const name of ['ui-low-events', 'ui-basal'] as const) {
      await expect(Math.abs(box(card(root, name)).height - contentHeight(card(root, name)))).toBeLessThan(0.5);
    }
  } else {
    await expect(Math.abs(low.bottom - basal.bottom)).toBeLessThan(0.5);
  }
  await halves(root);
  if (fold) {
    await expect(Math.max(low.bottom, basal.bottom)).toBeLessThanOrEqual(box(el(root, '[data-scroll="page"]')).bottom);
  }
};

/** From 768 to 1119 px: the switch and the metrics beside the profile, the
 *  basal estimate across the body beneath them, above Meal size and the halves,
 *  each 24 px under what precedes it; the Low events card under the metrics
 *  (`left`) or across the body under the summary (`across`). The profile draws
 *  its five hours apart. `fold`: the summary and the Low events card end inside
 *  the pane's first screen. */
const narrowed = (where: 'left' | 'across', fold = false): Play => async (context) => {
  await framed(context);
  const root = context.canvasElement;
  const body = box(el(root, '.ui-overview__body'));
  const [metrics, profileBox] = ['.ui-overview__metrics', '.ui-overview__profile'].map((s) => box(el(root, s)));
  const [low, basal, meals] = (['ui-low-events', 'ui-basal', 'ui-meal-size'] as const).map((name) => box(card(root, name)));
  await expect(profileBox.left).toBeGreaterThan(metrics.right);
  if (where === 'left') {
    await gap(low.top, metrics.bottom);
    await expect(low.right).toBeLessThan(profileBox.left);
  } else {
    await gap(low.top, Math.max(metrics.bottom, profileBox.bottom));
    await expect(Math.abs(low.width - body.width)).toBeLessThan(0.5);
  }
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
 *  width; Meal size in proportion with the basal estimate (#559). */
const stacked: Play = async (context) => {
  await framed(context);
  const root = context.canvasElement;
  const order = [box(el(root, '.ui-overview__profile')), ...CARDS.map((name) => box(card(root, name)))];
  for (let i = 1; i < order.length; i += 1) {
    await gap(order[i].top, order[i - 1].bottom);
    await expect(Math.abs(order[i].width - order[0].width)).toBeLessThan(0.5);
  }
  await expect(box(card(root, 'ui-meal-size')).height).toBeLessThanOrEqual(box(card(root, 'ui-basal')).height * 1.4);
  await expectTabBarEnds(root);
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

/** Stale: the last answers, every card's among them, under Unavailable and Retry. */
const stale: Play = async (context) => {
  await framed(context);
  const root = context.canvasElement;
  await expect(within(root).getByRole('button', { name: 'Retry' })).not.toBeNull();
  for (const part of ['time_of_day', 'meal_size', 'insulin', 'low_events']) {
    await expect(root.querySelector(`[data-source^="overview.wearer.${part}.14."]`)).not.toBeNull();
  }
};

/** Choosing 30 d moves everything together: the metrics, the profile, the
 *  basal estimate, Meal size, Low events and the insulin cards. */
const choose30: Play = async (context) => {
  const root = context.canvasElement;
  const at = (path: string) => root.querySelector(`[data-source^="${path}"]`);
  const basal = () => card(root, 'ui-basal').innerHTML;
  const basal14 = basal();
  await userEvent.click(within(root).getByRole('button', { name: '30 d' }));
  await expect(within(root).getByRole('button', { name: '30 d' })).toHaveAttribute('aria-pressed', 'true');
  await expect(root.querySelector('[data-source="outcomes.30.metrics.tir"]')).not.toBeNull();
  for (const part of ['time_of_day', 'meal_size', 'insulin', 'low_events']) {
    await expect(at(`overview.wearer.${part}.30.`)).not.toBeNull();
    await expect(at(`overview.wearer.${part}.14.`)).toBeNull();
  }
  await expect(basal()).not.toBe(basal14);
  await framed(context);
};

/** The frame and the args; each story names its play itself, so the indexer tags it "play-fn". */
const at = (width: number, height: number, args: Omit<Props, 'layout'>): Story => ({
  args: { layout: width < 768 ? 'phone' : 'desktop', ...args },
  parameters: { frame: { width, height, padding: 0 } },
});
const wearer = { store: 'wearer' } as const;

// The bands, populated at 14 d.
export const A1440: Story = { ...at(1440, 900, wearer), play: wide(true) };
export const A1280: Story = { ...at(1280, 720, wearer), play: wide(true) };
export const A1120: Story = { ...at(1120, 720, wearer), play: wide(true) };
export const A1024: Story = { ...at(1024, 768, wearer), play: narrowed('across', true) };
export const A768: Story = { ...at(768, 1024, wearer), play: narrowed('across') };
export const APhone: Story = { ...at(390, 844, wearer), play: stacked };
// The page below the fold at 1280 × 720: Meal size and the two halves.
export const A1280Below: Story = {
  ...at(1280, 720, wearer),
  play: async (context) => {
    await wide(false)(context);
    const pane = el(context.canvasElement, '[data-scroll="page"]');
    pane.scrollTop = pane.scrollHeight;
    await new Promise(requestAnimationFrame);
    const review = box(card(context.canvasElement, 'ui-bolus-review'));
    await expect(review.bottom).toBeLessThanOrEqual(box(pane).bottom);
  },
};
// The other windows, at the laptop: 30 d with its changes, 90 d with none.
export const A1280Window30: Story = { ...at(1280, 720, { ...wearer, window: '30' }), play: wide(true) };
export const A1280Window90: Story = { ...at(1280, 720, { ...wearer, window: '90' }), play: wide(true) };
export const A1280Choose30: Story = { ...at(1280, 720, wearer), play: choose30 };
export const APhoneChoose30: Story = { ...at(390, 844, wearer), play: choose30 };
// The states.
export const A1280NoData: Story = { ...at(1280, 720, { store: 'wearer-unsynced' }), play: noData };
export const APhoneNoData: Story = { ...at(390, 844, { store: 'wearer-unsynced' }), play: noData };
export const A1280Reading: Story = { ...at(1280, 720, { ...wearer, state: 'reading' }), play: reading };
export const APhoneReading: Story = { ...at(390, 844, { ...wearer, state: 'reading' }), play: reading };
export const A1280Loading: Story = { ...at(1280, 720, { ...wearer, state: 'loading' }), play: framed };
export const APhoneLoading: Story = { ...at(390, 844, { ...wearer, state: 'loading' }), play: framed };
export const A1280Stale: Story = { ...at(1280, 720, { ...wearer, state: 'stale' }), play: stale };
export const APhoneStale: Story = { ...at(390, 844, { ...wearer, state: 'stale' }), play: stale };
// Vote 1: the columns' feet, each card its own height (the default) or the shorter column's last card to
// the taller's foot. At 90 d, where the metrics draw no changes and the left column ends shortest.
export const Vote1Own: Story = { ...at(1280, 720, { ...wearer, window: '90', bottoms: 'own' }), play: wide(true) };
export const Vote1Even: Story = {
  ...at(1280, 720, { ...wearer, window: '90', bottoms: 'even' }), play: wide(true, 'even'),
};
// Vote 2: from 768 to 1119 px, Low events across the body above the basal estimate (the default), or
// under the metrics.
export const Vote2Left: Story = { ...at(1024, 768, { ...wearer, narrow: 'left' }), play: narrowed('left', true) };
export const Vote2Across: Story = { ...at(1024, 768, { ...wearer, narrow: 'across' }), play: narrowed('across', true) };
export const Vote2Left768: Story = { ...at(768, 1024, { ...wearer, narrow: 'left' }), play: narrowed('left') };
