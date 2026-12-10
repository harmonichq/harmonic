import type { Meta, StoryObj } from '@storybook/react-vite';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { expect } from 'storybook/test';
import { answers } from '../../answers';
import { lowEvents, type LowEventsData, type OverviewStore, type Window } from '../../overview-model';
import { formatValue } from '../../provenance.js';
import { OverviewScreen } from '../../screens/Overview/OverviewScreen';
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
// cards at 1440 and up, 357 px (§2.5 2026-12-10, placement).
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

/** The locked placement (§2.5 2026-12-10), drawn on today's Overview as a mock
 *  until the screen takes it (#692 piece 4): the card first in the insulin row,
 *  before the Insulin summary and the Bolus review. On desktop from a 1120 px
 *  viewport, three across; below it, where a third of the row is too narrow
 *  for "Pre-empted lows" on one line, the card across the row above the two
 *  insulin cards, which keep today's halves; on the phone stacked, directly
 *  above the Insulin summary. The screen is otherwise unchanged. Framed as the
 *  Overview screen's own stories frame it, the app's viewport, so the rail
 *  stays and only the pane, or the phone's page, scrolls. */
type Row = 'stacked' | 'three' | 'spanning';
function Placed({ layout, row: shape }: { layout: 'phone' | 'desktop'; row: Row }) {
  const page = useRef<HTMLDivElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const row = page.current!.querySelector<HTMLElement>('.ui-overview__insulin')!;
    const host = row.insertAdjacentElement('afterbegin', document.createElement('div')) as HTMLElement;
    host.className = 'placement-mock';
    host.style.display = 'grid';
    if (shape === 'three') row.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
    if (shape === 'spanning') host.style.gridColumn = '1 / -1';
    setSlot(host);
    return () => {
      host.remove();
      row.style.gridTemplateColumns = '';
    };
  }, [shape]);
  // A holder with no box of its own: the screen sits in the frame as the
  // Overview screen's stories put it there.
  return (
    <div ref={page} style={{ display: 'contents' }}>
      <OverviewScreen layout={layout} store="wearer" />
      {slot && createPortal(<LowEventsCard data={populated} />, slot)}
    </div>
  );
}
/** The card is first in the insulin row, then the Insulin summary and the Bolus
 *  review: three side by side; or the card across the row above the two side
 *  by side; or on the phone each under the last. No title, label or value in
 *  the row wraps. And the screen keeps the app's frame: it is the frame's
 *  height, the document no taller, and its pane (or phone page) scrolls. */
const placed = (shape: Row): Story['play'] => async ({ canvasElement }) => {
  const row = canvasElement.querySelector('.ui-overview__insulin')!;
  await expect([...row.children].map((child) => child.querySelector('h2')?.textContent))
    .toEqual(['Low events', 'Insulin summary', 'Bolus review (daily average)']);
  // Measured in the face the screen draws in, not the fallback it swaps from.
  await document.fonts.ready;
  const [card, summary, review] = [...row.children].map((child) => child.getBoundingClientRect());
  if (shape === 'three') {
    await expect([summary.top, review.top].map(Math.round)).toEqual([Math.round(card.top), Math.round(card.top)]);
    await expect(card.right).toBeLessThan(summary.left);
    await expect(summary.right).toBeLessThan(review.left);
  } else if (shape === 'spanning') {
    await expect(card.bottom).toBeLessThan(summary.top);
    await expect(Math.round(summary.top)).toBe(Math.round(review.top));
    await expect(Math.round(card.width)).toBe(Math.round(review.right - summary.left));
  } else {
    await expect(card.bottom).toBeLessThan(summary.top);
    await expect(summary.bottom).toBeLessThan(review.top);
  }
  // A line box per text: rects that overlap vertically are one line.
  const lines = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    let count = 0;
    let bottom = -Infinity;
    for (const r of [...range.getClientRects()].filter((r) => r.width > 0).sort((a, b) => a.top - b.top)) {
      if (r.top >= bottom - 2) count += 1;
      bottom = Math.max(bottom, r.bottom);
    }
    return count;
  };
  const texts = [...row.querySelectorAll('h2, [role="rowheader"], [role="columnheader"], [role="cell"]')]
    .filter((el) => el.textContent!.trim());
  await expect(texts.filter((el) => lines(el) > 1).map((el) => el.textContent)).toEqual([]);
  const screen = canvasElement.querySelector('.ui-overview')!;
  const shot = canvasElement.closest<HTMLElement>('[data-shot]') ?? canvasElement.querySelector<HTMLElement>('[data-shot]')!;
  await expect(Math.round(screen.getBoundingClientRect().height)).toBe(Math.round(shot.getBoundingClientRect().height));
  await expect(document.documentElement.scrollHeight)
    .toBeLessThanOrEqual(Math.max(innerHeight, Math.round(shot.getBoundingClientRect().bottom)));
  const scroller = canvasElement.querySelector<HTMLElement>('[data-scroll="page"]')!;
  await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);
};
// The Overview screen's own story frames (OverviewScreen.stories.tsx FRAMES,
// and its tablet frame for the narrowest desktop width).
export const PlacementMockPhone: Story = {
  args: { data: populated }, parameters: { frame: { width: 390, height: 844, padding: 0 } },
  render: () => <Placed layout="phone" row="stacked" />, play: placed('stacked'),
};
export const PlacementMockDesktop: Story = {
  args: { data: populated }, parameters: { frame: { width: 1440, height: 900, padding: 0 } },
  render: () => <Placed layout="desktop" row="three" />, play: placed('three'),
};
export const PlacementMockTablet: Story = {
  args: { data: populated }, parameters: { frame: { width: 768, height: 1024, padding: 0 } },
  render: () => <Placed layout="desktop" row="spanning" />, play: placed('spanning'),
};
