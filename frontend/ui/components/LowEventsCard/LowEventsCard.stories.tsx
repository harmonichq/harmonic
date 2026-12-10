import type { Meta, StoryObj } from '@storybook/react-vite';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { expect } from 'storybook/test';
import { answers } from '../../answers';
import { lowEvents, type LowEventsData, type OverviewStore, type Window } from '../../overview-model';
import { formatValue } from '../../provenance.js';
import { LowEventsCard, lowEventsLines } from './LowEventsCard';

// §4.2 LowEventsCard (§2.5 2026-12-10, ADR 692), each state a store the
// generator serves (gen_ui_fixtures._require_low_events fails if one stops):
// - Populated: wearer-rescue-log at 14 d, every count above zero, the Carb
//   log watching some but not all of the window's days; its Lows rose, red.
// - Falling: the same store at 30 d, its Lows fell, green.
// - Not watched: the wearer at 30 d, its Lows and a whole previous window,
//   and nothing the Carb log recorded by the window's end: every count the
//   Carb log feeds is "–", unknown, never a 0.
// - Previous partly recorded: wearer-focus-maturing at 30 d, 27 of its
//   previous 30 days with readings: no change drawn.
// - No previous Lows: wearer-first-days at 14 d, a previous window with no
//   reading, whose Low count is null: no change drawn, and no 0.
// - No Lows: wearer-no-lows at 14 d, no reading under 80 mg/dL.
// - No data: the unsynced store, no window. Loading: not yet read.
// Phone at 390; desktop at the width the insulin row gives each of its three
// cards at 1440 and up, 357 px (§2.5 2026-12-10, placement). Its place on the
// Overview is the Overview screen's own stories' (Screens/Overview).
const meta = {
  title: 'LowEventsCard',
  component: LowEventsCard,
  parameters: { frame: { width: 390 } },
} satisfies Meta<typeof LowEventsCard>;
export default meta;

type Story = StoryObj<typeof meta>;
const COLUMN = { frame: { width: 357 + 64, padding: 32 } };

type Served = {
  lows: number;
  previous: { data_days: number; reading_days: number; lows: number | null };
  observed_days: number;
};
const served = (store: OverviewStore, window: Window) =>
  (answers.overview[store] as unknown as { low_events: Record<Window, Served> }).low_events[window];
const read = (store: OverviewStore, window: Window): LowEventsData => {
  const data = lowEvents(store, window);
  if (!data || data === 'none') throw new Error(`${store} serves no low events at ${window} d`);
  return data;
};

/** The card prints every figure its rows name, each equal to its served field
 *  in its format, and no other number; its rows in the locked order; the Lows'
 *  count is the served `lows`, Carbs eaten the Yes answers plus the Carb log's
 *  Lows, and Pre-empted lows a block of its own after a rule, the card's last;
 *  where the Carb log watched no day of the window, those four print "–" and
 *  no number; no percent, rate or remainder, no word for a Low as untreated,
 *  and no control. A change is drawn only against a previous window whose
 *  every day holds readings, as the served Low counts' difference, green when
 *  they fell and red when they rose. */
const printed = (store: OverviewStore, window: Window): Story['play'] => async ({ canvasElement }) => {
  const data = read(store, window);
  const root = `overview.${store}.low_events.${window}`;
  const card = canvasElement.querySelector('.ui-low-events')!;
  await expect(card.querySelector('h2')?.textContent).toBe('Low events');
  const rows = [...card.querySelectorAll('[role="row"]')];
  const label = (row: Element) => row.querySelector('[role="rowheader"]')?.textContent;
  await expect(rows.map(label)).toEqual(['Lows', 'Carbs eaten', 'No carbs', 'Not sure', 'Pre-empted lows']);
  const figures = lowEventsLines(data).flatMap((line) => (line.value ? [line.value] : []));
  if (data.change) figures.push(data.change.amount);
  for (const value of figures) {
    await expect(card.querySelector(`[data-source="${value.source}"]`)?.textContent)
      .toBe(formatValue(value.value, value.format));
  }
  await expect(card.querySelectorAll('[data-source]').length).toBe(figures.length);
  await expect(rows[0].querySelector('[role="cell"] [data-source]')?.getAttribute('data-source')).toBe(`${root}.lows`);
  const preempted = rows.find((row) => label(row) === 'Pre-empted lows')!;
  await expect(preempted.previousElementSibling?.classList.contains('ui-low-rows__rule')).toBe(true);
  await expect(preempted).toBe(rows.at(-1));
  const logged = [rows[1], rows[2], rows[3], preempted];
  const { lows, previous, observed_days: observed } = served(store, window);
  if (observed > 0) {
    await expect(logged.map((row) => row.querySelector('[data-source]')?.getAttribute('data-source'))).toEqual([
      `${root}.answers.confirmed_rescue + ${root}.carb_logged_lows`, `${root}.answers.explicit_no`,
      `${root}.answers.not_sure`, `${root}.preempted_lows`,
    ]);
  } else {
    await expect(logged.map((row) => row.querySelector('.ui-low-rows__value')?.textContent)).toEqual(['–', '–', '–', '–']);
    await expect(logged.some((row) => row.querySelector('[data-source]'))).toBe(false);
  }
  await expect(card.textContent).not.toMatch(/%|rate|untreated|nothing/i);
  const whole = previous.lows !== null && previous.reading_days === previous.data_days;
  await expect(card.querySelectorAll('.ui-delta').length).toBe(whole ? 1 : 0);
  if (whole) {
    const [larger, smaller] = lows >= previous.lows!
      ? [`${root}.lows`, `${root}.previous.lows`] : [`${root}.previous.lows`, `${root}.lows`];
    await expect(card.querySelector('.ui-delta [data-source]')?.getAttribute('data-source'))
      .toBe(`${larger} − ${smaller}`);
    const tone = lows < previous.lows! ? 'ui-delta ui-delta--favorable'
      : lows > previous.lows! ? 'ui-delta ui-delta--adverse' : 'ui-delta';
    await expect(card.querySelector('.ui-delta')?.className).toBe(tone);
  } else {
    await expect(card.querySelector('[data-source*="previous"]')).toBeNull();
  }
  await expect(card.querySelectorAll('button, a, input, select, [role="button"], [tabindex]').length).toBe(0);
};

