// The legend beneath a chart (ADR 523): each key the swatch the chart draws it
// with, then its word. A line is the series' median or a trace; a band its
// 25–75 spread (or the engine's Range); dashed the programmed value; a dot a
// row's median and a thin capped line its 25–75% (#602). The words are the
// chart's own (Pattern, Typical; Current, Estimate, Range; Climb, At 3 h), or a
// fixed scale name ("10–90%", "25–75%"), marked as the axis is.
import type { ReactNode } from 'react';
import './Chart.css';

export type LegendKey = {
  /** The key's word; a node where it prints a served number ("At 3 h"). */
  label: ReactNode;
  swatch: 'line' | 'band' | 'band-line' | 'dashed' | 'estimate' | 'dot' | 'whisker';
  /** The series' tone class (ui-chart__high, ui-chart__low, ui-chart__typical). */
  tone?: string;
  /** A fixed scale name, such as "10–90%": exempt from tracing, as an axis label is. */
  scale?: boolean;
};

function Swatch({ swatch, tone }: Omit<LegendKey, 'label'>) {
  return (
    <svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true" className={tone}>
      {(swatch === 'band' || swatch === 'band-line') && (
        <rect width="18" height="10" className={tone ? 'ui-chart__series-band' : 'ui-chart__band'} />
      )}
      {swatch === 'estimate' && <rect width="18" height="10" className="ui-chart__band" />}
      {(swatch === 'line' || swatch === 'band-line') && (
        <line x1="0" x2="18" y1="5" y2="5" className="ui-chart__series-median" />
      )}
      {swatch === 'estimate' && <line x1="1" x2="17" y1="5" y2="5" className="ui-chart__estimate" />}
      {swatch === 'dashed' && <line x1="0" x2="18" y1="5" y2="5" className="ui-chart__current" />}
      {swatch === 'dot' && <circle cx="9" cy="5" r="3.5" className="ui-chart__point" />}
      {swatch === 'whisker' && (
        <path d="M1.5,2 V8 M1.5,5 H16.5 M16.5,2 V8" className="ui-chart__whisker" />
      )}
    </svg>
  );
}

export function ChartLegend({ keys }: { keys: LegendKey[] }) {
  return (
    <div className="ui-chart__legend">
      {keys.map(({ label, swatch, tone, scale }, i) => (
        <span key={i} className="ui-chart__key" data-axis={scale ? '' : undefined}>
          <Swatch swatch={swatch} tone={tone} />{label}
        </span>
      ))}
    </div>
  );
}
