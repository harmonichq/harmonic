import type { Meta, StoryObj } from '@storybook/react-vite';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { expect } from 'storybook/test';
import { answers, sourced, type Sourced } from '../../answers';
import { lowEvents, type LowEventsData, type OverviewStore, type Window } from '../../overview-model';
import { formatValue } from '../../provenance.js';
import { OverviewScreen } from '../../screens/Overview/OverviewScreen';
import { LowEventsCard, LowEventsFrame, lowEventsLines, SHAPE, type LowEventsLine } from './LowEventsCard';

// §4.2 LowEventsCard (§2.5 2026-12-10, ADR 692), each state a store the
// generator serves (gen_ui_fixtures._require_low_events fails if one stops):
// - Populated: wearer-rescue-log at 14 d, every count above zero, the Carb
//   log watching some but not all of the window's days.
// - Not watched: the wearer at 30 d, its Lows and a whole previous window,
//   and nothing the Carb log recorded by the window's end: every tally 0.
// - Previous partly recorded: wearer-focus-maturing at 30 d, 27 of its
//   previous 30 days with readings: no change drawn.
// - No previous Lows: wearer-first-days at 14 d, a previous window with no
//   reading, whose Low count is null: no change drawn, and no 0.
// - No Lows: wearer-no-lows at 14 d, no reading under 80 mg/dL.
// - No data: the unsynced store, no window. Loading: not yet read.
// Phone at 390; desktop at the summary's metrics column, 360 px, the
// placement recommended to the operator (§2.5, 2026-12-10, open item a).
//
// The Vote stories draw the alternatives the operator has yet to choose
// between (§2.5, 2026-12-10, awaiting the operator); the variants not chosen
// go once he has voted.
const meta = {
  title: 'LowEventsCard',
  component: LowEventsCard,
  parameters: { frame: { width: 390 } },
} satisfies Meta<typeof LowEventsCard>;
export default meta;

type Story = StoryObj<typeof meta>;
const COLUMN = { frame: { width: 360 + 64, padding: 32 } };

type Served = {
  lows: number;
  previous: { data_days: number; reading_days: number; lows: number | null };
};
const served = (store: OverviewStore, window: Window) =>
  (answers.overview[store] as unknown as { low_events: Record<Window, Served> }).low_events[window];
const read = (store: OverviewStore, window: Window): LowEventsData => {
  const data = lowEvents(store, window);
  if (!data || data === 'none') throw new Error(`${store} serves no low events at ${window} d`);
  return data;
};

/** The card prints every figure its rows name, each equal to its served field
 *  in its format, and no other number; the rows in `labels`' order; the Lows'
 *  count is the served `lows`, and Pre-empted lows a block of its own after a
 *  rule; no percent, rate or remainder, no word for a Low as untreated, and no
 *  control. A change is drawn only against a previous window whose every day
 *  holds readings, as the served Low counts' difference. */
