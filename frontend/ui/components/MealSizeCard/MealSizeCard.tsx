// MealSizeCard (§4.2, §2.5 2026-10-20 #602, ADR 501, ADR 602): how far glucose
// climbs after meals of each size, on the Overview below the basal estimate,
// its height on desktop. It reads the window the Overview's switch shows, as
// the estimates do, and like them never repeats it: the title is "Climb by
// meal size" (#611) in their strong title style.
//
// Each size (under 25 g, 25–39, 40–59, 60 g+) is one row of two lines on one
// shared mg/dL axis: Climb, then At 3 h beneath it. Each line is its served
// median as a dot on a thin capped whisker from its served 25th to its 75th
// percentile, Climb's grey and At 3 h's in the estimate blue. Every mark is a
// position on the axis; nothing is drawn as a length, and no meal on its own
// (#570). A line read from one meal is its dot alone.
//
// The row starts with the size's bounds over its meal count. After the plot the
// two signed medians ("+24", "−6") stand in one right-aligned column, each on
// its line. Where At 3 h was read from fewer than the size's meals (those no
// later meal followed within three hours), "n of N meals" follows its value:
// beside it where the card is wide, on the line beneath on a phone. Beneath the
// rows the axis, then "mg/dL" and the legend, glyph and word: Climb, At 3 h,
// 25–75%. A size with no meal shows "–" for each value, and one with no At 3 h
// "–" for that. Every number is served; the card computes nothing. A window the
// engine counts no meal in says "No data"; one not read yet is the card's
// skeleton. Nothing to act on.
import type { CSSProperties } from 'react';
import { Num } from '../../Num';
import { useWidth } from '../../measure';
import type { MealSizeData, MealSizeLine, MealSizeRow } from '../../overview-model';
import { ChartLegend } from '../Chart/ChartLegend';
import { labelledTicks, niceTicks } from '../Chart/scale';
import '../../shared.css';
import '../Chart/Chart.css';
import '../SettingCard/SettingCard.css';
import './MealSizeCard.css';

/** The card's width from which "n of N meals" stands beside its value. */
const WIDE = 520;
/** One line's height, and the room above and beneath a size's two lines. */
const LINE = 20;
const GAP = 2;
/** A median's dot, and half a whisker's cap. */
const DOT = 3.5;
const CAP = 3;
/** The room either side of the axis, so a dot or a cap at an end never clips. */
const PAD = 4;
const TICK_CHAR = 6.6;  // an 11 px Inter tick character, generously

type Scale = { values: number[]; first: number; last: number };

/** A tick with its sign: "+50", "−50", "0". */
const signed = (value: number) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0');

/** "<25 g", "25–39 g" or "60 g+", each bound the served field it is: one
 *  span, so a flex label never spaces its pieces apart. */
function SizeLabel({ row }: { row: MealSizeRow }) {
  if (!row.from) return <span>&lt;<Num value={row.to!} /> g</span>;
  if (!row.to) return <span><Num value={row.from} /> g+</span>;
  return <span><Num value={row.from} />–<Num value={row.last!} /> g</span>;
}

/** "meal" for one, "meals" otherwise. */
const meals = (count: number) => (count === 1 ? 'meal' : 'meals');

/** A line's served median, or "–" for a line read from no meal. */
const Median = ({ line }: { line: MealSizeLine }) => (line.median ? <Num value={line.median} /> : <>–</>);

/** One size's two lines, over the axis's grid lines: each its 25–75% a thin
 *  capped whisker and its median a dot on top, in the line's colour.
 *  It carries no text, so it is hidden, and the axis beneath, which carries
 *  the ticks, is the one group named Meal size. A whisker is drawn only and
 *  has no text equivalent (#582); the table holds both medians. */
