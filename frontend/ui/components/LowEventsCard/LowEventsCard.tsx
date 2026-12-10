// LowEventsCard (§4.2 entry 31, §2.5 2026-12-10, ADR 692): the selected
// window's Lows and how they were answered, read from
// `/api/explore/low-events?days=N`, counts only. Titled "Low events". Two
// blocks, each a headline row: Lows, with its change against the previous
// window and beneath it Carbs eaten (the Yes answers and the Carb log's Lows,
// one count), No carbs and Not sure; and Pre-empted lows, a count of its own,
// never among the Lows. The change is a Delta, fewer Lows the good way, drawn
// only against a previous window whose every day holds readings. No rate, no
// percentage and no remainder of Lows with no record: a Low nobody answered is
// unknown, and the card names nothing for it. Where the Carb log watched no
// day of the window, every count it feeds prints "–", never a 0. Like the
// other Overview cards it never prints its window. A window with no reading
// says "No data"; one not read yet is its skeleton, in its own rows' shape.
// Nothing to act on.
import { Fragment } from 'react';
import type { Sourced } from '../../answers';
import { Delta } from '../../Delta';
import { Num } from '../../Num';
import type { Change, LowEventsData } from '../../overview-model';
import '../../shared.css';
import '../SettingCard/SettingCard.css';
import './LowEventsCard.css';

/** One table row: a block's headline at the title size, or a count at body
 *  size; `opens` a block after the first, under a rule; `change` the
 *  headline's, where one is drawn. A null value is one the card cannot know,
 *  printed "–". */
type LowEventsLine = {
  kind: 'headline' | 'count'; label: string; value: Sourced<number> | null;
  opens?: boolean; change?: Change | null;
};

/** The rows in one grid, label, value and change aligned across every block;
 *  a rule across the card opens each block after the first. */
function Rows({ lines }: { lines: LowEventsLine[] }) {
  return (
    <div role="table" className="ui-low-rows">
      {lines.map((line, i) => (
        <Fragment key={i}>
          {line.opens && <div className="ui-low-rows__rule" aria-hidden="true" />}
          <div role="row" className={`ui-low-rows__row ui-low-rows__row--${line.kind}`}>
            <span role="rowheader" className="ui-low-rows__label">{line.label}</span>
            <span role="cell" className="ui-low-rows__value">
              {line.value ? <Num value={line.value} /> : '–'}
            </span>
            <span role="cell" className="ui-low-rows__change">
              {line.change && <Delta change={line.change} />}
            </span>
          </div>
        </Fragment>
      ))}
    </div>
  );
}

/** The rows while the card loads, in its own shape: the same grid, rules and
 *  row heights, each cell a bar where its text will be. */
function SkeletonRows({ shape }: { shape: Pick<LowEventsLine, 'kind' | 'opens'>[] }) {
  const bar = (kind: string) => <span className={`ui-skeleton ui-low-rows__bar ui-low-rows__bar--${kind}`} />;
  return (
    <div className="ui-low-rows" aria-hidden="true">
      {shape.map(({ kind, opens }, i) => (
        <Fragment key={i}>
          {opens && <div className="ui-low-rows__rule" />}
          <div className={`ui-low-rows__row ui-low-rows__row--${kind}`}>
            <span className="ui-low-rows__label">{bar(kind)}</span>
            <span className="ui-low-rows__value">{bar('value')}</span>
            <span className="ui-low-rows__change" />
          </div>
        </Fragment>
      ))}
    </div>
  );
}

/** The card's rows: Lows and what was eaten for them, and Pre-empted lows
 *  apart. */
export const lowEventsLines = (d: LowEventsData): LowEventsLine[] => [
  { kind: 'headline', label: 'Lows', value: d.lows, change: d.change },
  { kind: 'count', label: 'Carbs eaten', value: d.carbs },
  { kind: 'count', label: 'No carbs', value: d.no },
  { kind: 'count', label: 'Not sure', value: d.notSure },
  { kind: 'headline', label: 'Pre-empted lows', value: d.preempted, opens: true },
];

/** The skeleton's rows, in the shape of the rows above. */
const SHAPE: Pick<LowEventsLine, 'kind' | 'opens'>[] = [
  { kind: 'headline' }, { kind: 'count' }, { kind: 'count' }, { kind: 'count' },
  { kind: 'headline', opens: true },
];

/** The card: its title, then its skeleton, "No data" or its rows. */
export function LowEventsCard({ data }: { data: LowEventsData | 'none' | null }) {
  const heading = <h2 className="ui-scard__title ui-scard__heading">Low events</h2>;
  if (data === null) {
    return (
      <section className="ui-scard ui-low-events" aria-busy="true">
        {heading}
        <SkeletonRows shape={SHAPE} />
      </section>
    );
  }
  if (data === 'none') {
    return <section className="ui-scard ui-low-events">{heading}<p className="ui-scard__none">No data</p></section>;
  }
  return <section className="ui-scard ui-low-events">{heading}<Rows lines={lowEventsLines(data)} /></section>;
}
