// The Overview screen (§1.1, §1.3), composed only from the library's
// components: standard metrics over the selected window against the period of
// the same length before it, its time-in-ranges bar, its glucose profile, the
// basal estimate, the Meal size card (#501), the Low events card (#692), and
// the Insulin summary and the Bolus review (#634). Nothing to act on.
//
// The window control picks 14, 30 or 90 d (a window the served coverage falls
// short of is disabled). The line under it is the window's date span and,
// when the period before it has data, the comparison every change is against,
// named once ("30 Sep – 13 Oct · vs previous 14 d", §1.2, §2.5 2026-10-14).
// Time in range leads, with its change, then its five-band bar, then the other
// metrics, each with its change; then the window's glucose profile. A store
// with no readings shows dashes for the metrics and "No data" for the bar and
// the profile.
//
// One scrolling page (§2.2 Scrolling), laid out as locked on 2026-12-12 (§2.5
// 2026-12-10 #694, ADR 694), each card at its own content's height, 24 px under
// what precedes it. Desktop, from a 1120 px viewport: two columns to the fold,
// left the window switch and its date line, the metrics, then the Low events
// card; right the glucose profile, level with the switch, then the basal
// estimate; beneath both, Meal size across the body, then the Insulin summary
// and the Bolus review as halves, one height. From 768 to 1119 px the switch
// and the metrics beside the profile, then the Low events card, the basal
// estimate and Meal size each across the body, then the halves. Phone: one
// column under the fixed header, above the tab bar, with a shorter profile
// plot so the summary fits: the summary, then Low events, the basal estimate,
// Meal size, the Insulin summary and the Bolus review.
//
// The profile and the cards are read per window: choosing a window reports it
// (`onWindow`), and until its answers land each shows its skeleton. Meal size,
// the Low events card and the insulin cards follow the window as the estimates
// do (#565, #634, #692).
import { useEffect, useState } from 'react';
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
import { NavBar, type NavHooks } from '../../components/NavBar/NavBar';
import { Num } from '../../Num';
import { ScreenHeader } from '../../components/ScreenHeader/ScreenHeader';
import { lacksCoverage, SegmentedControl } from '../../components/SegmentedControl/SegmentedControl';
import { TimeInRangeBar } from '../../components/TimeInRangeBar/TimeInRangeBar';
import '../../shared.css';
import './OverviewScreen.css';

type Layout = 'phone' | 'desktop';
type Store = 'wearer' | 'wearer-unsynced';

export type OverviewScreenProps = {
  layout: Layout;
  store: Store;
  /** `stale`: its answers are an earlier read's, since reading them again failed (§2.5, 2026-10-14). */
  state?: 'ready' | 'loading' | 'unavailable' | 'stale';
  /** The window selected first. */
  window?: Window;
  /** The selected window, each time it is chosen (and the first), so its
   *  profile and basal estimate can be read. */
  onWindow?: (window: Window) => void;
  nav?: NavHooks;
  /** Unavailable's Retry. */
  onRetry?: () => void;
};

const WINDOWS: Window[] = ['14', '30', '90'];
const OTHER_METRICS: MetricKey[] = ['mean_glucose', 'gmi', 'cv', 'tbr_lvl1', 'tar_lvl1'];
/** Phone: the profile's plot height that keeps the summary on the first screen. */
const PHONE_PLOT = 160;
const dayCount = () => sourced<number>('prompts[answer=null].length');

const outcomes = (store: Store) => (store === 'wearer'
  ? answers.outcomes : answers.overview['wearer-unsynced'].outcomes) as Record<Window, {
    window_days: number; coverage: { days: number }; metrics: { tir: number | null };
  }>;
const outcomesRoot = (store: Store) => (store === 'wearer' ? 'outcomes' : 'overview.wearer-unsynced.outcomes');

/** Loading (the screen's skeleton) or Unavailable (its title, the label and
 *  Retry): the frame, with nothing read from the answers. */
function Frame({ layout, state, nav, onRetry }: {
  layout: Layout; state: 'loading' | 'unavailable'; nav?: NavHooks; onRetry?: () => void;
}) {
  const header = state === 'unavailable'
    ? <ScreenHeader title="Overview" trailing="unavailable" layout={layout} onRetry={onRetry} />
    : <ScreenHeader title="Overview" layout={layout} />;
  const loading = state === 'loading' && (
    <>
      <span className="ui-skeleton" style={{ height: 32 }} aria-hidden="true" />
      <span className="ui-skeleton" style={{ height: 160, marginTop: 24 }} aria-hidden="true" />
      <span className="ui-skeleton" style={{ height: 220, marginTop: 24 }} aria-hidden="true" />
    </>
  );
  if (layout === 'phone') {
    return (
      <div className="ui-overview ui-overview--phone">
        <div className="ui-overview__head">{header}</div>
        <main className="ui-overview__main" data-scroll="page">
          <div className="ui-overview__body">{loading}</div>
        </main>
        <NavBar layout="tabbar" selected="overview" dayCount={dayCount()} {...nav} />
      </div>
    );
  }
  return (
    <div className="ui-overview ui-overview--desktop">
      <NavBar layout="rail" selected="overview" dayCount={dayCount()} {...nav} />
      <section className="ui-overview__pane" data-scroll="page">
        {header}
        <div className="ui-overview__body">{loading}</div>
      </section>
    </div>
  );
}

export function OverviewScreen({
  layout, store, state = 'ready', window: initial = '14', onWindow, nav, onRetry,
}: OverviewScreenProps) {
  const [window, setWindow] = useState<Window>(initial);
  useEffect(() => { onWindow?.(window); }, [window]);
  if (state === 'loading' || state === 'unavailable') {
    return <Frame layout={layout} state={state} nav={nav} onRetry={onRetry} />;
  }
  const served = outcomes(store);
  const hasData = served[window].metrics.tir !== null;
  const header = state === 'stale'
    ? <ScreenHeader title="Overview" trailing="unavailable" layout={layout} onRetry={onRetry} />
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

  const servedProfile = store === 'wearer' ? profile('wearer', window) : undefined;
  const glucoseProfile = (
    <section className="ui-overview__profile">
      {servedProfile === undefined ? <p className="ui-overview__none">No data</p>
        : servedProfile === null ? <span className="ui-skeleton ui-overview__skeleton" aria-hidden="true" />
          : <GlucoseProfile data={servedProfile} plotHeight={layout === 'phone' ? PHONE_PLOT : undefined} />}
    </section>
  );

  const low = <LowEventsCard data={lowEvents(store, window)} />;
  const basal = <BasalCard data={store === 'wearer' ? basalEstimate('wearer', window) : 'none'} />;
  const meals = <MealSizeCard data={mealSize(store, window)} />;
  const summary = <InsulinSummaryCard data={insulinSummary(store, window)} />;
  const review = <BolusReviewCard data={bolusReview(store, window)} />;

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
        <NavBar layout="tabbar" selected="overview" dayCount={dayCount()} {...nav} />
      </div>
    );
  }
  return (
    <div className="ui-overview ui-overview--desktop">
      <NavBar layout="rail" selected="overview" dayCount={dayCount()} {...nav} />
      <section className="ui-overview__pane" data-scroll="page">
        {header}
        <div className="ui-overview__body">
          <div className="ui-overview__top">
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