function Plot({ row, scale, index }: { row: MealSizeRow; scale: Scale; index: number }) {
  const [box, width] = useWidth<HTMLDivElement>();
  const x = (value: number) => PAD + (width - 2 * PAD) * ((value - scale.first) / (scale.last - scale.first));
  const height = 2 * (LINE + GAP);
  const lines = [['climb', row.climb], ['at3h', row.at3h]] as const;
  return (
    <div ref={box} className="ui-meal-size__plot" data-size={index}>
      {width > 0 && (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="ui-chart__svg"
          aria-hidden="true">
          {scale.values.map((value) => (
            <line key={value} x1={x(value)} x2={x(value)} y1={0} y2={height}
              className={value === 0 ? 'ui-chart__zero' : 'ui-chart__grid'} />
          ))}
          {lines.map(([name, line], i) => {
            const y = GAP + LINE / 2 + i * LINE;
            return (
              <g key={name} data-line={name} className={`ui-meal-size__${name}`}>
                {line.whisker && (
                  <path data-whisker="" className="ui-chart__whisker"
                    d={`M${x(line.whisker[0])},${y - CAP} V${y + CAP} M${x(line.whisker[0])},${y} H${x(line.whisker[1])} M${x(line.whisker[1])},${y - CAP} V${y + CAP}`} />
                )}
                {line.median && (
                  <circle data-median="" cx={x(line.median.value)} cy={y} r={DOT} className="ui-chart__point" />
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

/** The shared axis beneath the rows: its signed ticks, a label left out
 *  where it would touch its neighbour. */
function Axis({ scale }: { scale: Scale }) {
  const [box, width] = useWidth<HTMLDivElement>();
  const x = (value: number) => PAD + (width - 2 * PAD) * ((value - scale.first) / (scale.last - scale.first));
  const lastIndex = scale.values.length - 1;
  const labelled = labelledTicks(scale.values.map((value, i) => {
    const at = x(value);
    const span = signed(value).length * TICK_CHAR;
    return i === 0 ? [at, at + span] : i === lastIndex ? [at - span, at] : [at - span / 2, at + span / 2];
  }));
  return (
    <div ref={box} className="ui-meal-size__axis">
      {width > 0 && (
        <svg width={width} height={18} viewBox={`0 0 ${width} 18`} className="ui-chart__svg"
          role="group" aria-label="Meal size">
          <g data-axis="">
            {scale.values.map((value, i) => labelled.has(i) && (
              <text key={value} x={x(value)} y={13} className="ui-chart__tick"
                textAnchor={i === 0 ? 'start' : i === lastIndex ? 'end' : 'middle'}>{signed(value)}</text>
            ))}
          </g>
        </svg>
      )}
    </div>
  );
}

/** One size: its bounds over its meal count, its plot, then its two medians,
 *  Climb's on the first line and At 3 h's on the second with "n of N meals"
 *  after it where it read fewer than the size's meals. */
function Size({ row, scale, index }: { row: MealSizeRow; scale: Scale; index: number }) {
  return (
    <div role="row" className="ui-meal-size__row" style={{ '--ui-row': 3 * index + 1 } as CSSProperties}>
      <div role="rowheader" className="ui-meal-size__size">
        <span className="ui-meal-size__label"><SizeLabel row={row} /></span>
        <span className="ui-meal-size__count"><Num value={row.meals} /> {meals(row.meals.value)}</span>
      </div>
      <div role="cell" className="ui-meal-size__plot-cell"><Plot row={row} scale={scale} index={index} /></div>
      <div role="cell" className="ui-meal-size__value ui-meal-size__value--climb"><Median line={row.climb} /></div>
      <div role="cell" className="ui-meal-size__at">
        <span className="ui-meal-size__value ui-meal-size__value--at3h"><Median line={row.at3h} /></span>
        {row.at3hMeals && (
          <span className="ui-meal-size__of">
            <span className="ui-meal-size__of-n"><Num value={row.at3hMeals} /></span> of <Num value={row.meals} /> {meals(row.meals.value)}
          </span>
        )}
      </div>
    </div>
  );
}

const Legend = ({ hours }: { hours: MealSizeData['hours'] }) => (
  <div className="ui-meal-size__foot">
    <span className="ui-chart__caption" data-axis="">mg/dL</span>
    <ChartLegend keys={[
      { label: 'Climb', swatch: 'dot', tone: 'ui-meal-size__climb' },
      { label: <span>At <Num value={hours} /> h</span>, swatch: 'dot', tone: 'ui-meal-size__at3h' },
      { label: '25–75%', swatch: 'whisker', scale: true },
    ]} />
  </div>
);

function MealSizeBody({ data }: { data: MealSizeData }) {
  const [box, width] = useWidth<HTMLDivElement>();
  // The axis covers 0 and every mark drawn: each line's median and its whisker's ends (ADR 602).
  const marks = data.rows.flatMap((row) => [row.climb, row.at3h])
    .flatMap((line) => [...(line.median ? [line.median.value] : []), ...(line.whisker ?? [])]);
  const wide = width >= WIDE;
  const ticks = niceTicks(Math.min(0, ...marks), Math.max(0, ...marks), 8);
  const scale = { values: ticks.values, first: ticks.values[0], last: ticks.values[ticks.values.length - 1] };
  return (
    <div ref={box} className={`ui-meal-size__body ui-meal-size__body--${wide ? 'wide' : 'narrow'}`}>
      <div role="table" className="ui-meal-size__grid">
        <div role="row" className="ui-sr">
          <span role="columnheader" />
          <span role="columnheader" />
          <span role="columnheader">Climb</span>
          <span role="columnheader">At <Num value={data.hours} /> h</span>
        </div>
        {data.rows.map((row, i) => <Size key={i} row={row} scale={scale} index={i} />)}
        <div className="ui-meal-size__axis-cell" style={{ '--ui-row': 3 * data.rows.length + 1 } as CSSProperties}>
          <Axis scale={scale} />
        </div>
      </div>
      <Legend hours={data.hours} />
    </div>
  );
}

export function MealSizeCard({ data }: { data: MealSizeData | 'none' | null }) {
  const title = (
    <h2 className="ui-scard__title ui-scard__heading">
      Climb by meal size
    </h2>
  );
  if (data === null) {
    return (
      <section className="ui-scard ui-meal-size" aria-busy="true">
        {title}
        <span className="ui-skeleton ui-scard__skeleton" aria-hidden="true" />
      </section>
    );
  }
  if (data === 'none') {
    return <section className="ui-scard ui-meal-size">{title}<p className="ui-scard__none">No data</p></section>;
  }
  return (
    <section className="ui-scard ui-meal-size">
      {title}
      <MealSizeBody data={data} />
    </section>
  );
}
