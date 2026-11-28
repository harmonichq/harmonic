import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { mealSize, type MealSizeData } from '../../overview-model';
import { formatValue } from '../../provenance.js';
import { MealSizeCard } from './MealSizeCard';

// §4.2 MealSizeCard (ADR 501, #559, #570, #602), each state of the lock's §2.5
// 2026-10-20 amendment a store the generator serves
// (gen_ui_fixtures._require_meal_sizes fails if one stops):
// - Populated: the simulated wearer's 84 days at 90 d, a meal in every size, a
//   few at 60 g+, and At 3 h read from some of each size's meals; phone at 390
//   ("n of N meals" on the line beneath At 3 h), desktop at the Overview's full
//   row (beside its value), and a 320 px phone.
// - A line of one meal: the same wearer's first five days, one meal at 60 g+.
// - A size with no At 3 h: the wearer's first day, whose one meal under 25 g
//   had a later meal within three hours.
// - A size of no meal: the QA showcase, whose meals are all 40 g or more.
// - No data (the unsynced store) and not yet read (the skeleton).
// The Overview's own stories show it on the screen beside the estimates.
const meta = {
  title: 'MealSizeCard',
  component: MealSizeCard,
  parameters: { frame: { width: 390 } },
} satisfies Meta<typeof MealSizeCard>;
export default meta;

type Story = StoryObj<typeof meta>;
const DESKTOP = { frame: { width: 1120 } };

const served = (store: Parameters<typeof mealSize>[0]): MealSizeData => {
  const data = mealSize(store, '90');
  if (!data || data === 'none') throw new Error(`${store} serves no meal sizes`);
  return data;
};
const populated = served('wearer');
const sparse = served('wearer-first-days');
const noAt3h = served('wearer-first-day');
const emptySizes = served('showcase');

/** The least rendered space between two axis labels, so two never read as one. */
const LABEL_SPACE = 12;
/** A served median: signed, with a true minus, or "0". */
const SIGNED = /^([+−]\d+|0)$/;

/** A computed colour (rgb, color(srgb …), oklab …) as 0–255 sRGB, read back
 *  from a one-pixel canvas so every colour syntax resolves the same way. */
function rgb(colour: string): number[] {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  context.fillStyle = colour;
  context.fillRect(0, 0, 1, 1);
  return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}