const printed = (store: OverviewStore, window: Window, lines = lowEventsLines,
  labels = ['Lows', 'Yes', 'No', 'Not sure', 'Carb log', 'Pre-empted lows', 'Days watched']): Story['play'] =>
  async ({ canvasElement }) => {
    const data = read(store, window);
    const root = `overview.${store}.low_events.${window}`;
    const card = canvasElement.querySelector('.ui-low-events')!;
    await expect(card.querySelector('h2')?.textContent).toBe('Low events');
    const rows = [...card.querySelectorAll('[role="row"]')];
    await expect(rows.map((row) => row.querySelector('[role="rowheader"]')?.textContent)).toEqual(labels);
    const figures: Sourced<number>[] = lines(data).flatMap((line) => [line.value, ...(line.of ? [line.of] : [])]);
    if (data.change) figures.push(data.change.amount);
    for (const value of figures) {
      await expect(card.querySelector(`[data-source="${value.source}"]`)?.textContent)
        .toBe(formatValue(value.value, value.format));
    }
    await expect(card.querySelectorAll('[data-source]').length).toBe(figures.length);
    await expect(rows[0].querySelector('[role="cell"] [data-source]')?.getAttribute('data-source')).toBe(`${root}.lows`);
    const preempted = rows.find((row) => row.querySelector('[role="rowheader"]')?.textContent === 'Pre-empted lows')!;
    await expect(preempted.previousElementSibling?.classList.contains('ui-low-rows__rule')).toBe(true);
    await expect(preempted.querySelector('[data-source]')?.getAttribute('data-source')).toBe(`${root}.preempted_lows`);
    await expect(card.textContent).not.toMatch(/%|rate|untreated|nothing/i);
    const previous = served(store, window).previous;
    const whole = previous.lows !== null && previous.reading_days === previous.data_days;
    await expect(card.querySelectorAll('.ui-delta').length).toBe(whole ? 1 : 0);
    if (whole) {
      const [larger, smaller] = served(store, window).lows >= previous.lows!
        ? [`${root}.lows`, `${root}.previous.lows`] : [`${root}.previous.lows`, `${root}.lows`];
      await expect(card.querySelector('.ui-delta [data-source]')?.getAttribute('data-source'))
        .toBe(`${larger} − ${smaller}`);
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
const notWatched = lowEvents('wearer', '30');
const partlyRecorded = lowEvents('wearer-focus-maturing', '30');
const noPrevious = lowEvents('wearer-first-days', '14');
const noLows = lowEvents('wearer-no-lows', '14');
const noData = lowEvents('wearer-unsynced', '14');

export const Populated: Story = { args: { data: populated }, play: printed('wearer-rescue-log', '14') };
export const PopulatedDesktop: Story = {
  args: { data: populated }, parameters: COLUMN, play: printed('wearer-rescue-log', '14'),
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

// --- Awaiting the operator's vote (§2.5, 2026-12-10) ---------------------------
// Each Vote story draws one alternative to the card above, at the desktop
// column. The card above is the recommended variant of every open item.

/** (b) Labels: each count named by what it records, not by the answer given. */
const meaningLines = (d: LowEventsData): LowEventsLine[] => [
  { kind: 'headline', label: 'Lows', value: d.lows, change: d.change },
  { kind: 'count', label: 'Carbs eaten', value: d.yes },
  { kind: 'count', label: 'No carbs', value: d.no },
  { kind: 'count', label: 'Not sure', value: d.notSure },
  { kind: 'count', label: 'Carbs logged', value: d.carbLogged },
  { kind: 'headline', label: 'Pre-empted lows', value: d.preempted, opens: true },
  { kind: 'count', label: 'Carb log days', value: d.watched, of: d.days, opens: true },
];
export const VoteLabelsMeaning: Story = {
  args: { data: populated },
  parameters: COLUMN,
  render: ({ data }) => <LowEventsFrame data={data} lines={meaningLines} shape={SHAPE} />,
  play: printed('wearer-rescue-log', '14', meaningLines,
    ['Lows', 'Carbs eaten', 'No carbs', 'Not sure', 'Carbs logged', 'Pre-empted lows', 'Carb log days']),
};

/** (c) Direction: a falling Low count drawn the good way, green as Below 70's
 *  is (the card above), or in neutral ink with its arrow. Both on the rescue
 *  log's 30 days, whose Lows fell. */
const falling = lowEvents('wearer-rescue-log', '30');
const fallingGood: Story['play'] = async (context) => {
  await printed('wearer-rescue-log', '30')!(context);
  await expect(context.canvasElement.querySelector('.ui-delta--favorable')).not.toBeNull();
};
export const VoteDirectionGood: Story = { args: { data: falling }, parameters: COLUMN, play: fallingGood };
export const VoteDirectionNeutral: Story = {
  args: { data: falling },
  parameters: COLUMN,
  render: ({ data }) => {
    const d = data as LowEventsData;
    return <LowEventsCard data={{ ...d, change: d.change && { ...d.change, tone: null } }} />;
  },
  play: async (context) => {
    await printed('wearer-rescue-log', '30')!(context);
    const delta = context.canvasElement.querySelector('.ui-delta')!;
    await expect(delta.className).toBe('ui-delta');
    await expect(delta.textContent).toMatch(/^▼/);
  },
};

/** (d) The carb-logged Lows summed with the Yes answers, as one Carbs count. */
const withYesLines = (store: OverviewStore, window: Window) => (d: LowEventsData): LowEventsLine[] => [
  { kind: 'headline', label: 'Lows', value: d.lows, change: d.change },
  {
    kind: 'count', label: 'Carbs',
    value: sourced(`overview.${store}.low_events.${window}.answers.confirmed_rescue`
      + ` + overview.${store}.low_events.${window}.carb_logged_lows`),
  },
  { kind: 'count', label: 'No', value: d.no },
  { kind: 'count', label: 'Not sure', value: d.notSure },
  { kind: 'headline', label: 'Pre-empted lows', value: d.preempted, opens: true },
  { kind: 'count', label: 'Days watched', value: d.watched, of: d.days, opens: true },
];
export const VoteCarbsWithYes: Story = {
  args: { data: populated },
  parameters: COLUMN,
  render: ({ data }) => (
    <LowEventsFrame data={data} lines={withYesLines('wearer-rescue-log', '14')} shape={SHAPE} />
  ),
  play: printed('wearer-rescue-log', '14', withYesLines('wearer-rescue-log', '14'),
    ['Lows', 'Carbs', 'No', 'Not sure', 'Pre-empted lows', 'Days watched']),
};

/** (e) A partly recorded previous window drawn as counts, under the Lows: its
 *  Low count, and its days with readings of its days. No change. */
const partlyLines = (d: LowEventsData): LowEventsLine[] => {
  const root = 'overview.wearer-focus-maturing.low_events.30.previous';
  return [
    { kind: 'headline', label: 'Lows', value: d.lows, change: d.change },
    { kind: 'count', label: 'Previous', value: sourced(`${root}.lows`) },
    {
      kind: 'count', label: 'Days with readings', value: sourced(`${root}.reading_days`),
      of: sourced(`${root}.data_days`),
    },
    ...lowEventsLines(d).slice(1),
  ];
};
export const VotePartlyCounts: Story = {
  args: { data: partlyRecorded },
  parameters: COLUMN,
  render: ({ data }) => <LowEventsFrame data={data} lines={partlyLines} shape={SHAPE} />,
  play: async ({ canvasElement }) => {
    const card = canvasElement.querySelector('.ui-low-events')!;
    const root = 'overview.wearer-focus-maturing.low_events.30';
    await expect(card.querySelector('.ui-delta')).toBeNull();
    for (const field of ['lows', 'previous.lows', 'previous.reading_days', 'previous.data_days']) {
      await expect(card.querySelector(`[data-source="${root}.${field}"]`)?.textContent)
        .toBe(String(sourced<number>(`${root}.${field}`).value));
    }
  },
};

/** (a) Placement on today's Overview: the card composed into the locked screen
 *  as a mock, the screen itself unchanged but for the row the card joins. In
 *  the summary: on desktop under the metrics, in their column beside the
 *  glucose profile; on the phone after the profile, before the basal estimate.
 *  In the insulin row: on desktop a third card, three across; on the phone
 *  stacked after the Bolus review. Last: after the insulin row, on desktop
 *  half a row as each insulin card is; on the phone the last card. Framed as
 *  the Overview screen's own stories frame it, the app's viewport, so the rail
 *  stays and only the pane, or the phone's page, scrolls. */
type Placement = 'summary' | 'row' | 'last';
const ANCHORS: Record<'phone' | 'desktop', Record<Placement, [string, InsertPosition]>> = {
  phone: {
    summary: ['.ui-overview__profile', 'afterend'],
    row: ['.ui-overview__insulin', 'beforeend'],
    last: ['.ui-overview__insulin', 'afterend'],
  },
  desktop: {
    summary: ['.ui-overview__metrics', 'beforeend'],
    row: ['.ui-overview__insulin', 'beforeend'],
    last: ['.ui-overview__insulin', 'afterend'],
  },
};
function Placed({ layout, at }: { layout: 'phone' | 'desktop'; at: Placement }) {
  const page = useRef<HTMLDivElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const [selector, position] = ANCHORS[layout][at];
    const anchor = page.current!.querySelector<HTMLElement>(selector)!;
    const host = document.createElement('div');
    host.className = 'vote-placement';
    host.style.cssText = at === 'row' ? 'display: grid'
      : layout === 'desktop' && at === 'last'
        ? 'display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; margin-top: 24px'
        : 'display: grid; margin-top: 24px';
    if (layout === 'desktop' && at === 'row') anchor.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
    anchor.insertAdjacentElement(position, host);
    setSlot(host);
    return () => {
      host.remove();
      anchor.style.gridTemplateColumns = '';
    };
  }, [layout, at]);
  // The app's viewport (#app, app.css): its height, and nothing past it, so a
  // visually hidden row deep in the pane cannot lengthen the document and let
  // the rail scroll away.
  return (
    <div ref={page} style={{ height: '100%', position: 'relative', overflow: 'clip' }}>
      <OverviewScreen layout={layout} store="wearer" />
      {slot && createPortal(<LowEventsCard data={populated} />, slot)}
    </div>
  );
}
/** The card is where its placement puts it, and the screen keeps the app's
 *  frame: it is the frame's height, the document no taller, and its pane (or
 *  phone page) scrolls. */
const placed = (where: string, inside = false): Story['play'] => async ({ canvasElement }) => {
  const host = canvasElement.querySelector('.vote-placement')!;
  await expect(host.querySelector('.ui-low-events')).not.toBeNull();
  await expect(inside ? host.parentElement?.matches(where)
    : host.previousElementSibling?.matches(where) || host.parentElement?.matches(where)).toBe(true);
  const screen = canvasElement.querySelector('.ui-overview')!;
  const shot = canvasElement.closest<HTMLElement>('[data-shot]') ?? canvasElement.querySelector<HTMLElement>('[data-shot]')!;
  await expect(Math.round(screen.getBoundingClientRect().height)).toBe(Math.round(shot.getBoundingClientRect().height));
  await expect(document.documentElement.scrollHeight)
    .toBeLessThanOrEqual(Math.max(innerHeight, Math.round(shot.getBoundingClientRect().bottom)));
  const scroller = canvasElement.querySelector<HTMLElement>('[data-scroll="page"]')!;
  await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);
};
// The Overview screen's own story frames (OverviewScreen.stories.tsx FRAMES).
const SCREEN = {
  phone: { frame: { width: 390, height: 844, padding: 0 } },
  desktop: { frame: { width: 1440, height: 900, padding: 0 } },
} as const;
export const VotePlacementSummaryPhone: Story = {
  args: { data: populated }, parameters: SCREEN.phone,
  render: () => <Placed layout="phone" at="summary" />, play: placed('.ui-overview__profile'),
};
export const VotePlacementSummaryDesktop: Story = {
  args: { data: populated }, parameters: SCREEN.desktop,
  render: () => <Placed layout="desktop" at="summary" />, play: placed('.ui-overview__metrics'),
};
export const VotePlacementRowPhone: Story = {
  args: { data: populated }, parameters: SCREEN.phone,
  render: () => <Placed layout="phone" at="row" />, play: placed('.ui-overview__insulin', true),
};
export const VotePlacementRowDesktop: Story = {
  args: { data: populated }, parameters: SCREEN.desktop,
  render: () => <Placed layout="desktop" at="row" />, play: placed('.ui-overview__insulin', true),
};
export const VotePlacementLastPhone: Story = {
  args: { data: populated }, parameters: SCREEN.phone,
  render: () => <Placed layout="phone" at="last" />, play: placed('.ui-overview__insulin'),
};
export const VotePlacementLastDesktop: Story = {
  args: { data: populated }, parameters: SCREEN.desktop,
  render: () => <Placed layout="desktop" at="last" />, play: placed('.ui-overview__insulin'),
};
