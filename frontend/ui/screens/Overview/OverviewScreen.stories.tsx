import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { expectDirections } from '../../direction-check';
import { expectHoursApart } from '../../hours-check';
import { expectTabBarEnds } from '../../tabbar-check';
import { expectAtPaneTop, expectHeaderEmpty } from '../../title-check';
import { OverviewScreen, type OverviewScreenProps } from './OverviewScreen';

// The Overview screen in each state §1.3 lists, at phone (390) and desktop
// (1440), every value the simulated wearer's served answer:
// - Default: 14 d selected, its changes against the 14 days before it; 30 d
//   selected against the 30 days before; 90 d selected, whose previous 90 days
//   the 84-day history does not reach: the span alone, no changes.
// - No data: the unsynced store, which serves every metric as null.
// - Loading, and Unavailable; Stale, the last answers under Unavailable.
// - Tablet: the default at 768, 820, 1024 and 1180 px, desktop's structure,
//   the profile's five hours apart; and at 1119, 1120 and 1280 px, the
//   edges and the laptop of the insulin row's two shapes.
// Plays per size: choosing 30 d shows that window's metrics, profile, basal
// estimate, Meal size, Low events and insulin cards; each window's date line
// and changes name the period before it, or none; and the page scrolls as one,
// the summary first, the basal estimate below (ADR 523), then the Meal size
// card (ADR 501), then the Low events card (ADR 692), the Insulin summary and
// the Bolus review (ADR 634). On desktop the basal estimate and Meal size each
// span a row of its own, both rows one height, and the insulin row follows
// them, the Low events card first: from a 968 px body (a 1120 px viewport)
// three across, one height, as tall as the tallest one's content; narrower, the
// Low events card across the row at its own content's height, above the two
// insulin cards, one height with each other. On the phone they keep their
// proportions, in that order (§2.5, 2026-10-20 #564; 2026-10-26 #634;
// 2026-12-10 #692). At 90 d the basal card marks the slots the engine stages a
// move for.
const meta: Meta<typeof OverviewScreen> = {
  title: 'Screens/Overview',
  component: OverviewScreen,
};
export default meta;

type Story = StoryObj<typeof OverviewScreen>;

const FRAMES = {
  phone: { width: 390, height: 844, padding: 0 },
  desktop: { width: 1440, height: 900, padding: 0 },
} as const;

const story = (layout: 'phone' | 'desktop', args: Omit<OverviewScreenProps, 'layout'>): Story => ({
  args: { ...args, layout },
  parameters: { frame: FRAMES[layout] },
});

/** The window's date line, and its changes, compare with the period before it
 *  when that period has data, and otherwise show the span alone. */
const comparesWith = (window: '14' | '30' | '90', previous: boolean): Story['play'] => async ({ canvasElement }) => {
  const line = canvasElement.querySelector('.ui-overview__period')!;
  await expect(line.querySelector(`[data-source="outcomes.${window}.span_start"]`)).not.toBeNull();
  await expect(line.textContent!.includes('vs previous')).toBe(previous);
  const changes = canvasElement.querySelectorAll(`[data-source*="outcomes.${window}.previous.metrics."]`);
  await expect(changes.length > 0).toBe(previous);
  // Every metric's change is green or red by the way it moved (§2.5, 2026-10-19).
  await expect((await expectDirections(canvasElement, '.ui-metric', '.ui-metric__label')).length)
    .toBe(previous ? 6 : 0);
};

// The tab bar ends the screen: 64 px above the device's inset (§2.5, 2026-10-19).
// The nav's selected Overview names the screen, so its header draws nothing and
// the window switch starts the page (§2.5, 2026-10-20).
export const DefaultPhone: Story = {
  ...story('phone', { store: 'wearer' }),
  play: async (context) => {
    await comparesWith('14', true)!(context);
    await expectTabBarEnds(context.canvasElement);
    await expectHeaderEmpty(context.canvasElement, 'Overview');
  },
};
export const DefaultDesktop: Story = {
  ...story('desktop', { store: 'wearer' }),
  play: async (context) => {
    await comparesWith('14', true)!(context);
    await expectHeaderEmpty(context.canvasElement, 'Overview');
    await expectAtPaneTop(context.canvasElement.querySelector<HTMLElement>('.ui-overview__body')!);
  },
};
/** How tall a card's own content is: its last child's foot and the card's
 *  bottom padding, whatever height the grid stretched it to. */
const contentHeight = (card: Element) =>
  [...card.children].at(-1)!.getBoundingClientRect().bottom - card.getBoundingClientRect().top + 16;