/** The WCAG contrast of two computed colours. */
function contrast(a: string, b: string) {
  const luminance = (colour: string) => {
    const [r, g, b2] = rgb(colour).map((c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const LINES = ['climb', 'at3h'] as const;

/** A whisker and its dot stand out from the card by at least 3:1, the dot
 *  painted over the whisker (later in the SVG). */
async function marksStandOut(line: Element, card: Element) {
  const surface = getComputedStyle(card).backgroundColor;
  const whisker = line.querySelector('[data-whisker]');
  const dot = line.querySelector('[data-median]');
  if (whisker) await expect(contrast(getComputedStyle(whisker).stroke, surface)).toBeGreaterThanOrEqual(3);
  if (dot) await expect(contrast(getComputedStyle(dot).fill, surface)).toBeGreaterThanOrEqual(3);
  if (whisker && dot) {
    await expect(whisker.compareDocumentPosition(dot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
}

/** The lock's §2.5 2026-10-20 card (#602). It is titled "Climb by meal size"
 *  (#611). Each size's row is two lines, Climb then At 3 h: a dot where the line
 *  has a median, on a whisker only where it read two meals or more, and no other
 *  mark (no Range, no 10–90%, no meal on its own, #570). Each dot stands at its
 *  served median on the axis, its whisker around it. Both signed medians stand in
 *  one right-aligned column, "–" for a line with none, and "n of N meals" follows
 *  At 3 h's only where it read fewer than the size's meals: beside it where wide,
 *  beneath it on a phone. No two axis labels touch. The legend reads Climb,
 *  At 3 h, 25–75%, beside "mg/dL"; no swatch per size, no column caption, no
 *  Peak at. */
const drawn = (data: MealSizeData, layout: 'wide' | 'narrow'): Story['play'] => async ({ canvasElement }) => {
  const card = canvasElement.querySelector('.ui-meal-size')!;
  await expect(card.querySelector('h2')?.textContent).toBe('Climb by meal size');
  await expect(canvasElement.querySelector(`.ui-meal-size__body--${layout}`)).not.toBeNull();
  const rows = [...canvasElement.querySelectorAll('[role="row"]')].filter((row) => row.querySelector('[role="rowheader"]'));
  await expect(rows.length).toBe(data.rows.length);
  const rights: number[] = [];
  for (const [i, row] of data.rows.entries()) {
    const plot = canvasElement.querySelector(`[data-size="${i}"]`)!;
    await expect([...plot.querySelectorAll('[data-line]')].map((line) => line.getAttribute('data-line'))).toEqual([...LINES]);
    const [climbY, at3hY] = LINES.map((name) => plot.querySelector(`[data-line="${name}"]`)!.getBoundingClientRect().top);
    if (row.climb.median && row.at3h.median) await expect(at3hY).toBeGreaterThan(climbY);
    for (const name of LINES) {
      const line = plot.querySelector(`[data-line="${name}"]`)!;
      await expect(line.querySelectorAll('circle').length).toBe(row[name].median ? 1 : 0);
      await expect(line.querySelectorAll('[data-whisker]').length).toBe(row[name].whisker ? 1 : 0);
      await expect(line.querySelectorAll('*').length).toBe((row[name].median ? 1 : 0) + (row[name].whisker ? 1 : 0));
      await marksStandOut(line, card);
      const dot = line.querySelector('circle')?.getBoundingClientRect();
      const whisker = line.querySelector('[data-whisker]')?.getBoundingClientRect();
      if (dot && whisker) {
        const centre = (dot.left + dot.right) / 2;
        await expect(centre).toBeGreaterThanOrEqual(whisker.left - 1);
        await expect(centre).toBeLessThanOrEqual(whisker.right + 1);
      }
    }
    const values = [...rows[i].querySelectorAll('.ui-meal-size__value')];
    await expect(values.map((value) => value.textContent)).toEqual(LINES.map((name) => {
      const median = row[name].median;
      return median ? formatValue(median.value, median.format) : '–';
    }));
    for (const value of values) {
      if (value.textContent !== '–') await expect(value.textContent).toMatch(SIGNED);
      rights.push(Math.round(value.getBoundingClientRect().right));
    }
    const of = rows[i].querySelector('.ui-meal-size__of');
    await expect(of?.textContent ?? null)
      .toBe(row.at3hMeals ? `${row.at3hMeals.value} of ${row.meals.value} meals` : null);
    if (of) {
      const [value, after] = [values[1].getBoundingClientRect(), of.getBoundingClientRect()];
      if (layout === 'wide') {
        await expect(after.left).toBeGreaterThanOrEqual(value.right);
        await expect(Math.abs((after.top + after.bottom) / 2 - (value.top + value.bottom) / 2)).toBeLessThanOrEqual(4);
      } else {
        await expect(after.top).toBeGreaterThanOrEqual(value.bottom - 4);
        await expect(Math.round(after.right)).toBeLessThanOrEqual(Math.round(card.getBoundingClientRect().right));
      }
    }
  }
  await expect(new Set(rights).size).toBe(1);
  const labels = [...canvasElement.querySelectorAll<SVGTextElement>('.ui-chart__tick')]
    .map((label) => label.getBoundingClientRect());
  for (let i = 1; i < labels.length; i += 1) {
    await expect(labels[i].left - labels[i - 1].right).toBeGreaterThanOrEqual(LABEL_SPACE);
  }
  await expect([...card.querySelectorAll('.ui-chart__key')].map((key) => key.textContent))
    .toEqual(['Climb', `At ${data.hours.value} h`, '25–75%']);
  await expect(card.querySelector('.ui-meal-size__foot .ui-chart__caption')?.textContent).toBe('mg/dL');
  await expect(card.querySelectorAll('[data-range], .ui-meal-size__swatch, .ui-caption').length).toBe(0);
  await expect(card.textContent).not.toMatch(/Peak at|min\b|Range|10–90/);
};

export const Populated: Story = { args: { data: populated }, play: drawn(populated, 'narrow') };
export const PopulatedDesktop: Story = { args: { data: populated }, parameters: DESKTOP, play: drawn(populated, 'wide') };
export const Narrow: Story = {
  args: { data: populated }, parameters: { frame: { width: 320 } }, play: drawn(populated, 'narrow'),
};

/** A line of one meal: the one meal at 60 g+ is a dot on each line and no
 *  whisker, and its count reads "1 meal". */
export const Sparse: Story = {
  args: { data: sparse },
  play: async (context) => {
    await drawn(sparse, 'narrow')!(context);
    const last = sparse.rows.length - 1;
    await expect(sparse.rows[last].meals.value).toBe(1);
    const plot = context.canvasElement.querySelector(`[data-size="${last}"]`)!;
    await expect(plot.querySelectorAll('circle').length).toBe(2);
    await expect(plot.querySelectorAll('[data-whisker]').length).toBe(0);
    const count = context.canvasElement.querySelector(`[data-source="${sparse.rows[last].meals.source}"]`);
    await expect(count?.parentElement?.textContent).toBe('1 meal');
  },
};
export const SparseDesktop: Story = { args: { data: sparse }, parameters: DESKTOP, play: drawn(sparse, 'wide') };

/** A size whose every meal had a later meal within three hours keeps its Climb
 *  line and shows "–" for At 3 h, with no "n of N meals". */
const noLanding = (layout: 'wide' | 'narrow'): Story['play'] => async (context) => {
  await drawn(noAt3h, layout)!(context);
  const index = noAt3h.rows.findIndex((row) => row.climb.median && !row.at3h.median);
  await expect(index).toBeGreaterThanOrEqual(0);
  const plot = context.canvasElement.querySelector(`[data-size="${index}"]`)!;
  await expect(plot.querySelectorAll('[data-line="climb"] circle').length).toBe(1);
  await expect(plot.querySelectorAll('[data-line="at3h"] *').length).toBe(0);
  const rows = [...context.canvasElement.querySelectorAll('[role="row"]')].filter((row) => row.querySelector('[role="rowheader"]'));
  await expect([...rows[index].querySelectorAll('.ui-meal-size__value')].map((cell) => cell.textContent!.charAt(0)))
    .toEqual(['+', '–']);
  await expect(rows[index].querySelector('.ui-meal-size__of')).toBeNull();
};
export const NoAt3h: Story = { name: 'No At 3 h', args: { data: noAt3h }, play: noLanding('narrow') };
export const NoAt3hDesktop: Story = {
  name: 'No At 3 h Desktop', args: { data: noAt3h }, parameters: DESKTOP, play: noLanding('wide'),
};

/** A size with no meal keeps its row: its label, no mark, and "–" for each value. */
const noMeal = (layout: 'wide' | 'narrow'): Story['play'] => async (context) => {
  await drawn(emptySizes, layout)!(context);
  const empty = emptySizes.rows.findIndex((row) => row.meals.value === 0);
  await expect(empty).toBeGreaterThanOrEqual(0);
  await expect(context.canvasElement.querySelectorAll(`[data-size="${empty}"] [data-line] *`).length).toBe(0);
  const rows = [...context.canvasElement.querySelectorAll('[role="row"]')].filter((row) => row.querySelector('[role="rowheader"]'));
  await expect([...rows[empty].querySelectorAll('.ui-meal-size__value')].map((cell) => cell.textContent)).toEqual(['–', '–']);
};
export const EmptySizes: Story = { args: { data: emptySizes }, play: noMeal('narrow') };
export const EmptySizesDesktop: Story = { args: { data: emptySizes }, parameters: DESKTOP, play: noMeal('wide') };

const titled = (text: string | null, busy: boolean): Story['play'] => async ({ canvasElement }) => {
  const card = canvasElement.querySelector('.ui-meal-size')!;
  await expect(card.querySelector('h2')?.textContent).toBe('Climb by meal size');
  await expect(card.querySelector('.ui-scard__none')?.textContent ?? null).toBe(text);
  await expect(card.getAttribute('aria-busy')).toBe(busy ? 'true' : null);
  await expect(card.querySelectorAll('svg').length).toBe(0);
};
export const NoData: Story = { args: { data: mealSize('wearer-unsynced', '90') }, play: titled('No data', false) };
export const NoDataDesktop: Story = { ...NoData, parameters: DESKTOP };
export const Loading: Story = { args: { data: null }, play: titled(null, true) };
export const LoadingDesktop: Story = { ...Loading, parameters: DESKTOP };