/** "No data" under the title, and no number. */
const none: Story['play'] = async ({ canvasElement }) => {
  await expect(canvasElement.querySelector('.ui-scard__none')?.textContent).toBe('No data');
  await expect(canvasElement.querySelectorAll('[data-source]').length).toBe(0);
};

/** The card's height populated, at the width `card` has: the populated card
 *  rendered beside it, out of sight, measured and removed. */
async function populatedHeight(card: Element) {
  const box = card.parentElement!.appendChild(document.createElement('div'));
  box.style.cssText = `position: absolute; visibility: hidden; width: ${card.getBoundingClientRect().width}px`;
  const root = createRoot(box);
  flushSync(() => root.render(<LowEventsCard data={populated} />));
  await document.fonts.ready;
  const height = box.firstElementChild!.getBoundingClientRect().height;
  root.unmount();
  box.remove();
  return height;
}

/** The skeleton in the card's own rows, as tall as the populated card within a
 *  few px, so nothing moves when the answer lands; no number. */
const loading: Story['play'] = async ({ canvasElement }) => {
  const card = canvasElement.querySelector('.ui-low-events')!;
  await expect(card.getAttribute('aria-busy')).toBe('true');
  await expect(card.querySelectorAll('.ui-skeleton').length).toBeGreaterThan(1);
  await expect(canvasElement.querySelectorAll('[data-source]').length).toBe(0);
  const skeleton = card.getBoundingClientRect().height;
  await expect(Math.abs(skeleton - await populatedHeight(card))).toBeLessThanOrEqual(4);
};

const populated = lowEvents('wearer-rescue-log', '14');
const falling = lowEvents('wearer-rescue-log', '30');
const notWatched = lowEvents('wearer', '30');
const partlyRecorded = lowEvents('wearer-focus-maturing', '30');
const noPrevious = lowEvents('wearer-first-days', '14');
const noLows = lowEvents('wearer-no-lows', '14');
const noData = lowEvents('wearer-unsynced', '14');

export const Populated: Story = { args: { data: populated }, play: printed('wearer-rescue-log', '14') };
export const PopulatedDesktop: Story = {
  args: { data: populated }, parameters: COLUMN, play: printed('wearer-rescue-log', '14'),
};
/** The populated card at a third of the Overview's body at a 1120 px viewport, the narrowest three across
 *  (307 px, ADR 692): every title, label and value on one line, measured with the app's font loaded. */
const oneLine: Story['play'] = async (context) => {
  await document.fonts.ready;
  await printed('wearer-rescue-log', '14')!(context);
  const card = context.canvasElement.querySelector('.ui-low-events')!;
  await expect(Math.round(card.getBoundingClientRect().width)).toBe(307);
  const lines = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
  };
  const texts = [...card.querySelectorAll('h2, [role="rowheader"], [role="cell"]')].filter((el) => el.textContent!.trim());
  await expect(texts.filter((el) => lines(el) > 1).map((el) => el.textContent)).toEqual([]);
};
export const PopulatedThird: Story = {
  args: { data: populated }, parameters: { frame: { width: 307 + 64, padding: 32 } }, play: oneLine,
};
export const Falling: Story = { args: { data: falling }, play: printed('wearer-rescue-log', '30') };
export const FallingDesktop: Story = {
  args: { data: falling }, parameters: COLUMN, play: printed('wearer-rescue-log', '30'),
};
export const NotWatched: Story = { args: { data: notWatched }, play: printed('wearer', '30') };
export const NotWatchedDesktop: Story = { args: { data: notWatched }, parameters: COLUMN, play: printed('wearer', '30') };
export const PreviousPartlyRecorded: Story = {
  args: { data: partlyRecorded }, play: printed('wearer-focus-maturing', '30'),
};
export const PreviousPartlyRecordedDesktop: Story = {
  args: { data: partlyRecorded }, parameters: COLUMN, play: printed('wearer-focus-maturing', '30'),
};
export const NoPreviousLows: Story = { args: { data: noPrevious }, play: printed('wearer-first-days', '14') };
export const NoPreviousLowsDesktop: Story = {
  args: { data: noPrevious }, parameters: COLUMN, play: printed('wearer-first-days', '14'),
};
export const NoLows: Story = { args: { data: noLows }, play: printed('wearer-no-lows', '14') };
export const NoLowsDesktop: Story = { args: { data: noLows }, parameters: COLUMN, play: printed('wearer-no-lows', '14') };
export const NoData: Story = { args: { data: noData }, play: none };
export const NoDataDesktop: Story = { args: { data: noData }, parameters: COLUMN, play: none };
export const Loading: Story = { args: { data: null }, play: loading };
export const LoadingDesktop: Story = { args: { data: null }, parameters: COLUMN, play: loading };