/** The insulin row's shape (§2.5 2026-12-10 #692, ADR 692): the Low events card
 *  first, then the Insulin summary and the Bolus review, `three` side by side,
 *  one top, one width and one height, the row no taller than the tallest one's
 *  content; or `spanning`, the Low events card across the row at its own
 *  content's height, above the two insulin cards side by side, one height with
 *  each other. No title, row label, value or header in the row on more than
 *  one line; the screen the frame's height, the document no taller, and the
 *  pane the one scroller. */
type Row = 'three' | 'spanning';
const row = (shape: Row): Story['play'] => async ({ canvasElement }) => {
  // Measured with the app's own font loaded, never its wider fallback.
  await document.fonts.ready;
  const insulin = canvasElement.querySelector('.ui-overview__insulin')!;
  const cards = [...insulin.children];
  await expect(cards.map((card) => card.className)).toEqual([
    'ui-scard ui-low-events', 'ui-scard ui-insulin-summary', 'ui-scard ui-bolus-review']);
  const [card, summary, review] = cards.map((child) => child.getBoundingClientRect());
  if (shape === 'three') {
    await expect([summary.top, review.top].map(Math.round)).toEqual([Math.round(card.top), Math.round(card.top)]);
    await expect(card.right).toBeLessThan(summary.left);
    await expect(summary.right).toBeLessThan(review.left);
    for (const box of [summary, review]) {
      await expect(Math.abs(box.width - card.width)).toBeLessThan(0.5);
      await expect(Math.abs(box.height - card.height)).toBeLessThan(0.5);
    }
    await expect(card.height).toBeLessThanOrEqual(Math.max(...cards.map(contentHeight)) + 0.5);
  } else {
    await expect(card.bottom).toBeLessThan(summary.top);
    await expect(Math.round(summary.top)).toBe(Math.round(review.top));
    await expect(review.left).toBeGreaterThan(summary.right);
    await expect(Math.round(card.width)).toBe(Math.round(review.right - summary.left));
    await expect(Math.abs(card.height - contentHeight(cards[0]))).toBeLessThan(0.5);
    await expect(Math.abs(summary.width - review.width)).toBeLessThan(0.5);
    await expect(Math.abs(summary.height - review.height)).toBeLessThan(0.5);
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
  const texts = [...insulin.querySelectorAll('h2, [role="rowheader"], [role="columnheader"], [role="cell"]')]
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

/** The default on desktop's structure at `width` × `height`, with the row's shape. */
const framed = (width: number, height: number, shape: Row, play?: Story['play']): Story => ({
  ...story('desktop', { store: 'wearer' }),
  parameters: { frame: { width, height, padding: 0 } },
  play: async (context) => {
    await document.fonts.ready;
    await play?.(context);
    await row(shape)!(context);
  },
});
// A tablet draws desktop's structure, the metrics beside the profile, and
// the profile draws all five of its hours apart from 768 px up (#650).
const tablet = (width: number, shape: Row): Story => framed(width, 1024, shape, async ({ canvasElement }) => {
  const metrics = canvasElement.querySelector('.ui-overview__metrics')!.getBoundingClientRect();
  const profile = canvasElement.querySelector('.ui-profile')!.getBoundingClientRect();
  await expect(profile.left).toBeGreaterThan(metrics.right);
  await expect(profile.top).toBeLessThan(metrics.bottom);
  await expect(await expectHoursApart(canvasElement)).toHaveLength(5);
});
export const Tablet768 = tablet(768, 'spanning');
export const Tablet820 = tablet(820, 'spanning');
export const Tablet1180 = tablet(1180, 'three');
export const Tablet1024 = framed(1024, 768, 'spanning');
// A story frame draws no scrollbar gutter, so Edge1120 pins the 968 px body a 1120 px viewport gives with
// overlay scrollbars; with a classic scrollbar the app switches about 15 px later (ADR 692, the row).
export const Edge1120 = framed(1120, 900, 'three');
export const Edge1119 = framed(1119, 900, 'spanning');
export const Laptop1280 = framed(1280, 720, 'three');
export const Window30Phone: Story = { ...story('phone', { store: 'wearer', window: '30' }), play: comparesWith('30', true) };
export const Window30Desktop: Story = {
  ...story('desktop', { store: 'wearer', window: '30' }), play: comparesWith('30', true),
};
export const Window90Phone: Story = { ...story('phone', { store: 'wearer', window: '90' }), play: comparesWith('90', false) };
export const Window90Desktop: Story = {
  ...story('desktop', { store: 'wearer', window: '90' }), play: comparesWith('90', false),
};
/** No readings: every card says No data, the basal estimate, Meal size, Low events and the two insulin cards. */
const noData: Story['play'] = async ({ canvasElement }) => {
  const cards = [...canvasElement.querySelectorAll('.ui-overview__estimates > .ui-scard, .ui-overview__insulin > .ui-scard')];
  await expect(cards.map((card) => card.querySelector('.ui-scard__none')?.textContent))
    .toEqual(['No data', 'No data', 'No data', 'No data', 'No data']);
};
export const NoDataPhone: Story = { ...story('phone', { store: 'wearer-unsynced' }), play: noData };
export const NoDataDesktop: Story = { ...story('desktop', { store: 'wearer-unsynced' }), play: noData };
export const LoadingPhone = story('phone', { store: 'wearer', state: 'loading' });
export const LoadingDesktop = story('desktop', { store: 'wearer', state: 'loading' });
export const UnavailablePhone = story('phone', { store: 'wearer', state: 'unavailable' });
export const UnavailableDesktop = story('desktop', { store: 'wearer', state: 'unavailable' });
// Stale (§2.5, 2026-10-14): the last answers, kept on screen under Unavailable
// and Retry, when reading them again failed.
// The Meal size card keeps drawing its last answer, as every card does, the
// Low events card among them (#692).
const stale: Story['play'] = async ({ canvasElement }) => {
  await expect(canvasElement.querySelector('[data-source^="overview.wearer.meal_size.14."]')).not.toBeNull();
  await expect(canvasElement.querySelectorAll('.ui-meal-size [data-whisker]').length).toBeGreaterThan(0);
  await expect(canvasElement.querySelector('.ui-low-events [data-source^="overview.wearer.low_events.14."]'))
    .not.toBeNull();
};
export const StalePhone: Story = { ...story('phone', { store: 'wearer', state: 'stale' }), play: stale };
export const StaleDesktop: Story = { ...story('desktop', { store: 'wearer', state: 'stale' }), play: stale };

/** The page scrolls as one: the summary fills the first screen (the profile
 *  ends inside it), the basal estimate, Meal size and the insulin cards follow,
 *  and scrolled to the end the last of them, the Bolus review, is in view. */
const scrolled: Story['play'] = async ({ canvasElement }) => {
  await document.fonts.ready;
  const page = canvasElement.querySelector<HTMLElement>('[data-scroll="page"]')!;
  const top = page.getBoundingClientRect();
  const profile = canvasElement.querySelector('.ui-overview__profile')!.getBoundingClientRect();
  await expect(profile.bottom).toBeLessThanOrEqual(top.bottom);
  page.scrollTop = page.scrollHeight;
  await new Promise(requestAnimationFrame);
  const cards = canvasElement.querySelectorAll('.ui-scard');
  await expect(cards[cards.length - 1].classList.contains('ui-bolus-review')).toBe(true);
  const card = cards[cards.length - 1].getBoundingClientRect();
  await expect(card.top).toBeGreaterThanOrEqual(top.top);
  await expect(card.bottom).toBeLessThanOrEqual(top.bottom);
};

export const ScrolledPhone: Story = { ...story('phone', { store: 'wearer' }), play: scrolled };
export const ScrolledDesktop: Story = { ...story('desktop', { store: 'wearer' }), play: scrolled };

/** On desktop the basal estimate spans the first row of the cards and the Meal
 *  size card the second, so no row is half empty, and both are one height,
 *  which the basal estimate sets: the Meal size card's content fits inside it
 *  (#559; §2.5, 2026-10-20 #564). The Low events card and the insulin cards
 *  share the row after them, at 1440 three side by side, one height with each
 *  other and as tall as the tallest one's content, so it stretches neither
 *  them nor the rows above (§2.5, 2026-10-26 #634; 2026-12-10 #692). */
const oneHeight: Story['play'] = async ({ canvasElement }) => {
  await document.fonts.ready;
  const grid = canvasElement.querySelector('.ui-overview__estimates')!;
  const cards = [...grid.querySelectorAll(':scope > .ui-scard')];
  await expect(cards.map((card) => card.classList.contains('ui-meal-size'))).toEqual([false, true]);
  const [basal, meals] = cards.map((card) => card.getBoundingClientRect());
  for (const card of [basal, meals]) {
    await expect(Math.abs(card.width - grid.getBoundingClientRect().width)).toBeLessThan(0.5);
  }
  await expect(meals.top).toBeGreaterThan(basal.bottom);
  await expect(Math.abs(basal.height - meals.height)).toBeLessThan(0.5);
  await expect(contentHeight(cards[1])).toBeLessThanOrEqual(contentHeight(cards[0]) + 0.5);
  const insulin = [...canvasElement.querySelectorAll('.ui-overview__insulin > .ui-scard')];
  await expect(insulin.map((card) => card.className)).toEqual([
    'ui-scard ui-low-events', 'ui-scard ui-insulin-summary', 'ui-scard ui-bolus-review']);
  const [low, summary, review] = insulin.map((card) => card.getBoundingClientRect());
  await expect(low.top).toBeGreaterThan(meals.bottom);
  for (const box of [summary, review]) {
    await expect(Math.abs(box.top - low.top)).toBeLessThan(0.5);
    await expect(Math.abs(box.width - low.width)).toBeLessThan(0.5);
    await expect(Math.abs(box.height - low.height)).toBeLessThan(0.5);
  }
  await expect(summary.left).toBeGreaterThan(low.right);
  await expect(review.left).toBeGreaterThan(summary.right);
  await expect(low.height).toBeLessThanOrEqual(Math.max(...insulin.map(contentHeight)) + 0.5);
};
/** #559: on the phone the Meal size card keeps the basal estimate's proportions;
 *  the Low events card, the Insulin summary and the Bolus review follow it, in
 *  that order, each card under the one before (#634, #692). */
const inProportion: Story['play'] = async ({ canvasElement }) => {
  await document.fonts.ready;
  const [basal, meals] = [...canvasElement.querySelectorAll('.ui-overview__estimates > .ui-scard')];
  await expect(meals.getBoundingClientRect().height).toBeLessThanOrEqual(basal.getBoundingClientRect().height * 1.4);
  const cards = [...canvasElement.querySelectorAll('.ui-scard')];
  await expect(cards.slice(1).map((card) => card.className)).toEqual([
    'ui-scard ui-meal-size', 'ui-scard ui-low-events', 'ui-scard ui-insulin-summary', 'ui-scard ui-bolus-review']);
  const boxes = cards.map((card) => card.getBoundingClientRect());
  for (let i = 1; i < boxes.length; i += 1) {
    await expect(boxes[i].top).toBeGreaterThan(boxes[i - 1].bottom);
    await expect(Math.abs(boxes[i].width - boxes[0].width)).toBeLessThan(0.5);
  }
};
export const EstimatesDesktop: Story = {
  ...story('desktop', { store: 'wearer' }),
  play: async (context) => {
    await oneHeight!(context);
    await row('three')!(context);
  },
};
export const EstimatesPhone: Story = { ...story('phone', { store: 'wearer' }), play: inProportion };

/** Choosing 30 d shows that window's metrics, glucose profile, basal estimate, Meal size, Low events and insulin
 *  cards. */
const choose30: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const at = (path: string) => canvasElement.querySelector(`[data-source^="${path}"]`);
  // The basal estimate prints no served value, so its drawing is compared:
  // the 14 and 30 d windows serve different estimates.
  const basal = () => canvasElement.querySelector('.ui-overview__estimates > .ui-scard:not(.ui-meal-size)')!.innerHTML;
  const basal14 = basal();
  await expect(at('overview.wearer.time_of_day.14.')).not.toBeNull();
  await expect(at('overview.wearer.meal_size.14.')).not.toBeNull();
  await expect(at('overview.wearer.insulin.14.')).not.toBeNull();
  await expect(at('overview.wearer.low_events.14.')).not.toBeNull();
  await userEvent.click(canvas.getByRole('button', { name: '30 d' }));
  await expect(canvas.getByRole('button', { name: '30 d' })).toHaveAttribute('aria-pressed', 'true');
  await expect(canvasElement.querySelector('[data-source="outcomes.30.metrics.tir"]')).not.toBeNull();
  await expect(at('overview.wearer.time_of_day.30.')).not.toBeNull();
  await expect(at('overview.wearer.time_of_day.14.')).toBeNull();
  const basalCard = canvasElement.querySelector('.ui-overview__estimates > .ui-scard:not(.ui-meal-size)')!;
  await expect(basalCard.getAttribute('aria-busy')).toBeNull();
  await expect(basal()).not.toBe(basal14);
  // The Meal size card follows the window, as the basal estimate does (#565).
  await expect(at('overview.wearer.meal_size.30.')).not.toBeNull();
  await expect(at('overview.wearer.meal_size.14.')).toBeNull();
  // The insulin cards follow it too (#634).
  await expect(at('overview.wearer.insulin.30.')).not.toBeNull();
  await expect(at('overview.wearer.insulin.14.')).toBeNull();
  // And the Low events card (#692).
  await expect(at('overview.wearer.low_events.30.')).not.toBeNull();
  await expect(at('overview.wearer.low_events.14.')).toBeNull();
};

export const ChooseWindowPhone: Story = { ...story('phone', { store: 'wearer' }), play: choose30 };
export const ChooseWindowDesktop: Story = { ...story('desktop', { store: 'wearer' }), play: choose30 };
