// LowEventsCard (§4.2 entry 31, §2.5 2026-12-10, ADR 692): the selected
// window's Lows and how they were answered, read from
// `/api/explore/low-events?days=N`, counts only. Titled "Low events". Three
// blocks, each a headline row and its counts: Lows, with its change against
// the previous window and beneath it Yes, No, Not sure and the Carb log's
// Lows; Pre-empted lows, a count of its own, never among the Lows; and the
// days the Carb log watched of the window's days. The change is a Delta, drawn
// only against a previous window whose every day holds readings. No rate, no
// percentage and no remainder of Lows with no record: a Low nobody answered is
// unknown, and the card names nothing for it. Like the other Overview cards it
// never prints its window. A window with no reading says "No data"; one not
// read yet is its skeleton, in its own rows' shape. Nothing to act on.
//
// `LowEventsFrame` takes the rows, so the stories can draw the variants the
// operator has yet to choose between (§2.5, 2026-12-10, awaiting the vote).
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
 *  headline's, where one is drawn; `of` the whole a count is part of
 *  ("13 of 14"). */
export type LowEventsLine = {
  kind: 'headline' | 'count'; label: string; value: Sourced<number>;
  opens?: boolean; change?: Change | null; of?: Sourced<number>;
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
              <Num value={line.value} />
              {line.of && (
                <span className="ui-low-rows__of"> of <Num value={line.of} /></span>
              )}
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

/** The card's frame: its title, then its skeleton, "No data" or its rows. */
export function LowEventsFrame({ data, lines, shape }: {
  data: LowEventsData | 'none' | null; lines: (data: LowEventsData) => LowEventsLine[];
  shape: Pick<LowEventsLine, 'kind' | 'opens'>[];
}) {
  const heading = <h2 className="ui-scard__title ui-scard__heading">Low events</h2>;
  if (data === null) {
    return (
      <section className="ui-scard ui-low-events" aria-busy="true">
        {heading}
        <SkeletonRows shape={shape} />
      </section>
    );
  }
  if (data === 'none') {
    return <section className="ui-scard ui-low-events">{heading}<p className="ui-scard__none">No data</p></section>;
  }
  return <section className="ui-scard ui-low-events">{heading}<Rows lines={lines(data)} /></section>;
}

/** The card's rows: Lows and how they were answered, Pre-empted lows apart,
 *  and the days the Carb log watched. */
export const lowEventsLines = (d: LowEventsData): LowEventsLine[] => [
  { kind: 'headline', label: 'Lows', value: d.lows, change: d.change },
  { kind: 'count', label: 'Yes', value: d.yes },
  { kind: 'count', label: 'No', value: d.no },
  { kind: 'count', label: 'Not sure', value: d.notSure },
  { kind: 'count', label: 'Carb log', value: d.carbLogged },
  { kind: 'headline', label: 'Pre-empted lows', value: d.preempted, opens: true },
  { kind: 'count', label: 'Days watched', value: d.watched, of: d.days, opens: true },
];

/** The skeleton's rows, in the shape of the rows above. */
export const SHAPE: Pick<LowEventsLine, 'kind' | 'opens'>[] = [
  { kind: 'headline' }, { kind: 'count' }, { kind: 'count' }, { kind: 'count' }, { kind: 'count' },
  { kind: 'headline', opens: true }, { kind: 'count', opens: true },
];

export function LowEventsCard({ data }: { data: LowEventsData | 'none' | null }) {
  return <LowEventsFrame data={data} lines={lowEventsLines} shape={SHAPE} />;
}
