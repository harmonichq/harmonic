# Recommendations redesign

Status: **exploring** (#481).
- Information architecture approved 2026-10-12.
- Direction approved 2026-10-12 (step 1 closed): round 3 on the design canvas,
  https://claude.ai/artifact/KHE7tPovxexxNx1ZQS8zfM, row "Current · round 3".
- Component inventory (§4) approved 2026-10-12 (step 2 closed).
- **Queue screen locked 2026-10-13**: Storybook `Screens/Queue` at commit
  `1bae486d`. The operator: "I'm happy with the queue."
- **Changes screen locked 2026-10-13**: Storybook `Screens/Changes` at commit
  `32398383`, with a delta coloured only where the engine judged that row
  better or worse. The operator: "Yes, that looks good to me. Let's proceed
  with locking it."
  Revised 2026-10-14 by the operator's decisions in §2.5 (#524): the current
  change leads, with what it did to glucose in its block as modules beneath
  it, and the last change's one row became "Previous", a drill-down to every
  previous change. Revised 2026-10-19 (§2.5, colour shows direction): every
  Δ is green or red by the way it moved, maturing or matured; the verdict is
  the pill's alone.
- **Overview screen locked 2026-10-13**: Storybook `Screens/Overview` at commit
  `0b0b78d8`: one page with no scrolling, one time-in-ranges bar for the
  selected window, colour only on Below 70 and Above 180. The operator:
  "locked."
  Revised 2026-10-14 by the operator's decisions in §2.5: one scrolling page,
  the summary as its first screenful; the glucose profile follows the window
  switch and the recent-days strip is gone; an ISF estimate card below the
  summary; each window compared with the period of the same length before it,
  its date span on the line under the window switch. Revised again 2026-10-14
  (§2.5, the charts): a basal estimate card beside the ISF card. Revised
  2026-10-19 (§2.5, colour shows direction): every metric's change is green
  or red by the way it moved, not only Below 70 and Above 180.
- **Day screen locked 2026-10-13**: Storybook `Screens/Day` at commit
  `4972898a`: the date in the header as a drop-down month of gapless weeks,
  the current week as a gapless ribbon on desktop, the day's insulin as one
  stacked bar (Basal delivered, Meal, Correction, Control-IQ), the day chart,
  Prompts with Not sure visible on phone, and Log carbs. The operator,
  approving it ahead of the last change: "pre-approving it".
  Re-pinned to `55fee6e4` after the operator's quieter meal teal ("just
  limit the saturation of the teal a bit"), which changes only Day's meal
  marks and its insulin bar's Meal segment.
- **Settings screen locked 2026-10-13**: Storybook `Screens/Settings` at
  commit `55fee6e4`: the grouped root (Tandem Source with its inline sync
  state, Pump profile, Glossary), the Tandem Source drill-down with its sync
  and account groups and the Update form, the Pump profile and its segment
  table, and the Glossary of only the terms the app prints. The operator:
  "locked looks good."
- **All five screens locked 2026-10-13.** Step 4 is closed.
- **Done on a Setting card, 2026-10-14** (#518, §2.5): the operator's decision,
  built on the locked Queue and Changes screens; Storybook `Screens/Queue`
  (Done, Undo, Not on pump) and `Screens/Changes` (Waiting for pump).
- **Rises on Day, 2026-10-14** (#529, §2.5): the operator's decision Q20 = A,
  built on the locked Day screen; Storybook `Screens/Day` (Rises, Rises
  prompts, Rise recorded, Rises flow, No rises) and `PromptCard` (Rise).
- **A standalone habit's card, 2026-10-19** (#528, §2.5): the operator's
  decision, built on the locked Queue screen; Storybook `HabitCard`, `QueueRow`
  (Habit) and `Screens/Queue` (Habit open, Habit pinned), and `ChangeCard`
  (Habit Focus).
- **Meal size on the Overview, 2026-10-19** (#501, §2.5): the operator's
  approved card, built on the locked Overview screen; Storybook `MealSizeCard`
  (Populated, Sparse, Empty sizes, No data, Loading) and `Screens/Overview`.
- **A maturing Trial's data as it forms, 2026-10-19** (#554, §2.5): the
  operator's decision, built on the locked Changes screen; Storybook
  `Screens/Changes` (Carb Ratio Maturing, Carb Ratio First Hours).
- **No tab name over its own tab, 2026-10-20** (#583, §2.5): the operator's
  decision, built on all five locked screens through ScreenHeader; Storybook
  `ScreenHeader` and each screen's Default and drill-down stories.
- **No ISF estimate, locked 2026-10-20** (#564, §2.5): the Overview without
  its ISF card, the basal estimate across the first row of cards and Meal size
  across the second; the Queue without a queued ISF. Revised on the locked
  Overview and Queue screens. The operator: "Go for it. Locked"
  (2026-10-20).
- **Phone gestures locked 2026-10-23** (#612, #613, §2.5): Storybook
  `Foundations/Motion` → Snooze swipe at commit `63020278`: the smoother row
  swipe, with its resistance of 0.3 past the reveal, and the amendment's open
  card swipe, closing card and Day swipe, to be built by #614 on the locked
  Queue and Day screens. The operator: "locked looks good." (2026-10-23).
- **Day swipe locked 2026-10-24** (#619, §2.5): Storybook
  `Foundations/Motion` → Day swipe at commit `ea3115ad`: the phone Day body
  following the finger with the adjacent day with data beside it, its edge
  band of 24 px and a flick's 48 px as built, on the locked Day screen. The
  operator: "lock it" (2026-10-24).
- **Day and Changes writes locked 2026-10-26** (#630, §2.5): Storybook
  `Screens/Day` → Late Answer, Late Yes, Late Log Carbs and Late Log Carbs
  Refused, and `Screens/Changes` → Late End Trial, Late End Focus and Late End
  Refused In Previous, at commit `d101d7aa`: the Day badge and counts moving
  as a Prompt is answered, Log carbs closing on Save with its refusal in the
  bar, and End drawing the ended screen with the ended row's result only once
  saved, on the locked Day and Changes screens. The operator: "locked: merge
  #639" (2026-10-26).
- **Insulin summary and Bolus review locked 2026-10-26** (#631, #633, §2.5):
  Storybook `InsulinSummaryCard` and `BolusReviewCard` at commit `a32b2f7a`,
  locked as built with the five defaults (Food, one decimal, side by side
  below Meal size, U, Average daily insulin), to be put on the locked Overview
  by #634. The operator, handing the gate to the coordinating session that
  locked them: "No input from me please, do everything unattended."
  (2026-10-26).
- **Settings' Sign out locked 2026-11-28** (#534, §2.5): Storybook
  `Screens/Settings` `SignedInPhone` and `SignedInDesktop` at commit
  `0fa97eca`, one secondary Sign out button in the Token field's place for a
  signed-in browser, to be built by #534's Settings piece. The operator,
  handing the gate to the coordinating session that locked it: "keep working,
  unattended, on everything please" (2026-11-28).
- **Low events locked 2026-12-10** (#692, §2.5): Storybook `LowEventsCard`
  and its placement mocks (`PlacementMockDesktop`, `PlacementMockTablet`,
  `PlacementMockPhone`) at commit `a3efa3b6`: Lows with its change, Carbs
  eaten, No carbs, Not sure and Pre-empted lows, "–" for the Carb log's
  counts in a window it never watched, first in the insulin row, three
  across from 1120 px and across the row from 768 to 1119 px, to be put on
  the locked Overview by #692's piece 4. The operator, after replaying the
  renders: "lock it and build it" (2026-12-10).
- **Overview restructure locked 2026-12-12** (#694, §2.5): Storybook
  `Screens/Overview Restructure` at commit `a9de56bb`, layout A as drawn: two
  columns to the fold from a 1120 px viewport (the window switch, the metrics
  and Low events; the glucose profile and the basal estimate), then Meal size
  across and the Insulin summary and Bolus review as halves; from 768 to
  1119 px the Low events card and then the basal estimate across the body;
  each card at its own content's height; to be built on the locked Overview by
  #694's build piece. The operator, answering "Say 'locked' to lock layout A
  as drawn, or tell me what to change": "go for it" (2026-12-12). The Insulin
  summary's and the Bolus review's form stays open on #694, pending his answer.

This document is the durable record of the redesign. Sections 1–3 are what the
build will be checked against once they are approved. The appendix keeps the
consolidated brief from the first exploration (2026-10-12) as decision history.

## 1. Information architecture (approved 2026-10-12)

### 1.1 Tabs

| Tab | Owns | Owns nothing else |
|---|---|---|
| **Queue** | The ranked recommendations, from Patterns, Habits and Settings, and the Snoozed list. | No logging, no status, no counters. |
| **Changes** | The current watched change (one Trial or one Focus) with what a Trial did to glucose in its block, and Previous: every earlier change (§2.5, 2026-10-14). | Nothing to act on but End. |
| **Overview** | Standard metrics over 14, 30 or 90 days against the period of the same length before, the selected window's time-in-ranges bar and glucose profile, the basal estimate, Meal size, and the Low events card, the Insulin summary and Bolus review (§2.5, 2026-10-19; 2026-10-20 #564; 2026-10-26 #634; 2026-12-10 #692). | No Queue items and nothing to act on. |
| **Day** | One day's glucose, insulin and carbs, the day navigator, carb logging and Prompts: Lows and Rises. | No aggregates beyond that day. |
| **Settings** | Tandem Source (sync and account), Pump profile and the Glossary; under them the Token field, or Sign out for a signed-in browser (§2.5, 2026-11-28 #534). | No preferences the engine doesn't have. |

Phone uses a bottom tab bar, and tablet and desktop use a left rail, with the same five items in the same order.

**Badges:** one system, anchored top-right of the icon.
- Count badge: Day shows the number of unanswered Prompts, Lows and Rises together.
- Alert badge "!": Settings shows it when the last sync failed.

### 1.2 Errors and sync status
- **Sync state** lives only in Settings → Tandem Source.
  - The Settings badge and the root row's inline "⚠ Failed" are the only
    signals elsewhere.
  - No banner, toast or strip on any other screen.
- **Data as of** is content, not status. It appears as the selected window's
  date span on Overview ("30 Sep – 13 Oct", §2.5 2026-10-14) and as the date on
  Day.
- **Engine unavailable** (a read endpoint returns 503 or "unavailable"): the
  affected screen shows its title, the label "Unavailable" and a compact
  **Retry**. Other tabs keep working.
- **Write failed** (pin, snooze, Done, answer, log): the control returns to its prior
  state, and a transient bar shows "Not saved" with **Retry**.

### 1.3 Screen and state inventory
Each row lists a screen's states. Labels only; no state uses prose.

| Screen | Default | Empty | Loading | Error | Other states |
|---|---|---|---|---|---|
| Queue | Ranked cards, top card expanded | "0 patterns" label | Card skeletons | Unavailable + Retry | A card expanded; lead card closed (nothing open) (§2.5, 2026-10-23); mid-swipe; a card mid-swipe (§2.5, 2026-10-23); just snoozed (bar "Snoozed until <date>" + Undo, §2.5 2026-10-20); just focused (bar "Focus started" + Changes, §2.5 2026-10-20); just Done (bar "Waiting for pump" + Undo, §2.5); a Setting Not on pump (§2.5); a Habit open, and pinned (§2.5, 2026-10-19); Snoozed footer when N > 0 |
| Queue · Snoozed | Each snoozed item as its Queue row, plus "Until <date>" + Restore | Not reachable (the footer is hidden at 0) | — | Unavailable + Retry | Restored (row leaves) |
| Queue · setting detail | current → estimate, range, n, chart | — | Chart skeleton | Unavailable | — (no queued ISF, §2.5 2026-10-20 #564) |
| Changes | The current Trial (head, trace, ranges, Mean/GMI/CV, Basal vs Pump profile) or Focus, then the Previous row with its count | "No active change" label; no Previous row at 0 | Skeleton | Unavailable + Retry | Maturing, every module as its data forms, each glucose module with its Readings, each Δ green or red by its direction (§2.5, 2026-10-19, colour shows direction); first hours (an empty after: Meals after 0, each after blank) (§2.5, 2026-10-19); Matured (result pill); a carb ratio Trial (Meals before / after; its trace meal by meal under three meals); a whole-profile switch (each setting it moved); **End** (Focus: anytime; Trial: once matured) → confirm sheet → ended; Waiting for pump rows after a Done, between the current change and Previous (§2.5) |
| Changes · Previous | Every previous change, newest first, no cutoff: setting and block, date, before → after per setting, the result where one was saved | Not reachable (the row is hidden at 0) | — | Unavailable + Retry | The change just ended, without its result until End is saved (§2.5, 2026-10-25) |
| Overview | 14 d selected; one scrolling page, populated: on desktop from a 1120 px viewport two columns to the fold, the window switch, date span, In range and metrics, then the Low events card on the left, the glucose profile, then the basal estimate on the right, and beneath both Meal size across, then the Insulin summary and Bolus review as halves; from 768 to 1119 px the summary (window switch, date span, In range and metrics beside the glucose profile), then the Low events card, the basal estimate and Meal size each across, then the halves; on the phone the summary its first screenful, then the Low events card, the basal estimate, Meal size, the Insulin summary and Bolus review (§2.5, 2026-10-19; 2026-10-20 #564; 2026-10-26 #634; 2026-12-10 #692; 2026-12-10 #694) | "No data" label per window, in the basal estimate when none is served, in Meal size when no meal is counted, in the Low events card when the window holds no reading, and in the Insulin summary and Bolus review when the window holds no day with delivery | Skeleton, three full-width blocks; a window not yet read shows its profile's skeleton and each card's, the Low events card, the basal estimate, Meal size, the Insulin summary and the Bolus review, until read (§2.5, 2026-12-10 #694) | Unavailable + Retry | 30 d / 90 d selected; a previous period without data (the span alone, no changes); Meal size with a size of one meal, or of none ("–"), or with no At 3 h ("–"), and an At 3 h read from fewer than its size's meals ("n of N") (§2.5, 2026-10-20 #602); the Low events card not watched ("–" for Carbs eaten, No carbs, Not sure and Pre-empted lows), and with no change against a previous window partly recorded or with no Low count (§2.5, 2026-12-10 #692) |
| Day | Latest day with data | "No data" for a day without readings | Chart skeleton | Unavailable + Retry | Stepping to the next or previous day (skeleton) (§2.5, 2026-10-23); mid-swipe, the adjacent day beside it (§2.5, 2026-10-23, the Day swipe follows the finger); month dropped down from the header's day; desktop: the selected week as a ribbon; the Lows row when its count > 0, and under it the Rises row when its count > 0 (§2.5, 2026-10-14 Rises) |
| Day · Prompts | One prompt of the row's kind, a Low or a Rise, "n / N" among that kind, titled Lows or Rises | Not reachable (the row is hidden at 0) | — | Not saved + Retry | Yes → grams field and keyboard; mid-swipe Not sure; a Rise: Yes · No and Not sure, no False low |
| Day · Log carbs | Grams field focused, Time = now | — | — | Not saved + Retry, in the bar (§2.5, 2026-10-25) | Time edited |
| Settings | Three rows with inline status, and the Token field (§2.5); signed in, Sign out in its place and no primary (§2.5, 2026-11-28 #534) | — | Skeleton + Token field (§2.5), or Sign out when the status held says signed in (§2.5, 2026-11-28 #534) | Unavailable + Retry + Token field (§2.5), or Sign out when the status held says signed in (§2.5, 2026-11-28 #534) | Sync OK (no badge) / Failed (badge); Stale keeps the Token field, or Sign out when the status held says signed in (§2.5, 2026-11-28 #534) |
| Settings · Tandem Source | Sync rows + account rows | Account "Not set" + Update | — | — | Updating credentials |
| Settings · Pump profile | The active profile's segments | "No profile" label | — | — | — |
| Settings · Glossary | Alphabetical terms | — | — | — | — |
| Advisory notice | Glossary's Advisory term and meaning, + Understood; before any tab, until Understood in this browser (§2.5, 2026-11-02) | — | — | — | — |

### 1.3a Ending a change (decided 2026-10-12)
- **End** is a compact secondary action on the active change. There is no note
  field: the engine accepts an optional free-text conclusion, but the app never
  sends one.
- **Focus:** End is available at any time (`POST /api/focus/{id}/resolve`).
- **Trial:** End appears once the change has matured
  (`POST /api/verify/trials/{id}/finish`). The engine refuses it before then
  (`immature_trial`). To end a Trial early, put the previous value back on the
  pump; the engine closes it as reverted on its own.
- Ending is one tap, then a confirm sheet with **End** as its only primary.

### 1.4 Touch gestures and their desktop equivalents

| Touch (phone, tablet) | Desktop |
|---|---|
| Tap a Queue card to expand it in place | Click or ↑/↓ to select in the list; the detail shows in the right pane |
| Swipe a Queue row: it follows the finger once it has moved 10 px across (down first is the page's scroll), resisted past its Snooze reveal, which fills with the accent's tint once a release would snooze; released past half the row's width, or on a leftward flick past the reveal, the row slides off and closes up, then it snoozes, with the bar and Undo; otherwise it eases back (§2.5, 2026-10-23) | The Snooze text action on the open card; shortcut S |
| Swipe an open Pattern, Setting or habit card to Snooze, as a row swipes; the phone has no Snooze text action (§2.5, 2026-10-23) | The Snooze text action beneath Focus or Done; shortcut S |
| Tap an open card's chevron to close it to its row, leaving nothing open; tap the row to open it again (§2.5, 2026-10-23) | Click or ↑/↓ to select; the detail pane always shows the selected item |
| Swipe a Prompt, by a Queue row's rule: released past half the card's width, or on a flick, it records Not sure and moves to the next, as the Not sure text action beneath its answers does; otherwise it eases back (§2.5, 2026-10-23) | A last button, **Not sure** (a Low's fourth, a Rise's third) |
| Swipe the Day body: it follows the finger with the adjacent day with data beside it (left the next, right the previous), its skeleton while it loads, across months; released past half the body's width, or on a flick of 48 px, that day slides in, otherwise it eases back; resisted where no further day has data; a press within 24 px of either screen edge stays the platform's (§2.5, 2026-10-23, the Day swipe follows the finger) | The month drop-down, and the selected week's ribbon |
| Tap the day in the Day header to drop the month down, its weeks as gapless ribbons; it ends above the tab bar, leaving scrim to tap, and its weeks scroll inside it under its name and ‹ ›, opening with the selected day's week in view (§2.5, 2026-11-10) | The same drop-down, a popover under the day; the selected week stays in view as a ribbon |
| Pick a day in the month (it closes); the scrim closes it unchanged | Pick a day in the month or the week in view; Escape closes it unchanged |
| Bottom sheet for Log carbs, on the system keyboard | Popover anchored to "+ Log carbs" |
| Tap Undo in the snooze bar | Same bar, clickable; ⌘Z |
| Tap Done on an open Setting card; Undo in its "Waiting for pump" bar | The same Done and bar; ⌘Z undoes (§2.5, 2026-10-14 Done) |
| Tap "‹ Parent" in a drill-down's header (the system edge-swipe also goes back) | The same "‹ Parent" control in the pane's header |

Desktop has no hover-revealed actions, and every action has a visible control.
Every touch gesture has a visible equivalent on the phone as well: a swipe is a
shortcut, never the only way, with one exception, the phone's Snooze, which a
swipe alone reaches (§2.5, 2026-10-23: the operator's decision, kept after
this rule and WCAG 2.5.7 were raised). Day's swipe has the month drop-down.
Back from a drill-down is the "‹ Parent" control in the screen header;
the system's own edge-swipe back is left to the platform, never overridden.

### 1.5 Glossary (every user-facing noun and verb)

| Term | Kind | Meaning |
|---|---|---|
| **Advisory** | noun | Harmonic suggests pump settings from your own data. It never changes your pump and it is not medical advice. Review with your clinician before changing a setting; any change is your responsibility. |
| **Queue** | noun | The ranked list of recommendations. |
| **Pattern** | noun | A recurring glucose outcome the engine detected, such as highs after meals. |
| **Habit** | noun | Something you do that the engine counts toward a glucose outcome, queued on its own when no Pattern holds it, such as a meal with no bolus. |
| **Focus** | noun | A Pattern's habit, or a Habit, you chose to watch for adherence and outcome. |
| **Trial** | noun | A pump setting change the app detected, watched against its before period. |
| **Change** | noun | A Trial or a Focus. One is active at a time. |
| **Maturing** | state | A change still collecting its 14 days of after data. |
| **Better / Worse / Unclear** | state | A matured change's result against its before period. |
| **Snooze** | verb | Remove from the Queue for 14 days. It returns early if the evidence changes. |
| **Restore** | verb | Bring a snoozed item back. |
| **Undo** | verb | Reverse the last snooze or Done. |
| **Done** | verb | Mark a Setting's change as programmed into the pump. The next sync checks it. |
| **Waiting for pump** | state | Done, and no sync has shown the pump since. |
| **Not on pump** | state | The sync after a Done found the Setting unchanged on the pump. |
| **Range** | noun | The engine's interval for a Setting's estimate. |
| **Uncertain** | state | Not yet clear enough to act on: the evidence behind it is thin. |
| **Peak / Nadir** | noun | The highest or lowest glucose after an event such as a meal, as the median across the events counted, in mg/dL. |
| **Typical** | noun | The same for the comparison events: similar events that did not end in the Pattern's or the Habit's outcome. |
| **Glucose profile** | noun | Glucose by time of day over the selected window (14, 30 or 90 days): the median and the 10th–90th percentile spread. |
| **Median** | noun | The middle value: of the profile at that time of day, or of a meal size's meals. |
| **Meal size** | noun | A meal's carbs in grams: under 25, 25–39, 40–59 or 60 and over. The Climb by meal size card counts the selected window's meals that began at or under 180 mg/dL with glucose flat before the bolus. |
| **Climb** | metric | How far glucose rose after a meal: its highest reading in the 3 hours after the bolus, before any next meal, less the reading at the bolus, in mg/dL. |
| **At 3 h** | metric | Glucose 3 hours after a meal's bolus less the reading at the bolus, in mg/dL, for a meal no later meal began within those 3 hours. |
| **Rise** | noun | Glucose above 250 mg/dL with no meal bolus in the 2.5 hours before it and no low or Suspend it climbed from: carbs the pump may not have been told about. |
| **Yes / No / False low / Not sure** | answer | The answers to whether carbs were eaten for a low or a rise. False low marks a low's reading itself as invalid; a rise has none. |
| **Low** | noun | Glucose at or under 70 mg/dL, counted once at its lowest reading. |
| **Carbs eaten** | noun | Your Yes answers for the window's Lows, plus its Lows you logged carbs for on the Carb log and did not answer. |
| **No carbs** | noun | Your No answers for the window's Lows. |
| **Pre-empted low** | noun | A low a Carb log entry stopped before glucose reached 70, counted apart from the Lows. |
| **Log carbs** | verb | Record carbs eaten without a bolus. |
| **End** | verb | Stop watching the active change. |
| **Recorded** | state | An answer or entry was saved. |
| **In range, Below 70, Below 54, Above 180, Above 250, Mean, GMI, CV** | metric | The standard CGM metrics. Below 54 and Above 250 are shown as subsets of Below 70 and Above 180, never as separate bands of the same total. |
| **Tandem Source** | noun | The vendor account the data syncs from. |
| **Pump profile** | noun | The active pump settings, read-only. |
| **Sign out** | verb | End this browser's sign-in to Harmonic. |
| **ISF** | noun | Insulin sensitivity factor, the pump's correction factor: how far one unit of insulin lowers glucose, in mg/dL. |
| **I:C** | noun | Insulin-to-carb ratio, the pump's carb ratio: the grams of carbs one unit of insulin covers. |
| **DIA** | noun | Duration of insulin action: how long the pump counts a bolus as still working, in hours. |
| **Sleep** | noun | The pump's sleep schedule, when Control-IQ runs its tighter overnight target. |
| **Site change** | noun | A new infusion site and cartridge, as the pump logged it. |
| **Insulin** | noun | Everything the pump delivered in a day, basal and boluses together, in units (U). |
| **Basal** | noun | The insulin the pump delivered steadily through the day, including Control-IQ's changes to the programmed rate. |
| **Suspend** | noun | A stretch when the pump delivered no basal, whether Control-IQ or you stopped it. |
| **Meal** | noun | A bolus for carbs, or the carbs part of a bolus. |
| **Correction** | noun | A bolus you gave to bring glucose down, or the correction part of a meal bolus. |
| **Control-IQ** | noun | The pump's automatic boluses, as the day's insulin counts them. |
| **Bolus** | noun | Insulin given at once, by you or by Control-IQ. |
| **Override** | noun | A bolus you changed from the pump's suggestion, counted whole on the Bolus review, apart from Food and Correction. |
| **Food** | noun | The carbs part of a bolus on the Bolus review, overridden boluses left out. |
| **Manual** | noun | A bolus you gave, not Control-IQ. |
| **Standard** | noun | How a bolus was delivered. |
| **Extended** | noun | How a bolus was delivered. |
| **Quick** | noun | How a bolus was delivered. |

Any domain term not in this table may not appear in the UI. Plain interface
words (labels, verbs, units, dates) are exempt; see the 2026-10-13 amendment
in §2.

## 2. Lock (approved draft — binding once a direction is locked)

### 2.1 Tokens (from the running app, `frontend/material.css` `:root`)

| Role | Token | Value |
|---|---|---|
| Canvas | `--wk-canvas` | #0f0d0b |
| Surface | `--wk-surface` | #221e1b |
| Surface, sunken | `--wk-surface-sunken` | #14120f |
| Surface, rail | `--wk-surface-rail` | #2b2622 |
| Ink | `--wk-ink` | #f2ede2 |
| Ink, body | `--wk-ink-body` | #cfc8bd |
| Ink, meta | `--wk-ink-meta` | #a49c90 |
| Rule | `--wk-rule` | #3f3833 |
| Primary (library; the one accent: interaction, selection, the engine's estimate; overrides `material.css`'s orange) | `--primary` | #7aa8e6 |
| On primary | `--on-primary` | #0d1522 |
| Focus ring | `--ring` | `--primary` at 34% |
| In range | `--in-range` | #86ad78 |
| High | `--high` | #e2be4c |
| Low | `--low` | #ec6f55 |
| Warn | `--warn` | #c98a4e |
| Danger | `--danger` | #ec6f55 |
| Manual carb | `--manual-carb` | #d2743e |
| Radius | `--radius` | 4px |
| Glucose <54 (library, clinical AGP) | `--glucose-very-low` | #cc3d44 |
| Glucose 54–69 (library, clinical AGP) | `--glucose-low` | #ee6457 |
| Glucose 70–180 (library, clinical AGP) | `--glucose-in-range` | #7ec476 |
| Glucose 181–250 (library, clinical AGP) | `--glucose-high` | #efcf4c |
| Glucose >250 (library, clinical AGP) | `--glucose-very-high` | #f08a3c |
| In range, quiet (library; a day's trace and other large in-range areas) | `--glucose-in-range-quiet` | `--glucose-in-range` mixed 50% with `--wk-ink-body` (oklab) |
| Meal (library; meal bolus and logged-carb glyphs and their grams, the one coloured day-event family) | `--ui-meal` | #86bdbd (a quiet teal: 7.90:1 on `--wk-surface`, 9.26:1 on `--wk-canvas`) |

- **Glucose bands follow the clinical AGP colours** (the 2019 international
  consensus on time in range, as Dexcom Clarity and LibreView draw them): very
  low dark red, low red, in range green, high yellow, very high orange. These
  are component-library tokens in `frontend/ui/tokens.css`, not
  `material.css`; the running app keeps its own `--low` / `--in-range` /
  `--high`. Each clears 3:1 against `--wk-surface` (3.40, 5.20, 7.91, 10.79,
  6.62) and adjacent bands step in lightness as well as hue. <54 and >250 keep
  their hatching as the non-colour cue. Better/worse change colours stay
  `--wk-status-favorable` / `--wk-status-adverse`: they mean direction, not
  glucose.

- **Dark only** (`color-scheme: dark`), decided 2026-10-12. The light palette
  used by the exploration mockups is retired.
- Font: Inter, then the system stack.
- Type scale, five steps with tabular numerals: 34 / 22 / 17 / 13 / 11 px.
- Spacing: a 4/8 grid. Side margin 16 phone, 24 tablet, 32 desktop.

### 2.2 Components (one size per role)

| Role | Spec |
|---|---|
| Primary action | Full width, 50 px tall, `--primary` fill. One per screen. |
| Secondary action | 32 px, outlined neutral. |
| Text action | 32 px hit area, `--primary` text, no fill. |
| Icon button | 44 px target, 20 px glyph. |
| Answer button (Prompt) | 44 px, outlined neutral, equal widths. |
| List row | 48 px minimum, label left, value right, optional ›. |
| Numeric input | Sized to 3 digits, unit inline, the system numeric keyboard. |
| State pill | Borderless tinted tag: 18 px, 2 px radius, uppercase 11 px label, the state's tone at 15% fill (Unclear on the rail surface). No outline, so it never reads as a button. Item kinds take no pill: the kind glyph carries Pattern, Habit or Setting. |
| Badge | 16 px; a count pill or an alert "!". |
| Caption + value pair | A caption names the value it sits with and reads as one unit with it: stacked, the caption directly above the value, left edges aligned (Nights / Range); or inline, the caption before the value on the value's own baseline (`align-items: baseline`), never centred against it. |
| Tab bar item / rail item | 44 px target, 24 px glyph above the label. The phone tab bar is 64 px tall above the device's bottom inset (none on a phone without one, and none on Firefox for Android, §2.5 2026-10-19), its items centred in it (§2.5, 2026-10-14). The selected item carries Material 3's active indicator: a pill behind the icon, 64 x 32 px on the tab bar and 56 x 32 on the rail, fully rounded, `--primary` at 18%, the icon centred in it and the label below it. The icon and label take the accent. Badges stay top-right of the icon, above the pill. The pill fades and scales in over `--ui-motion-standard` and is instant under reduced motion. |
| Sheet | Bottom-attached, 12 px top radius, grabber. |
| Popover | Anchored to its trigger. |
| Transient bar | Above the tab bar, label and one text action. |
| Drill-down (back) | A screen that opens a sub-screen pushes it: the sub-screen's ScreenHeader gains a leading back control, "‹" and the parent screen's name ("‹ Queue"), 44 px target, in the text-action blue, on its own row; the sub-screen's title sits below it at title size, left-aligned (large-title convention, the same on every drill-down). Phone: the sub-screen replaces the screen above the tab bar, which stays; back returns to the parent as it was (the same item open). Desktop: the drill-down happens inside the pane that owns it, with the same back control in that pane's header. |
| Charts | A chart takes its container's full width at every size: it measures its box and lays out to it, so its type stays at its true px size (never a stretched viewBox), and its axis stays flush with the card's text column. No chart has a fixed width. |
| Scrolling | A screen's content scrolls as one page: on phone the content scrolls under the fixed screen header and above the fixed tab bar and transient bar; on desktop each pane scrolls on its own, as a whole pane. |

### 2.3 Absolute bans
1. **Microcopy:** any sentence, question, subtitle, caption, explanation,
   empty-state prose or tooltip sentence. The Glossary definitions are the only
   exception, wherever they are shown: the Glossary and the Advisory notice
   (§2.5, 2026-11-02).
2. **Predictions** of any kind.
3. **Invented labels, actions, advice, thresholds or targets.** Every domain
   term comes from §1.5; plain interface words are exempt (amendment
   2026-10-13).
4. **Colour as the only signal.** Every state carries a glyph, label or position.
5. **More than one primary action per screen**, or any other accent-filled control.
6. **Nested scrolling.** No scroll area inside a card, table, row or cell:
   content inside a component never scrolls on its own; only a screen's page
   (or a desktop pane) scrolls. The story check enforces it. One exception
   (§2.5, 2026-11-10, the operator's decision): the phone's Day month drop-down
   scrolls its weeks inside it, under its name and ‹ ›, so it ends above the tab
   bar with scrim to tap; nothing else does.
7. **Content not in the engine's served data.** Every value traces to an
   endpoint field. The checks are `copycheck.py` and the provenance table.

### 2.4 Approved screen list
The inventory in §1.3, with phone screens at 390 px and desktop at 1440 px.
Tablet follows desktop's structure at 1180 px. Approved 2026-10-12.

### 2.5 Amendments
- **2026-10-13 — plain interface words are not glossary terms.** The labels
  Before, After, Days, Next, Time, Now, Save, Not saved, Retry and Cancel, and
  the month abbreviations of a date, may appear without a §1.5 entry. The operator:
  "I don't think those need to be glossary terms, they're just... words."
  §1.5 now governs domain terms only.
- **2026-10-13 — Sleep and Site change join the glossary** so the Day chart
  can draw the timeline's sleep windows and site changes.
- **2026-10-13 — screens scroll as one page; nothing scrolls inside a
  component.** The operator: "It's perfectly fine for a queue to scroll… we
  don't want tables that have to scroll within the cell that they live in."
  This replaces the exploration brief's "no scrolling" rule (Appendix §1, rule
  7) for the built screens; see §2.2 Scrolling and §2.3 ban 6.
- **2026-10-13 — one drill-down pattern for every sub-screen.** The operator:
  "we need some kind of standard navigation framework for drill downs, and I'm
  sure the snoozed list is going to be the same." See §2.2 Drill-down: Queue →
  Snoozed and Settings → Tandem Source, Pump profile and Glossary use it.
- **2026-10-13 — episodes and the other brief items are deferred, not cut.**
  The operator, on an episodes drill-in: it "is potentially something we can
  consider, but I'm trying to keep this lightweight for now without
  necessarily cutting what the back end can deliver." See §2.6.
- **2026-10-13 — Snooze has a visible control on the phone.** The operator
  decided the phone's open card carries the same Snooze icon button as desktop,
  in its own header row; the swipe stays as the shortcut (§1.4). Its place
  is superseded below: Snooze is now a text action beneath Pin.
- **2026-10-13 — the desktop detail pane is filled by its card.** The operator
  decided the open card fills its pane up to a 720 px reading width, left-aligned
  with the pane's margin, with Snooze in the card's own header row and no
  collapse chevron (the card does not collapse on desktop).
  Superseded for Snooze's place by the next amendment.
- **2026-10-13 — Snooze is a text action beneath Pin.** The operator asked
  "shouldn't snooze be next to pin as a little minor button", then chose
  Apple's stacked primary-plus-lesser layout ("Continue" over "Not Now") over
  Material's side-by-side row: Pin stays the full-width primary, Snooze is a
  centred text action 16 px beneath it, and a Setting card carries the same
  action at its foot. The header's Snooze icon button is removed on phone and
  desktop; S and the phone swipe stay as shortcuts.
- **2026-10-13 — a Snoozed item reads as its Queue row.** The operator: "I
  think the snoozed items can have slightly more detail, kind of looking just
  like their original rows looked … we have room to show a little bit more in
  that screen." The Snoozed list draws each item with QueueRow's snoozed state
  (glyph, title, kind pill, magnitude and cause), plus Until and Restore.
  *Amended 2026-10-14:* the cause is gone from every row, Snoozed included,
  so a Snoozed row reads glyph, title, magnitude, plus Until and Restore.
- **2026-10-13 — the state pill is a tinted tag, and kinds take no pill.** The
  operator: "I don't like that the restore button and the pattern pill look
  extremely similar … that goes for all of them." Of three treatments, the
  borderless tinted tag was chosen and the leading dot rejected ("I really
  don't like the dot"); see §2.2 State pill. The Pattern and Setting pills are
  removed: "we're already indicating patterns vs. settings with a little icon
  next to the row." The row's kind glyph is named Pattern or Setting for
  assistive tech, so the kind is still said in words.
- **2026-10-13 — only settings have a range.** The operator: "Only settings
  should have a range." The Range line leaves the Pattern card; Uncertain
  (ADR 485) carries a pattern's confidence, and §1.5 Range now means a
  Setting's estimate interval. On the same card's Range line the operator saw
  the caption "looks odd, like it's off-centered and just kind of like a
  different text than the numbers it's describing": it was centred beside a
  larger value. §2.2 now sets the caption + value pair: stacked, or inline on
  one baseline.
- **2026-10-13 — the open Pattern card carries an impact line.** The operator
  asked whether each item could carry "a very brief impact indicator for the
  glucose impact", and chose the open card over the collapsed row. Under the
  magnitude: "Peak 227 · Typical 164 mg/dL" for a high Pattern, Nadir for a low
  one, read from the Pattern's case file (the matched and comparison cohorts'
  median traces after the anchor). A Pattern the case file serves no
  comparison for shows no line. Peak, Nadir and Typical join §1.5.
- **2026-10-13 — a pattern with no attributed cause keeps its colour.** The
  operator, on Overnight lows drawn in a neutral fill: "Wouldn't we just use
  that yellow for the single cause? Like the non-striped, non-banded yellow?"
  Its occurrences now take the solid tone a single cause takes (§4.2
  CauseWaffle); the legend still names only the base cells.
- **2026-10-13 — a Focus is tracked like a Trial.** The operator, seeing the
  Focus card carry only its title: "why doesn't focus have any kind of data
  tracking to go with it?", then "update it, just like the trial." The Focus
  card now shows how often the habit happened before → after, its meals
  counted against the engine's gate as ticks, the result the engine serves
  for the habit, and Before/After for the outcomes its Pattern maps to and
  the glossary metrics (§4.2 ChangeCard).
- **2026-10-13 — a resolved change carries its deltas.** The operator:
  "Resolved trials and focuses both need to carry delta values with color
  indicators. And up-down arrows. I think we already have that in other
  elements of the design," and asked that the two be kept in sync. One Delta
  element (▲/▼, the amount, favourable or adverse colour) now serves both
  MetricFigure and ChangeCard. On a change, a row is green or red only where
  the engine judged that row better or worse; an unclear or context row moves
  in neutral ink (superseded 2026-10-19, colour shows direction, below: a row
  is green or red by the way it moved). Every derived difference is taken
  between the values as printed, so a delta always equals the numbers beside
  it.
- **2026-10-13 — the last change is one row** (superseded 2026-10-14 by
  Previous, below). The operator: "the previous
  change should show as a small row that can be extended … I guess we can
  leave a slot, like a one row small slot for previous change. but I'm not
  trying to maintain a queue of all past changes in a historical record." The
  most recently ended change is one disclosure row (what changed, when, its
  result) that expands in place into its ended card; there is only ever one.
- **2026-10-13 — the Overview never scrolls** (reversed 2026-10-14, below). The operator: "No scrolling
  for the overview page." It fits one 390 × 844 phone screen and a 1440 × 900
  desktop pane: three metrics to a row and a shorter glucose-profile plot on
  phone. A story fails if its page overflows. This narrows the one-page
  scrolling amendment above for this screen only.
- **2026-10-13 — one time-in-ranges bar, and quieter colours.** The operator
  chose one bar for the selected window over the brief's three ("one bar for
  the selected window as built"), and "quiet the colors down": on the Overview
  only Below 70 and Above 180 changes take red or green; every other change
  keeps a neutral arrow, as the brief had it. (The colour rule is superseded
  2026-10-19, colour shows direction, below; the one bar stands.)
- **2026-10-13 — charts take their container's width.** The operator: "fix
  the chart width to be responsive on desktop." The Setting card's evidence
  chart had stayed at its phone width inside a wide desktop card; every chart
  now measures its box and lays out to it (§2.2 Charts).
- **2026-10-13 — Not sure has a visible control on the phone.** The phone's
  Prompt reached Not sure only by a swipe, against §1.4's rule that a swipe is
  a shortcut, never the only way. Of the options put to the operator he chose
  the recommended one: "Your recommendations." Not sure is a text action
  centred beneath Yes · No · False low, as Snooze sits beneath Pin; the swipe
  stays as its shortcut, and desktop keeps its fourth answer (§1.4, §4.2
  PromptCard).
- **2026-10-13 — Day picks its day from a drop-down, and the days run
  gapless.** The operator, on the built Day: "It feels cramped on the phone. I
  think the ability to view different day … needs to be a drop-down or
  something; it should not be always visible," and "I think the days should
  chain together so it's like a gapless kind of view," and "on desktop, the
  current week is always visible, and you can drop down the month." Of two
  mocked options he chose "4. B". The week strip, the Month sheet and the
  desktop month pane are gone. The day in the header is the control that drops
  the month down as its weeks, each a DayRibbon (§4.2 DayRibbon) with every day's
  counts and %; picking a day closes it. Desktop is one pane, the selected
  week in view as a ribbon under the header (§1.3, §1.4).
- **2026-10-13 — the day's insulin, split.** The operator: "it would be nice
  to split correction from meal from Control-IQ and to really like split those
  numbers." Of two mocked options he chose "5. A": one stacked bar for the
  day's total, its parts labelled beneath in U and % — Basal (delivered),
  Meal, Correction and Control-IQ (its automatic boluses only). Beside Basal,
  outside the bar, one signed figure, delivered − Pump profile in U, which is
  negative when Control-IQ cuts or suspends basal: "Yeah, I think B sounds
  good because then we'll be able to see like programmed vs. delivered
  basal." The engine serves these through #492 (basal delivered, basal
  programmed, meal, correction, Control-IQ bolus, total); the bar waits for
  it (§4.2 InsulinBar). Insulin, Basal, Meal, Correction and Control-IQ join
  §1.5. The signed figure beside Basal was dropped before it shipped; see the
  next amendment.
- **2026-10-13 — the insulin bar as built.**
  Decisions on the built Day. Basal shows only what was delivered, its
  U and %, with no Pump profile figure beside it, signed or not: "for basal
  just show delivered amount I don't need the +/-". Each part and the total
  print their own value to one decimal, and each % is that part as printed ÷
  the total as printed, so the %s are not forced to sum to 100 (the
  operator: "your recs."). A third change, dropping the desktop week's
  traces after "Let's not duplicate data on tablet view though that's silly.
  why showing the same graphs twice", was reverted: the operator had read a
  phone-and-desktop composite as one desktop split pane ("my bad I actually
  misread the single screenshot with 3 renderings as a single desktop
  experience so I thought we had duplicated the [right] and left sides of a
  split pane"), and answered "yes restore the traces". The desktop week keeps
  its traces (§4.2 DayRibbon, InsulinBar).
- **2026-10-13 — the glossary lists only what the app prints.** The
  operator, on the Glossary page: "Looks good, though isn't 'cause' dropped
  from the frontend?" No built screen prints it. An audit of the text every
  screen renders (not names read only by assistive tech) found five more
  terms no screen prints, and §1.5 drops all six: Cause (no screen names a
  Pattern's cause by that word), Episode (the episode drill-in is deferred,
  §2.6), Prompt (Day calls its prompts "Lows"), Setting (only the Queue row's
  kind glyph names it, for assistive tech; the word stays allowed for that
  name), and the metrics Pre-meal and Post-meal 2 h (no screen shows them).
  The answers' definition no longer leans on "Prompt".
- **2026-10-13 — a quieter teal.** The operator: "I'm not loving the teal.
  The day tab especially on desktop looks like a candyland … just limit the
  saturation of the teal a bit." `--ui-meal` keeps its hue and lightness at
  half its chroma (OKLCH 0.76, 0.116 → 0.057): #3cc8c8 becomes #86bdbd, still
  7.90:1 on `--wk-surface` and 9.26:1 on `--wk-canvas` (§2.1). Only Day draws
  it: the meal and logged-carb marks and grams, and the insulin bar's Meal.
- **2026-10-13 — motion, a full swipe acts, and what opens also closes.**
  The library moves on three durations, 120 / 200 / 280 ms
  (`--ui-motion-fast`, `--ui-motion-standard`, `--ui-motion-emphasized`), and
  two easings that never overshoot (`--ui-ease-standard`,
  `--ui-ease-emphasized`): a sheet rises, a popover opens out of its arrow, a
  drill-down pushes in from the right and back from the left, a card or
  disclosure grows open in place, the bar rises, the month drops down, the
  next prompt comes in, skeletons shimmer, and a press lands at once. Motion
  only ever ends where the layout already rests; a screen that opens with
  something open shows it still. Under reduced motion nothing travels: every
  movement is an instant change or a fade of at most 120 ms, and the shimmer
  stops. Asked whether a full swipe should act, the operator chose "13. A":
  a Queue row released past half its reveal snoozes, with the same bar and
  Undo as Snooze; a Prompt released past half records Not sure and moves on;
  short of half either settles back (§1.4). Asked whether what opens should
  close in motion, he chose "14. A": sheets, popovers, the month, the bar and
  a collapsing card or disclosure leave in about 200 ms, the reverse of their
  opening on the standard easing, instantly or as a 120 ms fade under reduced
  motion.

- **2026-10-13 — a wordmark on the desktop rail, and the mark in the new
  colours.** No built screen printed "Harmonic", and the desk's orange mark
  went with the desk (#495). Of the options put to the operator, he chose a
  wordmark at the top of the desktop rail only: "B but I guess we should
  change from the existing orange huh?", then, for its colours, "A". The rail
  opens with the existing mark, an Inter capital H in a 24 px square of 6 px
  radius, with "Harmonic" at 11 px semibold beneath it, stacked like a rail
  item above Queue but not one: nothing to press. The square is `--wk-ink`
  with the H in `--wk-canvas`, and the name is `--wk-ink`, never the accent,
  which means interactive or selected. The phone's tab bar has no wordmark.
  The favicon is the same mark in `--primary` with the H in `--on-primary`;
  the page title stays "Harmonic" (§4.2 NavBar).

- **2026-10-13 — Settings loads and fails like every screen.** The screen
  inventory (§1.3) gave Settings no Loading or Error state: the lock had none,
  though its rows are read from the engine like every other screen's. As
  built (#495), Settings shows its title over a skeleton of the root list
  while its answers load, and its title, Unavailable and Retry when they
  cannot be read, as §1.2 has every other screen do. No new words.

- **2026-10-14 — a collapsed row drops its cause, and carries the impact as
  a delta.** On the collapsed rows the operator asked: "And why are we
  repeating labels here? … it's the same thing". That first dropped the cause
  from single-cause rows; the operator then decided: "drop the leading cause
  entirely." No collapsed row names a cause, whatever its Pattern's causes;
  the second line is the magnitude alone ("38 of 137 meals"), with the
  trailing impact value as below. The Snoozed list's rows follow, as they draw
  with QueueRow's snoozed state. The open card's waffle and legend are
  unchanged and still name the causes. *Amended 2026-10-14 (the charts,
  below):* the waffle is gone, and no Queue surface names a cause. On the impact, which the 2026-10-13 amendment had kept to the
  open card: "for the impact number I want a comparison. or a delta maybe?…",
  and of three mocked rows "the format of B is more to my liking". A Pattern
  row with an impact ends in a trailing value: Peak (high) or Nadir (low) as a
  caption on the title line, and beneath it, on the magnitude line, the shared
  Delta of the Pattern's own value minus Typical (each as the open card prints
  it), in mg/dL. The pair is stacked, left edges aligned (§2.2). The Delta is
  neutral ink: the engine judges neither cohort better or worse, so the arrow
  alone gives the direction (superseded 2026-10-19, colour shows direction,
  below: a higher Peak or a lower Nadir than Typical is red, the reverse
  green). Mock B's two flaws are not carried over: the
  value fits the row's two lines, so a row is the same height with or without
  it, and the chevron stays on the title line. A row with no impact (no case
  file, a standalone habit, a Setting) has no trailing value. The open card
  keeps its full "Peak 227 · Typical 164 mg/dL" line.

- **2026-10-14 — the selected tab's indicator is Material 3's pill.** The
  selected item showed a short bar above its icon. The operator: "this
  selected indicator should I think be underneath the icon on phone, and left
  or right on tablet and desktop. Unless apple or google design standards have
  other options which I'm open to." Of the options put to him he chose "A",
  Material 3's active indicator. A tinted pill sits behind the selected icon,
  64 x 32 px on the phone tab bar and 56 x 32 on the tablet/desktop rail, fully
  rounded, `--primary` at 18%, the icon centred in it and the label below.
  The icon and label keep the accent. The bar above the icon is gone. Targets
  stay 44 px, the badges stay top-right of the icon above the pill, and the
  rail wordmark is untouched. The pill fades and scales in over
  `--ui-motion-standard` on a selection change and is instant under reduced
  motion. The pill and label overflow the 44 px target by a few px, inside the
  existing spacing (§2.2 Tab bar / rail item).

- **2026-10-14 — the phone tab bar is shorter and its glyphs larger.** On
  his Android phone the operator found the tab bar "too tall. It's just
  there's too much dead space underneath the icons. And maybe the icons are
  too small?" The bar was 84 px with a fixed 34 px reserved under the items
  for an iPhone's home indicator, empty on a phone without one. The bar now
  matches Material 3 Expressive's flexible navigation bar: 64 px from its
  top rule, the 44 px items centred in it, then the device's own bottom inset
  and nothing more. The glyphs grow from 20 to 24 px, Material 3's
  navigation glyph, on the tab bar and the rail alike. The pill stays (he
  compared a filled icon with no pill and a pill, and the pill is current
  Material 3), as do the 11 px caption label and the 44 px target
  (§2.2 Tab bar / rail item, §4.1).

- **2026-10-14 — the selected day fills its column, and the month steps.** The
  operator, on the Day screen's month drop-down: "selected day is nearly
  impossible to see." The thin bar at the top of the selected day's column is
  gone. The whole column (weekday, date, its trace segment, counts and %)
  takes a `--primary` tint at 18% with a 7 px radius, as the NavBar's
  selection pill does, and its weekday and date are `--primary`; the trace and
  its glucose zone colours are unchanged and run on across the column, the
  tint behind them. The fill and the blue date both mark it, so selection
  keeps a position as well as a colour. It applies in the month drop-down and
  the desktop week alike (§4.2 DayRibbon). On the same screen: "and month
  left/right buttons are disabled." ‹ and › now step a month: ‹ is enabled
  while the month is after the first month with readings, › up to the latest.
  A month shows the drop-down's skeleton while it is read and, when it cannot
  be, Unavailable with Retry inside the drop-down. A day picked in another
  month opens that day, and on desktop the week in view follows the selected
  day across month boundaries.
- **2026-10-14 — the glucose profile follows the window; the recent-days strip
  is gone.** The operator, on a profile fixed at 30 days under a 14 / 30 / 90 d
  switch: "but then 30d and 90d don't switch it so it feels odd to me", then
  "21. B". The engine serves the profile for 14, 30 or 90 days
  (`/api/explore/time-of-day?days=`), the profile shows the selected window's,
  and the desktop's recent-days strip is removed. Day draws its days as
  DayRibbon, so the standalone DayTile goes with it (§4.2 DayRibbon,
  GlucoseProfile).
- **2026-10-14 — the Overview scrolls as one page.** The operator: "25. B for
  now sure. We can rethink later". This reverses the 2026-10-13 amendment "the
  Overview never scrolls": the Overview scrolls as every other screen does
  (§2.2 Scrolling), and the one-page rule stands, so nothing inside a component
  scrolls (§2.3 ban 6). The summary (the window switch and its date line, In
  range, the metrics and the glucose profile) is the first screenful at 390 ×
  844 and 1440 × 900; what follows it scrolls. The stories that failed on an
  overflowing page are removed.
- **2026-10-14 — an ISF estimate on the Overview.** Of the options put to the
  operator he chose "24 A", "26 B" and "28 A": a card below the summary, titled
  "ISF" with "estimate", drawing the selected window's evidence as an
  EvidenceChart: a dot per night's ISF fit, the Estimate line in its Range
  band, and the Current line. Beneath it, Estimate, Range and Fasting nights
  (the nights the estimate counts). The Uncertain tag when the engine flags the
  estimate wide. When the engine supports a change (its one ISF staging verdict),
  "current → recommended" stands above the chart as on the Queue's Setting card;
  otherwise there is no figure. The axis goes below 0 only when the Range does.
  Fasting joins §1.5; Estimate is a plain word, as the chart already prints it
  (§4.2 IsfCard).
- **2026-10-14 — an ISF the engine stages is queued, as the Overview's card.**
  The operator: "I think ISF can show up in the queue if there is an asserted
  change and then we just use the card design that we came up with basically
  or a slight modification thereof from the overview page. But I think, well,
  it can pretty much always exist on the overview page as an estimate, you
  know what I mean?" The engine queues ISF only when its one ISF staging
  verdict supports the change (ADR 504); a held, direction-only or
  unprogrammed ISF stays out of the Queue. A queued ISF's row is the Setting
  row with no time block (ISF is one fasting value): "ISF", then current →
  recommended. Open, it is the IsfCard in the Queue's frame: titled "ISF"
  alone, as its row is, with the figure, the fasting nights' EvidenceChart,
  Estimate, Range and Fasting nights, and the Setting card's Snooze at its
  foot. It is changed on the pump, so it has no other action. The Overview's
  ISF estimate card is unchanged and always shown (§4.2 QueueRow, SettingCard,
  IsfCard).
- **2026-10-14 — edge counts sit outside the plot.** The operator, on the
  nights beyond the axis ("‹ 3", "2 ›"): "clean up how those edge counts are
  handled, they collide with the data". A count now takes a gutter reserved at
  its end of the axis, which the axis and every mark stop short of, so it can
  never touch a dot, the band or a line. The EvidenceChart is shared, and the
  locked basal Setting card had the same collision (its counts were lifted
  over the end stacks, inside the plot), so it takes the same rule; a chart
  with no night beyond its axis reserves no gutter and draws as before (§4.2
  EvidenceChart).
- **2026-10-14 — each window against the period before it.** The operator:
  "do we even need those deltas? I think 14d should compare previous 14 MAYBE?"
  then "31 A, with the comparison named once in a place that makes sense." Each
  metric's change is now against the period of the same length just before the
  window (14 d against the 14 days before it, 30 against 30, 90 against 90),
  which the engine serves with each window's outcomes, by the same definitions.
  The colour rule is unchanged: only Below 70 and Above 180 take favourable or
  adverse colour (superseded 2026-10-19, colour shows direction, below: every
  metric's change is coloured by the way it moved). A previous period without data shows no changes (§4.2
  MetricFigure).
- **2026-10-14 — the window's date span, and the comparison named once.** The
  operator: "Name a date span entirely, not just a single 'to'". The header's
  "To 13 Oct" is gone; on the line under the window switch the window's first
  and last served days print as a span, then the comparison:
  "30 Sep – 13 Oct · vs previous 14 d". With no data before the window, the
  span stands alone. "vs" and "previous" are plain words (§1.2, §4.2
  ScreenHeader).

- **2026-10-14 — the Day chart's basal lane and the engine's marks, as the
  desk drew them.** The operator, on the redesigned Day chart: "basal lane is
  nearly useless. can't read shit." then "honestly steal from the desk,
  whatever we currently have for the day graph is pretty good". He added
  "Including seeing event triggers." and "by event triggers I also mean
  ENGINE DATA". The desk's daily chart drew basal not as a rate but as its
  difference from the programmed rate, around a zero line, with the engine's
  findings as marks at their time named in its Episode Log; the redesign's
  lane drew the delivered area under a 30 px scale, where a Control-IQ change
  of a few tenths of a unit was a pixel. §4.2 DayChart now draws:
  - **Basal against the Pump profile.** The lane is 72 px on desktop and
    56 px on the phone (the desk's 13 % of its chart), and its zero line is
    the Pump profile, dashed. Where Control-IQ delivered more than programmed
    a bar rises above the line in body ink; less, a lighter grey bar hangs
    below; nothing delivered (any run of zero-rate rows, as the desk keyed
    it) reaches down by the whole programmed rate, hatched, and is a
    **Suspend**, which joins §1.5. Slots of one difference merge into one bar
    per held command, a gap stays empty, and the linear scale is at least
    0.3 U/h each side with 15 % headroom, its two signed ticks labelled
    ("+1.7 U/h", "−1.4"). Above and below are told apart by side as well as
    tone. Legend: Basal (both tones), Pump profile (the dashed line), and
    Suspend (hatched) on a day that has one. To keep the Day pane inside
    its 1440 × 900 frame (Appendix §2, rule 7) with the taller lane and the
    Pattern row, the desktop glucose plot gives up 55 px (260 → 205 px),
    close to the desk's own three to one of glucose to basal; the phone's
    plot is unchanged.
  - **The engine's marks.** Each moment the engine counted toward a habit on
    that day, read from `/api/model-view?date=` (the desk's own read), takes
    the Pattern glyph on a new top row of the marks lane, at its time, above
    the bolus and carbs rows. A moment that drove its episode's habit
    (`state` fired) is named by the episode's served `lever_title`; one
    another habit's episode claimed (`outranked`) by the served titles of the
    verdicts it matched itself. Nothing the engine only checked, or found
    clean, is marked. The names are visible, never hovered (§1.4): a bolus
    the engine counted carries them in its event-list row ("13:10 Meal ·
    Carb undercount  30 g  3.53 U"), and any other moment (a low, a high) is
    its own row, the Pattern glyph, its habits and its reading in mg/dL.
    The habits the engine is cutting (Meal bolus fell short, High-carb
    sequence, Repeat eating) are never marked. Legend: Pattern, on a day
    that has one.
    *Amended 2026-10-14 (every finding of the day, below):* the engine now
    serves which moments are marked, and the frontend reads no anchor state.
  - **Not carried over.** The desk's hover tooltip (the delivered and
    programmed rates, the command's length): §1.4 bans hover-only content,
    and the signed scale and the bars carry the same reading. Its rate
    source, which the timeline serves as `basal[].delivery_type`: the desk
    drew it nowhere but the tooltip, and a zero rate already shows a
    suspend. Its fasting and exercise ribbons and its other pump-event pins
    (User Suspended, Exercise): fasting is not a §1.5 term, the simulated
    wearer the stories draw serves no Exercise or User Suspended event to
    check them against, and a user suspension already reads as a Suspend in
    the basal lane. The phone's collapsed basal accordion: the lane stays
    open on the phone, since nothing on Day is hover- or tap-revealed.
    Episodes, the desk's near-miss rings and its rescue mark stay out with
    the episode drill-in (§2.6).

- **2026-10-14 — every finding of the day is marked.** The operator, on a Day
  where some of the engine's findings showed and others did not: "Making sure
  that all episode, all engine lever findings have a little marker somewhere
  on the graph showing, or an event underneath as well, saying over-treated
  low or carb under delivery or whatever it might be, just so the user could
  see, oh, those are the events that the engine's finding. I think that's the
  smallest shape of this change." No hover, no tap, no popover, no episode
  browser.
  - **What is marked.** Every moment on that calendar day the engine counted
    toward a habit, as `/api/model-view?date=` now serves them in `findings`:
    a moment that drove its episode, one whose own classifier matched while
    another drove it (claimed), and the low a Correction stacking reached,
    which the Lows after correcting highs Pattern counts. Each carries the
    habits it counts toward, by their served titles. The engine serves the
    list; Day reads no anchor state and keeps no list of habits of its own.
  - **Two gaps closed.** A finding whose episode resolves after midnight (an
    evening low, a late meal) reached no day: the old read placed the episode
    on the day it resolves, and Day kept only that day's moments. It is now
    the finding of the day it happened on. And the low a Correction stacking
    reached was unmarked, though its Pattern counts it.
  - **How it is drawn is unchanged** (the amendment above): the Pattern glyph
    on the marks lane's top row at its time; a bolus it counted names the
    habits on its event row ("12:00 Meal · Carb undercount"); any other moment
    is its own Pattern row with its habits and its reading in mg/dL; two in
    one minute (a meal and the suspend it owns) share one mark and one row.
  - **Not marked**, because the engine counted nothing there: a near-miss, a
    clean or a no-data moment. Not a habit finding, so not on this chart: the
    Prompts (Day's Lows row already carries them), a pre-empted low, and the
    nights and meal blocks a setting is read from. No new words: every name
    is a served habit title.

- **2026-10-14 — a Token field in Settings.** The server gates every read on
  the API token it was started with, and the app learned it only from the
  one-time `/#token=` link, so a new browser showed Unavailable on every
  screen with nowhere to enter it. The operator: "keep it really simple:
  token field and settings, that's it." Under the Settings root list, one
  group holds a Token row, a password field (ListRow's field row, nothing
  shown back), and Save beneath it, the root's one primary, disabled while
  the field is empty. Save keeps the token where the client reads it and
  reads the app again. The field shows in Settings' Loading and Unavailable
  too, since a refused read is exactly when it is needed. No prompt, no
  modal, no sign-in screen and no new route; the `/#token=` link still works
  as before. "Token" joins the plain interface words (Settings labels).

- **2026-10-14 — Done on a Setting card (#518).** A Setting card had nothing to
  press once the person had programmed it, and Snooze means "not now". The
  operator: "have the user acknowledge, you know, I programmed this into my
  pump and only have it resurface if a pump sync occurs that contains data
  since the moment that they swiped, stating that the setting still hasn't
  changed." On a different value: "if I program something slightly different,
  for example, if I was given ... 0.82 and I was like, no, I'm gonna do 0.85.
  I'd prefer the trial. I don't want to see the old basal value." On scope:
  "one done per card, yeah ... I wouldn't want to have to enter a pump changes
  screen and say here's all the changes I did." So:
  - **Done** is a Setting card's one primary (basal, I:C and a queued ISF),
    full width at the card's foot where Pin sits on a Pattern card, with
    Snooze the centred text action 16 px beneath it, on phone and desktop. The
    phone row's swipe stays Snooze. The lock has no shortcut for a card's
    primary (Pin has none), so Done has none; ⌘Z undoes it on desktop as it
    undoes a snooze.
  - Done takes the card out of the Queue at once, and the TransientBar reads
    "Waiting for pump" with Undo, which puts it back.
  - Changes lists each Setting waiting for the pump under the caption "Waiting
    for pump", in the slot the Changes redesign (ADR 524) keeps between the
    current change and Previous: one ListRow each, its name and block over
    current → suggested, in the Previous rows' columns. A Setting leaves the
    list when the engine resolves it.
  - The engine resolves it on the first sync after the Done that carries pump
    data from after it. A setting that moved, to any value, is the pump change
    the Changes tab already shows as a Trial. A setting that did not move
    brings the card back to the Queue with the **Not on pump** StatePill on its
    row's title line and its card's title line, until the next change of that
    setting or a snooze.
  - The pill's tone is `--warn`, the token table's Warn: it asks the person to
    look again, without the Worse or Low red.
  Done, Waiting for pump and Not on pump join §1.5; Undo now also reverses a
  Done (§4.2 SettingCard, IsfCard, QueueRow, StatePill, TransientBar,
  ChangeCard's screen).

- **2026-10-14 — the Error row: a short served label, the raw text
  beneath.** A failed sync's served error is the raw text the fetch raised
  (a whole connection-pool message when the network is down), and as the
  row's inline value it ran off the right edge and over the "Error" label.
  The server now serves `status.last_error_label` beside `last_error`: one
  short label per way a fetch fails — No connection, Timed out, Sign-in
  refused, HTTP and its status code, Not set up, or Unknown. The Error row
  shows that label as its inline value, and the raw text beneath the label
  in meta ink at label size, broken at any character, so it wraps inside the
  row at every width and never reaches under the value. Both are served
  values, not app copy (§2.3 bans 1 and 7), and the frontend classifies
  nothing. Nothing is tapped open or hidden (§1.4). The Tandem Source failed
  stories serve a long error at phone and desktop and check the row holds it.

- **2026-10-14 — the charts: traces on Patterns, one dot row and stat row on
  Settings, and the day's basal on the Overview** (ADR 523). The operator, on
  mock-ups of his own data: "I think the charts are better", then of the
  setting cards "They look wonderful. I love it. Perfect.", and for the basal
  card "I think the 48 slot".
  - **Pattern card.** A TraceChart replaces the CauseWaffle on every Pattern:
    each episode aligned at its start — a meal's bolus (−30 to 240 minutes),
    the correction a counted low followed (0 to 240), a low's nadir (0 to
    180) — glucose up, "Minutes" across, 70 and 180 as dotted lines. Typical
    is a grey median over its 25–75 band; the Pattern is each episode's own
    thin trace in its glucose colour when there are eight or fewer, else its
    coloured median over its band; legend Pattern and Typical. An episode
    missing its early readings is left off, never drawn from part-way. No
    caption. The engine serves the episodes and every band; the card draws
    them and computes none. Typical for Lows after correcting highs is now
    every other lone correction, and for Highs after treating lows every
    other low. The impact line and the row's delta read the same served
    medians, so the number is a point on the chart. The waffle and its
    legend are gone, so the Queue names no cause anywhere.
  - **Setting cards.** Basal, I:C and ISF draw one EvidenceChart: one row of
    dots, one per night (basal's delivered rate), counted meal run (I:C's
    ratio) or fasting night (the ISF's fit), spread either side of the row
    where they would touch; Current dashed, Estimate solid over its Range
    band; dots inside the range bright, outside receded; dots beyond the
    axis counted at its edge; beneath the ticks the axis names itself
    ("Basal · U/h"). Every setting card ends in one stat row, in the same
    order and place: Estimate, Range, then Nights, Meal runs or Fasting
    nights, each a served count. Pin's place on a Setting card is Done (#518).
    "Meal runs" and "Minutes" are plain interface words.
  - **Overview.** A basal estimate card, the ISF card's size, beside it on
    desktop and under it on the phone, over the selected window: the day's 48
    half-hour slots, the programmed rate a dashed step, each slot's median
    clean delivered rate a solid tick over its range, a slot the analyzer
    stages a move for marked ▲ or ▼ above it; legend Current, Estimate,
    Range. "Basal estimate", as the ISF card is "ISF estimate".
  - **One chart family.** The trace chart, the dot row and the basal day
    share one scale and path module and one stylesheet, and the Changes
    trace (ADR 524) draws its bands and gap-broken lines with the same module.
  - **Desktop Queue list.** 440 px wide, from 400, so a row's title and its
    trailing value share one line for every Pattern title. A title still too
    long for its column beside the value (a narrower phone, wider type) is cut
    with an ellipsis on that one line, so a row stays two lines and the same
    height with or without the value; the open card prints it whole.

- **2026-10-14 — answers kept across visits, and stale beats blank (#522).**
  On the home server every screen waited on the engine, on every visit and
  every refresh. The operator: "we definitely need some kind of caching ...
  Like hot loading on a refresh". Three behaviours change; no component,
  word or route is added.
  - *A tab revisited draws at once.* What a tab read stays on screen when the
    person leaves and comes back, with no skeleton and no read (as built in
    #495, now binding).
  - *A refresh draws the last answers at once.* Each tab's answers are kept in
    this browser, for this server's token only, and a refresh draws them
    immediately while the engine is read again behind them; the screen
    updates when the new answers land. A tab never read in this browser shows
    its Loading state as before. A new token (Settings, or the `/#token=`
    link) forgets everything kept under the last one.
  - *Stale.* When reading a screen's answers again fails, the screen keeps
    them and its title row shows "Unavailable" and **Retry**, §1.2's own
    label and action, in place of its trailing control; the rest of the
    screen is unchanged. On Day that slot also holds the day control and
    "+ Log carbs", so they return when Retry succeeds. A screen with nothing
    to keep still shows Unavailable alone (§1.2). Every screen's inventory
    (§1.3) gains this state; its stories are each screen's Stale pair.

- **2026-10-14 — Changes leads with the current change, and keeps every
  previous one.** The operator reviewed mocks of the redesigned Changes screen
  drawn from his own history: "This all looks really good, like really good."
  On the basal Trial: "it might be also helpful just to see how active Control
  IQ was before versus after. Because that's kind of why you're doing it." On
  the numbers: "we don't need to make it look like a table, but the data
  should align like a table." He chose CV, the glossary's spread term, over the
  mock's SD. Built in #524 (ADR 524); §1.1, §1.3 and §4.2 follow.
  - **The current change leads.** Its ChangeCard: the setting's name and
    block as the title ("I:C 11:00–14:00", the glossary's short names, as the
    Pump profile prints them), the state pill on that line, the date beneath,
    before → after per block (a whole-profile switch names each setting it
    moved), and the data collected: Days, "n of N", and for a carb ratio Trial
    Meals before and Meals after. End stays its compact secondary action.
  - **What the change did, in modules beneath it**, each a served value of the
    Trial's own comparison and its own population: the glucose trace for the
    changed block (ChangeTrace: before grey, after in the accent, each a median
    over its 25–75% band, or each episode on its own under three; a basal
    Trial by clock time across its block, a carb ratio Trial at each in-block
    meal bolus from −30 to 240 minutes, an episode with no reading before its
    bolus left off); In range / Below 70 / Above 180; Mean / GMI / CV; and for
    a basal Trial, Basal vs Pump profile: the delivered rate and the share of
    the time Control-IQ delivered above and below the programmed rate
    (ChangeMetrics). A Focus keeps its locked card.
  - **Aligned like a table.** Every before → after, its unit and its Δ sit in
    fixed columns in tabular numerals, the same in every module and in the
    Previous list; no rules or cells are drawn.
  - **Previous.** The last change's disclosure row becomes "Previous" with how
    many there are, which drills down (§2.2, as Day's Lows) to every previous
    change, newest first, with no cutoff: its setting and block, its date,
    what moved before → after, and its result where its ending saved one. A
    Focus ended is a previous change too, named by its Pattern. This reverses
    the 2026-10-13 "not trying to maintain a queue of all past changes".
  - **Waiting for pump.** A slot is kept between the current change and
    Previous for the settings the person has said they changed and the pump
    has not shown yet (feat/setting-done, not merged when this was built).
  - **Plain interface words:** Previous, Delivered, Minutes and Meals (§2.5,
    2026-10-13); every domain term is §1.5's (Basal, Pump profile, I:C, ISF,
    In range, Below 70, Above 180, Mean, GMI, CV).

- **2026-10-14 — Rises join Day (#529).** The engine already asked about a
  climb with no bolus or carbs logged before it, a possible missed meal, and
  the app dropped it: the live adapter kept only the lows. Of the options put
  to the operator (Q20) he chose A: Day asks about those too, as Rises. Built
  on the locked Day screen; §1.1, §1.3, §1.4, §1.5 and §4.2 follow.
  - **A Rises row under the Lows row.** "▲ Rises · N" sits under "▼ Lows · N"
    in the same group, each hidden at none; the Day badge counts both. Rises
    opens the same one-at-a-time view as Lows (§2.2 drill-down, under
    "‹ Day"), titled Rises, its place "n / N" among the rises; past the last
    it returns to Day.
  - **A Rise is a PromptCard** (§4.2): "▲ Rise · <date> <time> · <mg/dL>",
    the date, time and reading of its peak, in the peak's zone tone; the
    readings around it over the 180 line, the peak ringed at its time. Under
    "Carbs": Yes · No, with Not sure beneath on the phone as the text action
    and the swipe, and Yes · No · Not sure on desktop. No False low: a rise
    has no low reading to call invalid.
  - **Answered as a low is.** Every answer posts to `/api/prompts/answer` with
    the rise's own identity (`missed-meal`, its `anchor_t`); Yes records carbs
    of unknown grams at once and the grams typed after it go on the entry it
    created, as for a low.
  - **The server serves what the card draws.** Each prompt now carries
    `key_t`, the time of its reading (a rise's peak, a low's nadir), and a
    rise's readings run on to its peak when it peaks more than two hours
    after it began. The frontend finds no peak and derives no time. The live
    adapter keeps each prompt as its card draws it, so the browser remembers
    no question or context sentence (§2.5, 2026-10-14 answers kept).
  - **Words.** "Rise" joins §1.5. "Lows" and "Rises" are the rows' labels,
    the plurals of the Low and the Rise they list.

- **2026-10-19 — a standalone habit is its own Queue card (#528).** The engine
  queues a habit no Pattern owns, the missed meal ("Missed / unannounced
  meal"), and the Queue drew none: it dropped every habit. The operator had
  chosen a habit card with an occurrence chart (Q23 = A). On its open
  questions he decided: the count leads in a Pattern's form, "N of M"; the
  approved trace chart; no Uncertain unless the engine serves one; and habits
  get their own Focus key. On its overlap with Day's Rises: "Day is just a
  place to explore things." On when, correcting an earlier note that it waits
  for the drill-down: "The standalone habit card can be built. Now." Only the
  cause choice on Pin for a multi-cause Pattern waits for the drill-down
  (#532). Built in #528 (ADR 528); §1.1, §1.3, §1.5, §2.2 and §4.2 follow.
  - **The row** is a Pattern row with the Habit glyph, a loop of two arrows,
    named "Habit" for assistive tech. Its second line is the count, "2 of 6
    highs": the episodes the habit claims of its own denominator and noun, as
    its case file serves them. It has no trailing value, as the 2026-10-14
    amendment already had it for a standalone habit.
  - **The card** is the PatternCard (§4.2 HabitCard): the count in figure
    type, the TraceChart, and Pin, with Snooze centred beneath it. The chart
    aligns each episode the habit claims at its start against Typical. For a
    missed meal that is each rise at its detected onset, against the meals
    bolused for, each at its bolus. It spans −60 to 300 minutes, the habit's
    own comparison window. Eight or fewer episodes are thin traces; more are
    the habit's median over its band. The legend names the episodes "Habit".
    The engine serves the episodes, the bands and the count, and the card
    computes none.
  - **No Uncertain and no impact line.** The engine's Uncertain verdict (ADR
    485) is a Pattern's admission at its low end, and it serves none for a
    habit, so the card carries no tag. The impact line stays a Pattern's.
  - **Pin** starts a Focus on the habit itself, kept under the habit's own key
    (`habit:missed_meal`), never through a Pattern. Pinned, the card shows the
    Focus pill in Pin's place with Snooze beneath, as a PatternCard does.
    Pinning a Pattern is unchanged: a Pattern with several habits still pins
    its first, and a cause chooser waits for the drill-down (#532).
  - **On Changes** a habit's Focus is followed as a Pattern's is. The habit is
    the title, with its date beside it and no Pattern name, because it has
    none. Previous names it by the habit.
  - **Words.** "Habit" joins §1.5: the legend prints it and the glyph is named
    it.

- **2026-10-19 — Meal size on the Overview (#501).** #499 dropped the engine's
  eating-sequence detectors, and the question they answered, how much more
  glucose climbs after a bigger meal, came back as a report. An analysis of the
  operator's own sixteen weeks (562 meals) found bigger meals climb higher and
  peak later, and the landing at three to four hours mostly flat but for 60 g
  and over. Shown the mock, the operator: "that meal size card is nice. Hell
  yeah." and "let's build the meal size card". On the mock's explanatory text
  ("each dot a meal"), he asked for none of it on the card: title, axis and
  column labels and values only. Built on the locked Overview screen (ADR 501);
  §1.1, §1.3, §1.5 and §4.2 follow.
  - **Where.** A card below the ISF and basal estimates, their size: under the
    basal card on the phone, in the next row of their two columns on desktop.
    It is a report, never a Queue item, a Focus or a setting move, and has
    nothing to act on.
  - **One window, named in the title.** The card always reads the last 90
    days, whatever the window switch shows: at 14 or 30 days the 60 g+ size
    would hold a handful of meals. The title is "Meal size" with "90 d" in
    meta ink on its baseline, the served window, as the ISF card's "estimate".
  - **Which meals.** The engine's own meals (a first carb bolus of at least
    10 g and its same-meal top-ups) that began at or under 180 mg/dL, the last
    reading in the quarter hour before the bolus, and that the Late bolus
    classifier found flat before the bolus. A meal bolused into a rise is left
    out by that verdict, never by a slope rule of the card's own. The engine
    serves the meals and every statistic; the card computes none.
  - **The chart.** The setting cards' dot row, one row per size (<25 g,
    25–39 g, 40–59 g, 60 g+) on one shared axis: a dot per meal at its Climb,
    spread either side of its row where dots would touch, the size's 25–75%
    a neutral band behind them and its median a tick across them, dots inside
    the band bright and the rest receded; a zero line; beneath the ticks
    "Climb · mg/dL". Legend, glyph and one word each: Meal, Median, 25–75%.
    Neutral ink, not the accent: a report's median is no setting's estimate.
  - **The table beneath**, aligned like a table with no rules or cells: each
    size over how many meals it counts ("70 meals"); then the medians Climb
    (mg/dL), To peak (min) and At 3 h (mg/dL), each caption over its unit. At
    3 h is read only from the meals no later meal followed within three hours,
    so its own count sits beneath it, and every count names the population of
    the number above it. A size with no meal keeps its row, "–" for each
    median.
  - **No data, loading, stale.** No meal counted: "No data" under the title.
    Not yet read: the card's skeleton. Stale: the screen's (§2.5, 2026-10-14
    answers kept).
  - **Words.** Meal size, Climb, To peak and At 3 h join §1.5, and Median's
    meaning widens to a size's meals. "min" is a unit, as "d" is. "Rise" is
    already the unbolused high's term, so the card never uses it.
- **2026-10-19 — a maturing Trial shows its data as it forms (#554).** On his
  own carb ratio Trial, five days in, the operator's Changes screen showed only
  the head card and the Previous row: "Can we work on the PR to get this page
  useful?" The approved mock (his data, two days in) had shown every module.
  Confirming the intent, he said: "I want to be able to see the data as it's
  forming." The engine had withheld the comparison for a
  reason of its own (ADR 554); this amendment settles what the screen does
  with a comparison still forming. Built on the locked Changes screen (ADR
  554); §1.3 and §4.2 follow.
  - **Every module, live.** A maturing Trial draws Meals before and after,
    the trace and every metric module over what its after period has read so
    far, as a matured one does.
  - **Each module's n.** Each glucose module (In range / Below 70 / Above 180;
    Mean / GMI / CV) closes with a quiet "Readings" row, before → after in the
    shared columns, with no unit and no Δ: the readings its rows are read
    from. Days "n of N", the meals and the trace legend's episodes already
    carry theirs.
  - **Only the verdict waits.** The pill stays Maturing, no result is shown,
    and no Δ is toned until the Trial has matured, whatever the engine has
    already judged; the arrow and the amount stay, in neutral ink. (The
    untoned Δ is superseded the same day, colour shows direction, below:
    each Δ takes its direction's colour while the Trial matures. The pill
    and the withheld result stand.)
  - **An after with nothing read yet is empty, not missing.** In the hours
    after a change the screen shows the before values beside a blank after,
    with no Δ, Meals after 0 and the trace legend's "After 0"; the trace
    draws the before period alone.
  - **Words.** "Readings" joins the plain interface words (§2.5, 2026-10-13).
- **2026-10-19 — colour shows direction (#558).** A maturing Trial's every Δ
  was grey, even In range up seven points. The operator: "Color shows
  direction. We can have vaguely good or bad changes that should indicate
  that they're good or bad via color plus arrow regardless of whether the
  change itself should be kept or not. those are separate". Built on the
  locked Changes, Overview and Queue screens; §1.3 and §4.2 follow.
  - **Every Δ, one rule.** A Δ is green (`--wk-status-favorable`) where its
    value moved the good way for its metric and red (`--wk-status-adverse`)
    where it moved the bad way, the ▲ or ▼ saying the same thing. It is
    neutral ink with no arrow where it prints unchanged, and neutral ink with
    its arrow where neither way is better. The rule holds wherever a Δ is
    drawn: Changes' modules, maturing or matured; a Focus's habit share and
    outcomes; the Overview's metrics against the previous period; a Queue
    row's Peak or Nadir against Typical.
  - **The good ways.** In range up; Below 70, Above 180, Mean, GMI and CV
    down; Peak down; Nadir up; how often a Focus's habit happened down (the
    way the engine assesses that rate). Neither way is better for a basal
    Trial's Delivered, Above and Below against the Pump profile. The table
    has one home in the library (`frontend/ui/direction.ts`), which Changes,
    the Overview and the Queue all read. The engine serves no direction per
    metric, so no served shape changes and no ADR is owed.
  - **The verdict is the pill's.** Better / Worse / Unclear stays the
    engine's result, in the state pill, and still waits until a Trial has
    matured. Colour never stands for it: an Unclear Trial can show green and
    red rows, and a Better one a red row.
  - **Counts carry no Δ.** Readings, Meals before / after and Days stay
    without one.
  - **Supersedes** the 2026-10-13 rule that a change row is coloured only
    where the engine judged it, the 2026-10-13 Overview rule that only Below
    70 and Above 180 take colour ("quiet the colors down"), the 2026-10-14
    neutral Queue impact, and the 2026-10-19 (#554) untoned Δ while a Trial
    matures. Everything else in those amendments stands.

- **2026-10-19 — Meal size fits beside the estimates (#559).** On the
  built card, the operator: "meal size card is way too big and doesn't match
  the others color or dimensionally", and that it "doesn't really match the
  mockup". On desktop it stood three times the ISF and basal cards' height,
  alone in its row, in a neutral grey band and white tick. The card now
  follows the approved mock in the setting cards' colours and size:
  - **Its row.** On desktop it spans the row beneath the ISF and basal
    estimates, and every row of the cards is one height, which the estimates
    set (`grid-auto-rows: 1fr`). The grid keeps the lock's two columns, the
    estimates keep their half, and no row is left half empty. Its content
    fits inside that height; the Overview's story asserts both. Phone: one
    column, in proportion with the estimates.
  - **Each size a thin strip**, about a line of text tall: its meals as small,
    half-transparent dots, spread at most a dot either side by the chart
    family's one beeswarm and left to overlap past that; its 25–75% (Range) a
    thick line in its colour; its median a short ink tick, as the mock draws
    it. Dots inside the Range draw brighter, the rest recede, as on the ISF
    card. Faint grid lines at the ticks, a stronger one at 0.
  - **Colour.** The sizes take a sequential ramp of the estimate blue mixed
    with ink (40, 60, 80 and 100 %), the smallest lightest, so the card reads
    in the ISF and basal cards' blue; each size's label carries its swatch.
    Not the warn tone for 60 g+: warn means "look again" (Not on pump), and
    the engine judges no size, so no size takes it.
  - **The numbers on the rows.** Wide (the desktop row), each size is one row
    aligned like a table: its swatch and bounds over its meal count, its
    strip, then Climb, Peak at and At 3 h, At 3 h over its own meal count.
    Narrow (the phone), the strips stand together and the same rows follow
    beneath them, as in the mock. Values are signed, "+24" and "−6" with a
    true minus; the old "-6" read as "- 6". The count stays "85 meals" in
    meta ink at caption size, the app's own count wording ("38 of 137
    meals"), not the mock's "n 85": "n" is no word the app prints.
  - **The legend** is the setting cards' style and wording: Meal, Median,
    Range, on the line beneath the axis with "Climb · mg/dL". "To peak"
    becomes "Peak at", the mock's column; Range's meaning widens to a size's
    middle half. The mock's caption and footnote sentences stay off (§2.3
    ban 1).
  - **The title** is unchanged: "Meal size" in the setting cards' strong title
    style with "90 d" in their meta slot, as "ISF estimate".

- **2026-10-19 — the Meal size Range stands out, and the card follows the
  window (#565).** On his phone, of the fitted card: "The range is
  impossible to see." Its 25–75% line ran through dots of its own light blue,
  so a dense row read as one blob. Two treatments were rendered on the
  densest synthetic rows and a sparse store: the Range on a halo above the
  dots, and the Range on its own track beneath them. The halo is kept: it
  reads as clearly, and the track adds a tenth of a row to every size,
  which would push the desktop card past the estimates' height.
  - **The dots step back.** Smaller (2.25 px), neutral grey, half as opaque;
    those inside the Range a little brighter.
  - **The Range and the median stand in front.** Above the dots, the Range is
    a 5 px line in its size's shade of the estimate blue, and the median a
    short ink tick across the strip. Each rides on a halo of the card's
    surface, so no dot runs into it. The legend's Meal and Range keys match.
  - **The window.** The operator: "don't repeat the days, the user already
    picked days in the picker above this". The card now reads the window the
    Overview's 14 / 30 / 90 d switch shows, as the ISF and basal estimates
    do, and the title is "Meal size" alone, as they print no window. This
    reverses the 2026-10-19 amendment's one fixed 90 days: a short window
    holds few meals, and each size already shows how many.

- **2026-10-19 — no inset on Firefox for Android (#567).** The operator,
  with a screenshot of the phone tab bar, "firefox on android": about 60 px
  of empty bar still sat between the labels and the system navigation bar
  (3-button navigation, a normal tab). Chrome on the same phone was right.
  Firefox for Android draws no page under the system navigation bar (Mozilla
  bug 1813454, open). Since Firefox 150 it still reports that bar's height
  as the bottom safe-area inset while its address bar is at the top. Mozilla
  bug 2057232 (open, regressed by bug 1994149) measures 48.3 px with 3-button
  navigation and 24.15 px with gestures. The bar took that inset, so it
  reserved the navigation bar a second time. Its root was not the cause: it
  is `100dvh`, which equals the visible height in every engine tested. On
  Gecko the bar now takes no device inset, so it is 64 px on Firefox for
  Android. Every other engine keeps the inset it reports: an iPhone's home
  indicator (WebKit, in every iPhone browser), and Chrome's edge-to-edge
  inset. `viewport-fit=cover` stays: Gecko reads it only to set the
  display-cutout mode, never to decide the CSS inset, so dropping it would
  not have moved the bar. This is revisited if Firefox for Android starts
  drawing pages under the navigation bar (bug 1813454). The NavBar stories,
  the five phone screens and the Queue's HomeIndicatorPhone each assert the
  bar is 64 px plus its simulated inset, its items 10 px above that inset,
  and nothing below it (§2.2 Tab bar / rail item, §4.2 NavBar).

- **2026-10-19 — Meal size draws no dots (#570).** Of the merged card, the
  operator: "those meal dots look like weird artifacts not actual data", and
  his decision: "drop the dots". Each size's strip now draws only what the
  engine serves for the size:
  - **A whisker** from the 10th to the 90th percentile of its Climbs, thin
    and capped at both ends, in its shade of the estimate blue.
  - **The Range**, its 25th to 75th, the thick line over it.
  - **The median**, the short ink tick on top.
  No meal is drawn on its own, so the halo #565 put behind the Range and the
  tick goes with the dots it kept them apart from. The strip shrinks from
  about 21 to 14 px, and the desktop card stays the estimates' height. The
  legend reads Median, Range, 10–90%. "10–90%" is a fixed scale name, as the
  glucose profile's legend prints it, so it needs no §1.5 entry. The engine
  now serves each size's count and its 10th and 90th percentiles, and no
  longer serves its meals one by one.

- **2026-10-19 — one meal count, and metrics that fit a phone (#575).** Two
  defects on the operator's phone (Firefox for Android) on a maturing carb
  ratio Trial. Built on the locked Changes screen; §1.3 and §4.2 follow.
  - **"The meal numbers disagree??"** The Trial card printed Meals before 74
    and after 5; the trace legend beneath it, Before 71 and After 4. The
    card counts every in-block meal. The trace leaves off a meal with no
    reading before its bolus, since it has no start to align (ADR 524, ADR
    554). One fact was shown over two populations. The legend now names the
    card's: an arm that left any meal off prints what it drew against the
    arm's meals, "Before 71 of 74", in the Days "n of N" style, "of N" in meta
    ink. An arm that drew every meal prints its count alone, which is
    already the card's. Both numbers are served (`views.<arm>.trace.episodes`
    and `denominators.<arm>.contributing_meals`, shown only where the served
    `left_off` is above zero), so the screen computes nothing, and the served
    shape is unchanged. Rejected: the card counting only the drawn meals,
    since its meals are the ones the result reads; and a separate "Left off"
    entry, a fourth count and a new phrase for the same fact.
  - **The screen's other counts already agree.** Each glucose module's
    Readings is the arm's one set of readings, which every row of both
    modules is read from. The card's Days is the Trial's maturity, "n of
    14", and is not a count of the trace's episodes; nights and days on the
    trace are never left off.
  - **"Jumbled rendering."** On a phone narrower than 390 px, the label
    column took only what the fixed value columns left, so "Above 180" ran
    into its before value and "Readings" into its count. The label column is
    now never narrower than the longest label (76 px, "Above 180" and
    "Delivered"), and the unit and Δ columns are as wide as "mg/dL" and
    "▲ 23.3" (46 and 48 px). A row is then one line from 296 px of module
    content, a 360 px phone. On a narrower module (a 320 px phone) each label
    stands on its own line above its values. The values keep their columns
    either way, and every module on the screen is one width, so before, →,
    after, unit and Δ each sit at one x in every module, as the operator
    asked on 2026-10-14 ("the data should align like a table").
  - **Checked at 320, 360 and 390 px.** A play measures every module's
    columns and fails if a column's x differs between modules or rows, or if
    any label, value, unit or Δ in a row overlaps another.

- **2026-10-20 — a tab screen does not print its own name (#583).** The
  operator: "the app doesn't need to repeat the section your on. I don't need
  to see "Queue" at the top of the queue when I also have queue selected on
  the bottom." and "we should fix that right now". Built on all five locked
  screens, in ScreenHeader alone; §4.2 follows.
  - **The rule.** A screen's title is not drawn where the nav already shows
    that section selected: the phone's tab bar and the desktop rail both name
    Queue, Changes, Overview, Day and Settings, so those five screens draw no
    title. The name stays each screen's h1, read by a screen reader and drawn
    as nothing.
  - **What stays.** The header keeps what it carries besides the name, on its
    one line. Day's line leads with its day ("Sun 25 May ⌄"), the words where
    the content starts, with "+ Log carbs" at its end (desktop: the Log carbs
    control). "Unavailable" and Retry keep their place at the line's end. A
    header with nothing else takes no height, and the content moves up: on a
    phone, the page starts 16 px under the top, the side margin.
  - **Sub-screens are unchanged.** The nav does not name a drill-down, so
    Snoozed, Previous, Tandem Source, Pump profile, Glossary, and Day's Lows
    and Rises keep "‹ Parent" and their title below it (§2.2 Drill-down).
  - **Checked at 390, 360 and 1440 px.** The stories assert each tab screen's
    h1 draws nothing, an empty header takes no height, Day's day starts its
    line, and each sub-screen's title draws at title size.

- **2026-10-20 — on desktop, a pane with no title starts at its top (#585).**
  After #583, the desktop Queue's ranking started 8 px below the open item
  beside it: the list kept the gap a screen leaves under its header's drawn
  line, though the line was gone. A header that draws nothing now leaves no
  gap under it, in ScreenHeader, so on desktop what follows it starts at its
  pane's top. The Queue's first row and the open item start level, and
  Changes, Overview and Settings start 8 px higher, all on one line. A drawn
  line (Day's day, Unavailable + Retry, a drill-down's title) keeps its gap.
  The phone is unchanged: its header sits alone in its fixed band, and the
  page still starts 16 px under the top. The desktop stories assert both
  Queue panes start at their tops, level, and each tab's content starts at
  its pane's top, at 1440 px.

- **2026-10-20 — the snooze bar loses its middle dot.** The transient bar
  after a snooze read "Snoozed · Until <date>"; it now reads "Snoozed until
  <date>", one phrase. The operator, on the drill-down's pinned pill, then
  the bar: "Drop the bullet on snoozed too." The Snoozed list's own "Until
  <date>" line is unchanged. §1.3 and §4.2 TransientBar follow; built with
  the drill-down (#532).

- **2026-10-20 — Pin is "Focus", and says so.** Tapping Pin swapped the button
  for the Focus pill and said nothing else, while the Focus it made appeared on
  Changes unannounced. The operator: "make it more clear that it's a focus or
  a trial or whatever. The "Pin -> Changes" integration in the app right now
  is shit." Decided (drill-down.md Q14 = A): the button reads "Focus", in
  Pin's place and size on every Pattern and habit card; tapping it shows the
  transient bar "Focus started" with the text action "Changes", which opens
  that tab, the same bar Snooze and Done use with an action where theirs
  have Undo. "Pin" leaves §1.5 and the control's name with the build, since
  the shipped app prints it until then and the Glossary page prints §1.5;
  "Focus" is already there. Done is unchanged: a Trial starts through the
  pump. Built with the drill-down (#532, #591); §1.3, §1.4, §1.5, §4.2
  PatternCard, HabitCard and TransientBar follow.

- **2026-10-20 — no ISF estimate, on the Overview or in the Queue (#564).**
  *Locked 2026-10-20; the operator: "Go for it. Locked".* Harmonic stops estimating ISF and stops advising a
  correction-factor move: no passive method identifies ISF under Control-IQ
  (ADR 564). The operator, on the Overview's grid without the ISF card,
  choosing among the options put to them: "5. A", the basal estimate across
  the first row and Meal size across the second, each row one height.
  - **Overview.** The ISF estimate card goes, with its states (supported
    change, held, Uncertain, nights beyond the axis). Below the summary, the
    basal estimate spans the cards' first row and Meal size the second, at
    one height (`grid-auto-rows: 1fr` stands); the grid keeps no half-empty
    row. Phone: one column, the basal estimate then Meal size, in proportion.
  - **Queue.** No queued ISF: no ISF row and no ISF card in the detail pane.
    A correction factor snoozed before this change is no Queue row, so the
    Snoozed list leaves it out, and its footer counts only the rows it
    lists.
  - **Changes is unchanged.** A correction-factor edit on the pump is still a
    Trial. Changes shows its before → after and its glucose modules, and the
    result pill reads better, worse or unclear from its In range, as it does
    for a target edit. Nothing about it advises keeping or changing the
    correction factor: the wearer decides (ADR 564 rule 4).
  - **The pump's ISF stays.** Settings · Pump profile keeps its ISF column,
    and §1.5 keeps "ISF". "Fasting" leaves §1.5 with the build (#564's
    slice A), since only the ISF card prints it ("Fasting nights") and the
    Glossary page prints §1.5 until then.
  - **Must survive** (each shown in a render or a story's play):
    - the 14 / 30 / 90 d switch moves the basal estimate and Meal size
      together (`Screens/Overview` choose 30);
    - every row of the cards one height, and none half empty, on desktop
      (`Screens/Overview` Estimates Desktop);
    - the phone's one column in proportion (`Screens/Overview` Estimates
      Phone);
    - the basal estimate's "No data" and skeleton, and every Meal size state
      (`BasalCard`, `MealSizeCard`, `Screens/Overview` No data);
    - the Overview as one scrolling page, the summary its first screenful
      (`Screens/Overview` Scrolled);
    - the basal and carb ratio Setting cards with Done, Undo, Not on pump and
      Snooze, and the Snoozed list's Restore (`Screens/Queue`);
    - a correction-factor Trial on Changes, with its before → after and its
      result pill (`Screens/Changes`).
  §1.1, §1.3, §1.5 and §4.2 QueueRow, SettingCard, EvidenceChart, IsfCard,
  BasalCard and MealSizeCard follow.

- **2026-10-20 — Meal size is a dot and a whisker per line (#602).** Of the
  shipped card, the operator: "it's a lot of information that doesn't tell a
  story." Two spreads stood side by side, Range and 10–90%, with nothing
  saying which was which or why; At 3 h carried a second meal count with no
  word for its population; each size's swatch only repeated its label.
  "Range" also misnamed the 25th–75th percentile: in statistics a range is
  lowest to highest. Of four mocks drawn from his own data (small multiples,
  two bars, a heat strip, every meal as a dot), his choice: "B is probably the
  best, in my opinion, on a phone screen." Then, one question at a time, he
  chose one spread labelled "25–75%", minutes to peak dropped ("Yeah, drop
  it."), and At 3 h's population printed beside its value. Shown the bars
  with the band behind Climb, he asked "Why is the range outside of the bar?
  ... Why doesn't the three hours thing have a bar? Like a range?": a bar is
  a length from 0 and a band is a position, so the 75th percentile always ran
  past the median's bar, and At 3 h had no spread at all. His answer: "it
  should be a whisker, shouldn't it?" Shown the dot-and-whisker card at both
  frames, he locked it: "Yeah, that looks great." Built on the locked
  Overview screen; §1.3, §1.5 and §4.2 follow.
  - **Each size, two lines** on one shared mg/dL axis with a stronger line at
    0, the size's bounds over its meal count at the row's start: **Climb**,
    then beneath it **At 3 h**. Each line is its median as a dot on a thin
    whisker, capped at both ends, from that line's 25th to its 75th
    percentile, Climb's in neutral ink and At 3 h's in the estimate blue.
    Every mark is a position on the axis; nothing is drawn as a length.
  - **The values** stand in one right-aligned column after the plot, each
    on its line, the signed median, "+24" and "−6" with a true minus.
  - **"25–75%"** names both whiskers, the AGP report's name for the middle
    half. It is a fixed scale name, as the glucose profile's "10–90%" is, and
    needs no §1.5 entry.
  - **At 3 h's population.** At 3 h is read only from the meals no later meal
    followed within three hours, its median and its whisker alike. Where that
    leaves any meal out, its value is followed, at caption size, by "n of N
    meals", "of N meals" in meta ink, N the size's meals (the style of §2.5
    2026-10-19 #575). Where it reads every meal, the value stands alone: the
    size's count already names its population.
  - **Gone:** the 10–90% whisker, the Range band, the median tick, Peak at,
    the size swatches and their colour ramp (§2.5 2026-10-19 #559), the
    column captions, and any subtitle (§2.3 ban 1). The legend is three keys,
    glyph and word each: a grey dot, Climb; a blue dot, At 3 h; a capped
    whisker, 25–75%; beside "mg/dL" beneath the axis. The two dots differ by
    their line's place in the row as well as by colour (§2.3 ban 4).
  - **States.** A line read from one meal: its dot, no whisker. A size of no
    meal: its row, "–" for each value. A size whose every meal had a later
    meal within three hours: its Climb line, "–" for At 3 h. No data, loading
    and stale are unchanged (§2.5, 2026-10-19 #501).
  - **Where and how big** is unchanged: the row after the basal estimate on
    desktop at its height, the next card on the phone (§2.5, 2026-10-20 #564).
  - **Served.** The engine adds each size's At 3 h 25th and 75th percentiles,
    from the same meals its median reads, and stops serving the Climb's 10th
    and 90th percentiles and the median minutes to peak, which only this card
    read.
  - **Words.** Range goes back to meaning only a Setting estimate's interval.
    Peak at leaves §1.5 with the build, as Pin does, since the shipped card
    prints it until then.
  - **Later, with the drill-down (#532), not in this change:** a size opened
    on its own as the median glucose curve from bolus to three hours with its
    25–75% band (the operator: "I could definitely see each individual chart
    for A becoming like a full-size thing that we get when we drill in"). The
    engine serves no such curve yet.

- **2026-10-23 — the phone's gestures (#612, #613).** Four decisions the
  operator took on 2026-10-23 (#612). The first is mocked as the
  `Foundations/Motion` → Snooze swipe story for him to replay before anything
  else changes; #614 builds the other three against this page. §1.3, §1.4 and
  §4.2 follow.
  1. **A smoother swipe** (ADR 613), one hook and one rule for a Queue row's
     Snooze and a Prompt's Not sure. A press becomes a swipe once it has
     moved 10 px and more across than down; a press that moves down first is
     the page's scroll for the rest of it, and never swipes. The row then
     follows the finger one to one up to its reveal, and past it with
     resistance: it moves 0.3 of the finger's further travel, the fraction
     the operator approved in the replay. It is never drawn right of rest. A
     release commits when the finger has travelled half the row's width, or
     is moving left faster than 500 px/s over its last 100 ms having
     travelled the reveal's full width; otherwise the row eases back over the
     emphasized duration on the standard easing. When the system takes the
     gesture (a pointer cancel) the row always eases back. This replaces the
     2026-10-13 motion amendment's rule of half the reveal. While a release
     would commit, the reveal is filled with the accent's tint (`--primary` at
     18%, its icon and label in the accent, the tab bar's indicator, §2.2),
     over the fast duration; it empties if the finger comes back. On a commit
     a Queue row leaves before it acts: it slides off to the left over the
     standard duration on a new accelerating easing, then its height closes
     over the emphasized duration on the standard easing so the rows below
     rise into its place, and only then is it snoozed and the bar rises. A
     Prompt records Not sure at release and keeps its exit, the next prompt
     coming in. The easing is `--ui-ease-accelerate`,
     `cubic-bezier(.3, 0, 1, 1)` (Material 3's standard-accelerate), which
     never overshoots: the 2026-10-13 motion amendment's two easings become
     three, and no duration is added. Under reduced motion nothing travels
     after release: a commit fades the row out where the finger left it over
     the fast duration and closes its height at once; an ease-back is
     instant.
  2. **An open card swipes to Snooze, and the phone has no Snooze text
     action.** An open Pattern, Setting or habit card swipes to Snooze as a
     row does, by the same rule, its reveal sized for the card. On the phone
     the Snooze text action beneath Focus or Done goes; desktop keeps it, with
     its shortcut S. The conflict was raised with the operator: §1.4's rule
     that a swipe is a shortcut, never the only way, and WCAG 2.5.7 (Dragging
     Movements), which asks for a single-pointer alternative to a drag. He
     kept the decision, so on the phone Snooze is reached only by a swipe.
     This supersedes, on the phone, the 2026-10-13 amendment headed "Snooze
     has a visible control on the phone".
  3. **The open card closes to its row.** On the phone the open card's
     chevron is a control: it closes the card to its row, leaving nothing
     open, and tapping the row opens it again. Closed is the screen's own
     state, not a preference: a tab change opens the top card again.
  4. **Day steps by a horizontal swipe.** A horizontal swipe on the Day body
     steps to the previous or the next day with data, its
     skeleton while that day loads, across month boundaries through the day
     navigator. The screen's edges are left to the platform's own gestures.
     The month drop-down is the visible equivalent on both layouts.

- **2026-10-23 — the phone trace legend holds one row, and the card is
  titled Climb by meal size (#611).** During a maturing carb ratio Trial, the
  meal trace's After key dropped alone onto a third row at 320 px, under
  Meals instead of beside Before. Meals, Before with its "of N" and After now
  share one row at 390 and 320 px: on the narrowest phone a meal legend's keys
  close up, and the Nights and Days legends and desktop are unchanged (§4.2
  ChangeTrace). The Overview's Meal size card is titled "Climb by meal size",
  naming what it measures; the operator: "Climb by meal size is perfect." The
  title is the whole change: no subtitle and no explanatory line (§2.3 ban 1).
  Meal size stays the word for the four carb sizes. §1.5 and §4.2
  MealSizeCard follow.

- **2026-10-23 — the Day swipe follows the finger (#619).** At #614's triage
  on 2026-10-23 the operator chose a Day body that follows the finger, with
  the adjacent day sliding in beside it. This refines part 4 of the entry
  above with that motion, mocked as the `Foundations/Motion` → Day swipe
  story for him to replay (ADR 619). §1.3, §1.4 and §4.2 follow.
  1. **It follows the finger, both ways.** It is the one swipe's step form:
     a press becomes a swipe by the row's rule (10 px, and more across than
     down; down first is the page's scroll). The body then moves one to one
     with the finger, and the adjacent day with data is drawn beside it,
     coming in from the side the finger moves away from: moving left shows
     the next day, moving right the previous. That day is drawn as the day
     is, its insulin bar and chart, or the chart's skeleton while its
     timeline loads, beside the same Prompts rows, one gutter apart.
  2. **The commit, mirrored.** A release steps the way the finger went when
     it has travelled half the body's width, or is moving that way faster
     than 500 px/s over its last 100 ms having travelled at least 48 px, and
     a day with data lay that way when the press became a swipe; a finger
     moving back against its travel never steps, and a pointer cancel always
     eases back. 48 px stands in for the reveal a row's flick needs; the
     operator approved it as built in the replay (2026-10-24).
  3. **Where no further day exists,** the body is resisted from rest: it
     moves 0.3 of the finger's travel, the row's fraction, and eases back.
     Beyond the served weeks the next month is read ahead as each day opens,
     within the data's span; until it lands, or if it cannot be read, that
     way is resisted too, and the month drop-down keeps its own Unavailable
     and Retry.
  4. **The screen's edges.** A press that starts within 24 px of either edge
     of the screen is the platform's (its back gesture), and never swipes.
     The operator approved 24 px as built in the replay (2026-10-24).
  5. **Motion.** On a step the day and the one beside it slide together
     until it is at rest, over the standard duration on the standard easing,
     which never overshoots; then it is the day, the header naming it. An
     ease-back takes the emphasized duration on the standard easing, as a
     row's does. Under reduced motion the body follows the finger while it is
     down and nothing travels after release: a step changes the day in place,
     and an ease-back is instant.
  6. **Where it applies.** The phone's Day body only, when neither the month
     nor Log carbs is open: not on the Prompts, whose card keeps its Not sure
     swipe, and not on desktop. One day per swipe. The month drop-down stays
     the visible equivalent.

- **2026-10-25 — Day's and Changes' writes draw their result at once
  (#630).** The operator: "all interactivity should use optimistic actions"
  (#628). His answers at #628's triage, on 2026-10-25, set what each write
  draws before the engine answers, mocked as the Day and Changes stories whose
  engine answers late for him to replay (ADR 630). The engine still decides:
  its answer replaces what was drawn with no visible change, and a refusal
  puts the served state back with "Not saved" and Retry in the bar (§1.2).
  §1.3 and §4.2 follow.
  1. **A Prompt answer moves the Day badge and the Lows and Rises counts at
     once,** on the Day screen, by the answers still in flight. Another tab's
     Day badge moves when the Prompts are read again.
  2. **Log carbs closes on Save** (#628 Q6 A). The sheet on phone, or the
     popover on desktop, closes, and the entry's mark is drawn on its day at
     its time at once. A refused save takes the mark away, and the bar on Day
     reads "Not saved" with Retry, which sends the same grams and time again;
     a Prompt answer leaves that bar up. The entry loses its Saving and Not
     saved states.
  3. **End draws the ended screen at once** (#628 Q7 A). The active change
     leaves, the screen draws what it will after End, and the Previous count
     is one more. In Previous, the change just ended shows its date and
     before → after at once, and its result only once the engine has saved
     it: End reads its result afresh, so the active card's can differ.
- **2026-10-25 — Insulin summary and Bolus review for the Overview (#631,
  #633).** *Locked 2026-10-26 as built (see the header).* The operator asked
  (#631) for two of the cards Tandem Source draws below its day chart: an
  Insulin summary and a Bolus review, the latter by the title his request
  named, Tandem Source's own: "Bolus review (daily average)". Site changes are not among them; the operator, 2026-10-24: "I
  don't need site change data, just the other stuff." The engine serves every
  figure as `/api/explore/insulin?days=N` for the Overview's 14, 30 and 90
  days (#632, ADR 632). The two cards are built in the component library on
  the served fixtures as the mock (`InsulinSummaryCard`, `BolusReviewCard`)
  and were locked as built on 2026-10-26 (see the header); #634 puts them on
  the Overview, and §1.1 and §1.3 follow then.
  - **Insulin summary.** Three blocks, each a headline row and its parts:
    "Average daily insulin" in U, with Basal and Bolus beneath it; "Average
    daily boluses", a count, with Manual and Control-IQ beneath it; "Average
    daily carbs" in g. A part prints its share and its units or count.
  - **Bolus review**, titled "Bolus review (daily average)" on one line, the
    title his request named (Tandem Source's own): the parenthesis is the
    title's, not a caption (§2.3 ban 1). Two blocks under their headings: Type (Food, Correction, Override, Control-IQ) and Delivery
    method (Standard, Extended, Quick, Control-IQ), each row its share and its
    units.
  - **Rows** are label, share, value in three columns. A headline value takes
    the title size (22 px, as MetricFigure's value), a part the body size, all
    in neutral ink: none of these figures is judged better or worse, so neither card carries colour. Neither
    card prints its window, which the Overview's switch and date span already
    name, and neither carries a control. Nothing to act on.
  - **States.** Populated. A window with no boluses: Bolus at 0.0 U with its
    share, the boluses block at 0.0 with "–" for each share, and every Bolus
    review row at 0.0 U with "–" for its share; the engine serves a share as
    null when its total is zero, and a card never computes one. No data (the
    window null, or no day with delivery): "No data" under the title, as Meal
    size does. Not yet read: the card's skeleton, its own rows in bars at
    their populated height. Any value the engine serves as null prints "–".
  - **Defaults, locked as built** (ADR 633):
    1. The type row is **Food**, as Tandem Source names it, not Day's Meal: an
       overridden bolus counts whole under Override, so Food and Correction
       here leave those boluses out where Day's Meal and Correction include
       them. Correction keeps its §1.5 name.
    2. **Precision.** Units and daily counts to one decimal, carbs to a whole
       gram, shares to a whole percent.
    3. **Placement.** Below Meal size: on desktop the two cards side by side
       in one row of the Overview's cards, at one height; on the phone
       stacked, Insulin summary first.
    4. **Units.** Insulin prints as "U", as Day prints it.
    5. **"Average daily insulin"**, after §1.5's Insulin, rather than Tandem
       Source's "Average daily dose".
  - **Words.** Food, Bolus, Manual, Override, Standard, Extended and Quick are
    admitted to the two library cards ahead of their §1.5 rows, as the chart's
    mark fields and "No data" were: the shipped Glossary page lists only the
    terms the app prints, so their rows land with #634, when the cards reach
    the Overview, and until then no shipped screen prints them. The rows #634
    adds to §1.5: **Bolus**, insulin given at once, by you or by Control-IQ;
    **Override**, a bolus you changed from the pump's suggestion, counted
    whole on the Bolus review, apart from Food and Correction; **Food**, the
    carbs part of a bolus on the Bolus review, overridden boluses left out;
    **Manual**, a bolus you gave, not Control-IQ; and **Standard**,
    **Extended** and **Quick**, how a bolus was delivered.
  §4.2 InsulinSummaryCard and BolusReviewCard follow.
- **2026-10-26 — the insulin cards on the Overview (#634).** The Insulin
  summary and the Bolus review, locked as library components (see the
  header), go on the Overview below Meal size, over the window it shows,
  following its 14 / 30 / 90 d switch, read from the engine's insulin answer
  for that window (ADR 634). The coordinating session settled their row on
  2026-10-26 under the operator's delegation: "No input from me please, do
  everything unattended." (relayed 2026-10-26).
  - **The row.** On desktop the two cards share one row of the Overview's
    cards, two columns, the row as tall as its taller card's content and
    each card filling it. The equal-height rule (`grid-auto-rows: 1fr`,
    2026-10-20 #564) stays on the basal estimate's and Meal size's rows, so
    nothing above the insulin row stretches to it: the insulin row is the
    one row of cards not at the shared height. On the phone they stack after
    Meal size, Insulin summary first.
  - **Words.** The seven words the 2026-10-25 amendment admitted ahead of
    their rows, Bolus, Override, Food, Manual, Standard, Extended and Quick,
    join §1.5 in that amendment's wording, and Settings · Glossary lists
    them.
  - **Must survive** (each shown in a render or a story's play), superseding
    the 2026-10-20 #564 list:
    - the 14 / 30 / 90 d switch moves the basal estimate, Meal size and the
      insulin cards together (`Screens/Overview` choose 30);
    - the basal estimate's and Meal size's rows one height, none half empty,
      on desktop (`Screens/Overview` Estimates Desktop);
    - the insulin row's two cards one height with each other, the row as
      tall as its taller card's content (`Screens/Overview` Estimates
      Desktop);
    - the phone's one column in proportion, Meal size then Insulin summary
      then Bolus review (`Screens/Overview` Estimates Phone);
    - the basal estimate's and Meal size's states and the insulin cards' No
      data and skeleton (`BasalCard`, `MealSizeCard`, `InsulinSummaryCard`,
      `BolusReviewCard`, `Screens/Overview` No data);
    - the Overview as one scrolling page, the summary its first screenful
      (`Screens/Overview` Scrolled);
    - the basal and carb ratio Setting cards with Done, Undo, Not on pump and
      Snooze, and the Snoozed list's Restore (`Screens/Queue`);
    - a correction-factor Trial on Changes, with its before → after and its
      result pill (`Screens/Changes`).
  §1.1, §1.3, §1.5 and §4.2 InsulinSummaryCard and BolusReviewCard follow;
  §4.2 BasalCard's and MealSizeCard's "the height every row of the cards
  shares" and "every row of the cards one height" now read as the basal
  estimate's and Meal size's rows, the insulin row sized to its own content.

- **2026-11-02 — the Advisory notice on first open.** The app had dropped the
  old UI's "Advisory only" footer, so nothing on screen said the numbers are
  suggestions to review with a clinician. The operator: "I'm not sure if footer
  is the best way of conveying this information, but some kind of advisory, I
  guess, sure," choosing "First-open notice" over a line on each Setting card and
  a permanent footer. Before any tab, the app shows §1.5's **Advisory** term and
  its meaning, with one primary, Understood. Understood is remembered in this
  browser; a browser that keeps nothing shows the notice on each load. The
  sentence is §1.5's own text, so ban 1's Glossary exception covers it and the
  word has one source; the Glossary lists it to read again. No tab reads the
  engine until Understood. §1.3 and §4.2 follow.

- **2026-11-10 — the phone's Day month scrolls inside itself.** On a short
  phone (375 × 667, any month), or for a month that spans six weeks (375 × 812,
  412 × 915), the dropped-down month ran past the bottom of the screen and over
  the tab bar: its last week was cut off and no scrim was left to tap (#649).
  Asked "scroll inside it, or shorter week rows?", the operator chose to scroll
  inside it. The week rows stay as locked. On phone the drop-down ends at
  least a tap's strip of scrim above the tab bar (and the device's inset under
  it); its name and ‹ › stay put while its weeks scroll beneath them, and it
  opens with the selected day's week in view. It is §2.3 ban 6's one exception,
  deliberate and for this one panel: no other component scrolls on its own,
  and the story check allows this panel alone. Desktop and tablet are
  unchanged: the popover never meets a tab bar, and the pane it is drawn in
  scrolls as the page. §1.4, §2.3 and §4.2 DayRibbon follow.

- **2026-11-28 — Sign out for a signed-in browser (#534).** *Locked
  2026-11-28 (see the header).* Harmonic can now sign a person in through an
  identity provider (#534, ADR 534). A browser signed in that way needs no API
  token, yet Settings still showed it the Token field, and nothing on screen
  signed it out. The coordinating session settled and locked this design on
  2026-11-28 under the operator's delegation, the operator's words being "keep
  working, unattended, on everything please" (2026-11-28), after a cold
  critique that found no violation of the lock. Its two findings on this
  document are applied here: the must-survive list names every Settings story,
  and Stale is stated for a browser that is not signed in. One concern, a
  session that lapses while Sign out shows, is answered by shipped behaviour.
  One, the page after signing out, is deferred (§2.6). One, a confirmation
  before signing out, is kept as designed. This adds one state to the locked
  Settings screen, and nothing else on Settings changes.
  - **Signed in.** When the status read says a sign-in session admitted this
    browser, Sign out takes the place under the root list that holds the
    Token field and its Save. No name, account or subject shows: the engine
    holds only an opaque subject.
  - **The control.** One Button of the secondary role (§4.1: 32 px, outlined
    neutral, the role and size of Tandem Source's Update), labelled "Sign
    out". It sits where the Token field's group sits, 32 px under the root
    list, and spans the column as Save does. It is not a primary: signed in,
    the root has no primary action (§2.3 ban 5 allows at most one). No
    explanatory text, no subtitle (§2.3 ban 1).
  - **No confirmation**, kept as designed after the critique raised it: a
    stray press costs only signing in again, which is recoverable, and a
    confirmation would need explanatory text §2.3 ban 1 forbids.
  - **What it does.** It sends the whole page to the server's sign-out route,
    `/auth/sign-out`. That route ends Harmonic's session, then goes to the
    provider's end-session page when the provider's discovery document lists
    one, and otherwise answers "Signed out." in plain text. That answer is
    shipped behaviour; a designed signed-out page is not part of this
    amendment. Sign out is a button: Tab reaches it, and Enter or Space
    presses it, on phone and desktop alike.
  - **Not signed in** (a server with no sign-in, or a browser using the
    token): Settings is exactly as locked, with the Token field and its Save in
    the populated, Loading, Unavailable and Stale states (2026-10-14; Stale
    keeps the root as it was read, the Token field with it).
  - **Before the engine answers again** (Loading, Unavailable, Stale): the
    status the app already holds decides. If that held answer says signed in,
    Sign out shows. If nothing is held, or what is held does not say so, the
    Token field shows. A browser whose held status says signed in never sees
    the Token field flash on a visit. A refused read is itself the engine's
    answer: when the status read is refused, the held status says not signed
    in from then on, so the Token field shows and stays shown on later visits,
    until a status read says signed in again. Any other failure leaves what is
    held as it is. After a session lapses, the first visit once the person has
    signed in again shows the Token field until the status read lands.
  - **A session that lapses while Sign out shows** is answered by shipped
    behaviour: on a server with sign-in, a refused read names the sign-in
    route, and the app's one client sends the whole page there, asking to
    return to the tab it was on (ADR 534, the app follows a refusal to sign
    in). The person is not left at Unavailable; Sign out and Retry stay
    available meanwhile.
  - **Served.** One new fact, `signed_in`, a boolean on the status read
    (`/api/status`), read with the sync status Settings already reads. It is
    true only when a session admitted the request. The app reads it and
    re-derives nothing: it checks no cookie and no token. Until the build
    serves it, the stories read it from a served variant of the synced status.
  - **Words.** One verb, **Sign out**: "End this browser's sign-in to
    Harmonic." It is admitted to the Settings stories ahead of its §1.5 row,
    as the 2026-10-25 amendment admitted the insulin cards' words. The shipped
    Glossary page lists only the terms the app prints (Settings, locked
    2026-10-13) and is generated from §1.5, so the row lands in §1.5, in this
    wording, with the build that serves `signed_in`. Until then no shipped
    screen prints it. Token stays a plain interface word (2026-10-14).
  - **Must survive**, every `Screens/Settings` story under the behaviour it
    shows:
    - the root's three rows with their inline status, and the alert badge on
      a failed sync (`RootSyncedPhone`, `RootSyncedDesktop`,
      `RootFailedPhone`, `RootFailedDesktop`);
    - the Tandem Source drill-down, its sync and account groups and a long
      error wrapped beneath its label (`TandemSourceSyncedPhone`,
      `TandemSourceSyncedDesktop`, `TandemSourceLongErrorPhone`,
      `TandemSourceLongErrorDesktop`, `TandemSourceNotSetPhone`,
      `TandemSourceNotSetDesktop`);
    - the Update form: open, saving, closing on Escape, and Save tappable
      above the inset on every phone (`UpdatingPhone`, `UpdatingDesktop`,
      `UpdateAccountPhone`, `UpdateAccountDesktop`, `CloseFormPhone`,
      `CloseFormDesktop`, `TapSavePhone375x667`, `TapSavePhone375x812`,
      `TapSavePhone412x915`);
    - a failed save's Not saved and Retry over the open form, and none after
      the form was left (`LiveSaveNotSavedPhone`, `LiveSaveNotSavedDesktop`,
      `NotSavedOverFormPhone`, `NotSavedOverFormDesktop`,
      `NotSavedAfterLeavingPhone`, `NotSavedAfterLeavingDesktop`);
    - the Pump profile and its segment table (`PumpProfilePhone`,
      `PumpProfileDesktop`, `NoProfilePhone`, `NoProfileDesktop`);
    - the Glossary (`GlossaryPhone`, `GlossaryDesktop`);
    - each drill-down under "‹ Settings" and back, through the router and the
      platform's Back, and a return onto a drill-down (`DrillDownPhone`,
      `DrillDownDesktop`, `RoutedDrillDownPhone`, `RoutedDrillDownDesktop`,
      `ReturnedToGlossary`);
    - for a browser that is not signed in, the Token field and Save, populated
      (`TokenPhone`, `TokenDesktop`), in Loading (`LoadingPhone`,
      `LoadingDesktop`), in Unavailable (`UnavailablePhone`,
      `UnavailableDesktop`, `TokenUnavailablePhone`,
      `TokenUnavailableDesktop`) and in Stale (`StalePhone`, `StaleDesktop`);
    - Enter saves (`TokenEnterPhone`, `TokenEnterDesktop`,
      `EnterSavesAccountPhone`, `EnterSavesAccountDesktop`,
      `EnterHeldSavesOnce`);
    - progressive loading (`ProgressiveLoadingPhone`,
      `ProgressiveLoadingDesktop`, `PumpProfileUnavailablePhone`,
      `PumpProfileUnavailableDesktop`);
    - stale marking (`StalePhone`, `StaleDesktop`, `StalePartsPhone`,
      `StalePartsDesktop`);
    - and, new: Sign out alone in the Token field's place, with no Token field
      and no primary, Tab reaching it and Enter and Space each sending the
      page to exactly `/auth/sign-out` (`SignedInPhone`, `SignedInDesktop`);
      a held signed-in answer drawing Sign out in Loading
      (`SignedInLoadingPhone`), Unavailable (`SignedInUnavailableDesktop`) and
      Stale (`SignedInStalePhone`).
  §1.1, §1.3 and §4.2 Button and ListRow follow now; §1.5 follows with the
  build.
  *Amended 2026-11-28:* the coordinating session, under the operator's
  delegation ("keep working, unattended, on everything please"), amended the
  held-answer rule above after the build's review found that a browser once
  signed in could be left with Sign out and no Token field on a server that no
  longer signs people in.
- **2026-12-10 — Low events for the Overview (#692).** *Locked 2026-12-10
  after the replay: "lock it and build it". His votes of 2026-12-10 are
  applied (below).* The operator asked (#692) for a
  card that counts the selected window's low events, compares the count with
  the window before it, and splits it by how each low was treated, because
  "Time in range hides lows that are treated quickly", and "The card must not
  read an unlogged low as an untreated one." The engine serves every figure as
  `/api/explore/low-events?days=N` for the Overview's 14, 30 and 90 days
  (#692 piece 1). The card is built in the component library on the served
  fixtures (`LowEventsCard`); #692's piece 4 puts it on the Overview, and
  §1.1, §1.3 and §1.5 follow then.
  - **The rules** (ADR 692, `openspec/changes/archive/2026-12-10-overview-low-events-card-lock/design.md`):
    1. It counts Lows (§1.5 with piece 4; CONTEXT.md's Low, ADR 553) over the
       window the Overview shows, and compares the count with the window of
       the same length before it.
    2. What was eaten for the Lows, as counts only: Carbs eaten, No carbs and
       Not sure; unknown ("–") where the Carb log watched no day of the
       window. No rescue rate, no coverage percentage, no denominator over rescues, no
       "nothing logged" remainder, no per-low list, and no word that reads an
       unlogged Low as untreated.
    3. Pre-empted lows print as a count of their own, never as a part of the
       Lows.
    4. No split of carbs logged before a low from carbs logged after it: the
       store cannot tell the two apart for a prompt answer.
    5. Display only: no advice, setting move, Finding or control. Nothing to
       act on.
    6. Today's layout: the card goes on the Overview as it is, in the insulin
       row; the restructure is separate work (#694). Every item on the
       2026-10-26 #634 must-survive list stays.
  - **The card**, titled "Low events" (#692's own words). Two blocks, each a
    headline row, every row label, value and change: **Lows**, its count at
    the title size with its change against the previous window as a Delta,
    and beneath it **Carbs eaten**, **No carbs** and **Not sure**; and
    **Pre-empted lows**, its count at the title size, under a rule, the
    card's last row. Neutral ink but the Delta. It never prints its window, which the
    Overview's switch and date span name, and it carries no control.
  - **Carbs eaten** is one count: the Yes answers plus the Lows a hand-logged
    Carb log entry covers (`answers.confirmed_rescue + carb_logged_lows`),
    traced to both served fields: the Yes answers whose Low falls in the
    window, plus the window's Lows the Carb log covers that have no answer.
    It counts answers and covered Lows, not matched Lows: an answer is held
    by the time its Low had when it was answered, so a Low a later sync moves
    can sit in both terms. No carbs is the No answers in the window, Not sure
    the Not sure answers, likewise answers, not Lows.
  - **A window the Carb log never watched** (a display rule this lock owns):
    where `observed_days` is 0, Carbs eaten, No carbs, Not sure and
    Pre-empted lows each print "–", the library's mark for a value it cannot
    state (as the insulin cards' and Meal size's), not their served 0s. Every
    one of them is counted from the Carb log or the Prompt answers, so with
    neither watching, a 0 would read as no carbs eaten when the card cannot
    know. Lows still print, from the readings. A window the log watched in
    part (`observed_days` above 0) prints the four as served.
  - **The change** is a Delta, fewer Lows the good way: a falling count
    green and a rising one red, as Below 70's change is (the Delta table's
    Lows down). It is drawn only when every day of the previous window holds
    readings (`previous.reading_days` equal to `previous.data_days`) and its
    Low count is served. A partly recorded previous window draws no change
    and prints no previous count; a previous window with no reading (its
    count null) likewise, and no 0.
  - **States.** Populated (`wearer-rescue-log`, 14 d, its Lows rising, red);
    falling (`wearer-rescue-log`, 30 d, green); not watched (`wearer`, 30 d:
    no observed day, its Lows and change drawn and the four Carb log rows
    "–"; no word for the rest);
    previous partly recorded (`wearer-focus-maturing`, 30 d: 27 of 30 days
    with readings, no change); no previous Lows (`wearer-first-days`, 14 d);
    no Lows (`wearer-no-lows`, 14 d: 0, and a change of 0 with no arrow); no
    data ("No data" under the title, `wearer-unsynced`); not yet read (its
    skeleton, its own rows at their populated height). Stale is the screen's
    (piece 4). Each is a story at the phone's 390 px and at the desktop's
    357 px card. Two cases no fixture serves follow from the same rule, the
    Delta's (§4.2), and get no store of their own: equal counts above zero
    draw no arrow in neutral ink, as no Lows' 0 against 0 does; a previous
    count of 0 against Lows above zero draws ▲ and the count, red.
  - **Placement**: the first card of the insulin row, before the Insulin
    summary and the Bolus review. On desktop from a 1120 px viewport, three
    across, each a third of the Overview's body: 357 px from 1272 px up,
    where the body is at its 1120 px maximum (so at 1280 and 1440 alike),
    307 px at 1120. All three cards hold their content there with nothing
    wrapped or clipped, measured at 1120, 1152, 1184, 1208, 1240, 1272, 1280
    and 1440. Below 1120 a third is too narrow: "Pre-empted lows" wraps from
    a 305 px card (a 1116 px viewport) and the Insulin summary's "Average
    daily boluses" from 293 px (1080). So from 768 to 1119 px the card spans
    the row, above the Insulin summary and the Bolus review, which keep
    today's halves (296 px at 768); nothing wraps there, measured at 768,
    800, 896, 1024 and 1116. Three across, the three cards are one height,
    the row as tall as its tallest card's content (the Bolus review's); from
    768 to 1119 px the card is as tall as its own content and the two insulin
    cards one height with each other, as today. On the phone it is stacked,
    directly above the Insulin summary. Nothing above the row moves. Drawn on today's Overview
    as a mock until piece 4 builds it on the screen
    (`PlacementMockDesktop`, `PlacementMockTablet`, `PlacementMockPhone`).
  - **Words.** "Low events", "Carbs eaten", "No carbs" and "Pre-empted
    lows" are admitted to the library card ahead of their §1.5
    rows, as the insulin cards' words were (2026-10-25); Not sure is §1.5's
    answer already, and Lows the plain plural of the Low row below. The §1.5
    rows, approved in this wording with the lock and added to the §1.5 table
    by piece 4 with the card on the Overview:
    **Low**, glucose at or under 70 mg/dL, counted once at its lowest
    reading; **Carbs eaten**, your Yes answers for the window's Lows, plus
    its Lows you logged carbs for on the Carb log and did not answer; **No
    carbs**, your No answers for the window's Lows; **Pre-empted low**, a low
    a Carb log entry stopped before glucose reached 70, counted apart from
    the Lows.
  - **Must survive**, added by piece 4 to the 2026-10-26 #634 list, removing
    none: the card follows the 14 / 30 / 90 d switch with the basal estimate,
    Meal size and the insulin cards; it is first in the insulin row; its No
    data and skeleton; no change drawn against a null or partly recorded
    previous window; Pre-empted lows apart from the Lows; Carbs eaten one
    count; "–", never 0, for the Carb log's four counts in a window it never
    watched; and the Overview's Stale drawing its last answer under Unavailable
    and Retry. Two items of that list are amended by the operator's vote a
    (2026-12-10), not removed: "the insulin row's two cards one height with
    each other, the row as tall as its taller card's content" reads "the
    insulin row's three cards one height with each other from a 1120 px
    viewport, the row as tall as its tallest card's content; from 768 to
    1119 px the Low events card across the row above, at its own content's
    height, and the two insulin cards one height with each other"; and "the
    phone's one column in proportion, Meal size then Insulin summary then
    Bolus review" reads "the phone's one column in proportion, Meal size then
    Low events then Insulin summary then Bolus review".
  - **The operator's votes**, 2026-12-10, applied; the variants not chosen
    and their stories are deleted:
    - **a. Placement**: the insulin row, three across, the card first:
      "option two, but first in the list of three on the bottom". On the
      phone directly above the Insulin summary. The 768–1119 px fallback
      above came from this session's measurement; he saw it at the replay
      (`placement-tablet-768-card`) and raised no objection, so it is
      confirmed with the lock.
    - **b. Labels**: "Spelled out", the recorded set (Carbs eaten, No carbs,
      Not sure), not the Prompt's answer words.
    - **c. Direction**: "green and red": fewer Lows drawn as good, as Below
      70 is.
    - **d. Carb-logged Lows**: "they should combine to one carbs count": one
      Carbs eaten row, the Yes answers plus the carb-logged Lows.
    - **e. A partly recorded previous window**: "no change arrow on that": no
      arrow and no previous count; a null previous window likewise.
    - **The Carb log days row**: "Drop the row". It counted days since the
      Carb log's first-ever entry, not days he logged, so once the log is
      older than the window it reads N of N for good and says nothing. The
      card's last block is Pre-empted lows; a window the log never watched
      prints "–" for its counts (above).
- **2026-12-10 — the low events card on the Overview (#692 piece 4).** The
  Low events card, locked above, is on the Overview, first in its insulin
  row, as the 2026-12-10 entry places it; §1.1 and §1.3 name it, and §1.5
  gains its four rows in that entry's wording (Low, Carbs eaten, No carbs,
  Pre-empted low). The row follows the Overview body's width, three across
  from a 968 px body, which a 1120 px viewport gives (ADR 692,
  `openspec/changes/archive/2026-12-10-overview-low-events-card/design.md`).
  - **Must survive** (each shown in a render or a story's play), superseding
    the 2026-10-26 #634 list, with the 2026-12-10 entry's additions and its
    two amended items applied:
    - the 14 / 30 / 90 d switch moves the basal estimate, Meal size, the Low
      events card and the insulin cards together (`Screens/Overview` choose
      30);
    - the basal estimate's and Meal size's rows one height, none half empty,
      on desktop (`Screens/Overview` Estimates Desktop);
    - the insulin row's three cards one height with each other from a
      1120 px viewport, the row as tall as its tallest card's content; from
      768 to 1119 px the Low events card across the row above, at its own
      content's height, and the two insulin cards one height with each other
      (`Screens/Overview` Estimates Desktop, Laptop 1280, Edge 1120, Edge
      1119, Tablet 1024, Tablet 768);
    - the Low events card first in the insulin row (`Screens/Overview`
      Estimates Desktop, Estimates Phone);
    - the phone's one column in proportion, Meal size then Low events then
      Insulin summary then Bolus review (`Screens/Overview` Estimates Phone);
    - the basal estimate's and Meal size's states, and the Low events card's
      and the insulin cards' No data and skeleton (`BasalCard`,
      `MealSizeCard`, `LowEventsCard`, `InsulinSummaryCard`,
      `BolusReviewCard`, `Screens/Overview` No data);
    - no change drawn against a null or partly recorded previous window,
      Pre-empted lows apart from the Lows, Carbs eaten one count, and "–",
      never 0, for the Carb log's four counts in a window it never watched
      (`LowEventsCard` stories; the live contract test);
    - the Overview's Stale drawing its last answers, the Low events card's
      among them, under Unavailable and Retry (`Screens/Overview` Stale
      Phone, Stale Desktop);
    - the Overview as one scrolling page, the summary its first screenful
      (`Screens/Overview` Scrolled);
    - the basal and carb ratio Setting cards with Done, Undo, Not on pump and
      Snooze, and the Snoozed list's Restore (`Screens/Queue`);
    - a correction-factor Trial on Changes, with its before → after and its
      result pill (`Screens/Changes`).
- **2026-12-10 — a Setting card prints what its Done records (#702, ADR 702
  rule 5).** A correctness fix, not a design change. The SettingCard printed
  its suggestion from the unpooled 30 d analysis, while a Done records the
  guidance candidate's action, built from the pooled one; for a basal slot
  reprogrammed inside the window the two differ, so the card could print one
  value and the Plan record another. The card now reads one analysis, the
  pooled one, and prints as its suggestion the action's value at its block
  start, the value a Done records there. Its layout, states and words are
  unchanged; the Overview's 30 d basal estimate keeps its unpooled read
  (ADR 702, `openspec/changes/archive/2026-12-15-queue-writes-name-the-drawn-card/design.md`).
  §4.2 entries 10 and 11 read as built. Their Fields sentences were, before
  this entry: SettingCard, "`analyze.basal[slot].current, recommended,
  estimate.value, estimate.lo, hi, days,
  evidence.night_roster[].delivered_rate`; `analyze.ic_blocks[].current_values,
  recommended, estimate.value, lo, hi, evidence.counted_runs[].true_ic` and
  its length (ADR 523)."; EvidenceChart,
  "`analyze.basal[slot].evidence.night_roster`;
  `analyze.ic_blocks[].evidence.counted_runs[].true_ic`.". A basal card still
  draws its earliest staged block's first half-hour only, while its Done
  records every staged half-hour of every block (ADR 518, unchanged; an open
  question to the operator, #702).
  - **Must survive** (each shown in a story's play or the live contract
    test): the card's suggestion traced to the candidate's action at its
    block start, and its every other number to the pooled analysis
    (`SettingCard` Default, Carb Ratio); the printed suggestion equal to the
    value the Done's Plan records at the card's block start, on a store where
    the two analyses differ (the live contract test, `basal-lower-after-edit`).
- **2026-12-10 — the Overview restructured to read at a glance on a laptop
  (#694).** *Locked 2026-12-12 as drawn: "go for it", answering "Say 'locked'
  to lock layout A as drawn, or tell me what to change". Both votes are
  settled by that lock as their drawn defaults (below).* The operator
  asked (#694) to rework the Overview's structure "so a wearer sees how they
  are doing without scrolling on a laptop": today only the summary fits the
  first screen, and the basal estimate, Meal size and the insulin row sit below
  it. The structure step drew three structures from the shipped cards; the
  operator chose A, two columns to the fold: "I don't care. Maybe A."
  (2026-12-10). It is drawn in the component library as a mock,
  `Screens/Overview Restructure` (`OverviewRestructure.stories.tsx`), the
  shipped cards unchanged and framed as the app frames the Overview; a build
  piece of #694 puts it on the screen after "locked", and §1.1, §1.3 and §4.2
  follow then. Once locked, this entry supersedes the 2026-12-10 Low events
  entry's (#692) rule 6 (the card on today's layout, in the insulin row) and
  its Placement paragraph (three across from 1120 px, "Nothing above the row
  moves", the 357 px desktop story width).
  - **#694's other complaint stays open.** #694 also finds that the Insulin
    summary and the Bolus review, with its Delivery method block, "do not read
    as useful at a glance in their current form". This lock moves both cards
    below the fold unchanged and does not answer that. It stays open on #694 as
    a later piece, pending the operator's answer, and building this lock does
    not close #694.
  - **The rules** (ADR 694,
    `openspec/changes/archive/2026-12-15-overview-restructure-lock/design.md`):
    1. Only places move. Every card, the metrics, the glucose profile and the
       window switch draw as today: no new number, word, advice, control or
       state, and no card's form changes. One width follows from the place:
       the window switch sits in the metrics column, so below about an 820 px
       viewport, where that column is under 320 px, it narrows with it, to
       280 px at 768 (today it keeps 320 px there). Kept as drawn: holding it
       at 320 px would push it 40 px into the gap beside the column, out of
       line with the metrics under it.
    2. A chart keeps its height and takes its container's width (§2.2
       Charts). The basal estimate draws at 712 px from a 1272 px viewport
       (1120 px today) and at 560 px at 1120.
    3. The widths the summary already uses hold: the body's 1120 px maximum,
       the metrics column's 280 to 360 px (#650), and the 968 px body (a
       1120 px viewport) where the Overview changes shape (ADR 692). As ADR 692
       notes, with a classic, always-on scrollbar (about 15 px) the switch at
       a 1120 px viewport lands about 15 px later; the stories, which draw no
       gutter, pin it at 1120.
  - **Desktop, from a 1120 px viewport.** Two columns to the fold. Left, the
    metrics column, 360 px: the window switch and its date line, the metrics,
    then the Low events card. Right, the rest of the body (560 px at 1120,
    712 px from 1272): the glucose profile, level with the window switch, then
    the basal estimate. Each column stacks its own parts, each card 24 px
    under what precedes it, so neither waits on the other's rows. Beneath
    both, 24 px below the taller column: Meal size across the body, then the
    Insulin summary and the Bolus review as halves, one height with each
    other, the row as tall as its taller card's content. At a 1280 × 720
    viewport both columns end inside the first screen, the left at 668 px and
    the right at 679 of 720, no card cut; at a 1440 × 900 viewport the same,
    and the top 197 px of Meal size shows beneath them (`A1280`, `A1440`,
    `A1120` at a 1120 × 720 viewport).
  - **From 768 to 1119 px.** The basal estimate leaves the right column and
    spans the body beneath the columns, above Meal size; the glucose profile
    stands beside the metrics; the Low events card spans the body under the
    summary, above the basal estimate (vote 2, locked 2026-12-12). At a
    1024 × 768 viewport the first screen holds the summary and the Low events
    card whole (`A1024`, `A768`).
  - **Phone.** One column: the summary (the window switch, the metrics, the
    glucose profile), then Low events, the basal estimate, Meal size, the
    Insulin summary, the Bolus review, each 24 px under the last (`APhone`).
  - **States**, each a story with a play: 14, 30 and 90 d at a 1280 × 720
    viewport (90 d with no changes, the left column 77 px shorter); choosing
    30 d moving the metrics, the profile, the basal estimate, Meal size, Low
    events and the insulin cards together (`A1280Choose30`, `APhoneChoose30`);
    No data, every card "No data" (`A1280NoData`, `APhoneNoData`); a window
    not yet read, the profile's and every card's skeleton (`A1280Reading`,
    `APhoneReading`); Unavailable, today's screen frame; Stale, the last
    answers under Unavailable and Retry (`A1280Stale`, `APhoneStale`).
    Loading keeps today's screen skeleton, three full-width blocks, not
    reshaped into the two columns: a default this session did not choose
    against an alternative, open to the operator (`A1280Loading`,
    `APhoneLoading`).
  - **Measured**, with the app's font loaded, on the synthetic stores: the
    narrowest width each part holds with nothing wrapped, overlapped or
    dropped, against its width at each band (the slack table in ADR 694). The
    tightest are the Low events card's "Pre-empted lows", which wraps under
    279 px at the wearer's 90 d (its three-digit Lows) and 265 px on the card's
    own stores, against 360 px from 1120; and the metrics' band labels, under
    285 px. Nothing wraps, and no legend takes a second line, from an 864 px
    viewport up. Below it are two wraps today's Overview already has at the
    same widths, both today's behaviour, which the restructure neither causes
    nor cures: from 768 to 784 px the time-in-ranges bar's band labels (54–69,
    70–180, 181–250) wrap, the metrics column being the same 280 to 284 px as
    today's; and from 768 to 863 px the glucose profile's legend takes two
    lines, the profile being under the 304 px it needs, as today's is.
  - **What it cannot fit.** Stale at a 1280 × 720 viewport: the header's
    Unavailable and Retry take 44 px, so the basal estimate's foot (its
    legend) ends 11 px past the first screen; the left column ends at 720.
    Stale is not only a failed read: the app also draws it while a screen is
    drawn from answers older than the last sync, until the catch-up read
    lands (#566). The page scrolls as it does today. No story asserts that
    frame's fold in Stale.
  - **The votes, locked 2026-12-12.** The operator locked layout A "as
    drawn", whose drawn defaults were own height and across, so both are his
    lock: vote 1 own height, vote 2 across. History: on 2026-12-10 both were
    drawn both ways as votes pending, the drawn default of each the
    coordinating session's call; on 2026-12-12 the stories of the options not
    chosen (`Vote1Even`, `Vote2Left`, `Vote2Left768`) were deleted with the
    lock, and the drawn defaults' own stories (`Vote1Own`, `Vote2Across`)
    became `A1280Window90` and `A1024`, which draw the same. As voted:
    1. **The columns' feet** (a 1280 × 720 viewport at 90 d). *Own* (locked): each card ends at its own content;
       where the left column is shorter (77 px at 90 d, 11 px at 14 d) its foot
       is ragged against the basal estimate's. *Even:* the shorter column's
       last card stretches to the taller one's foot; the Low events card
       carries up to 77 px of empty surface under Pre-empted lows, and in No
       data the basal estimate's "No data" card stands 309 px tall.
    2. **Low events from 768 to 1119 px** (a 1024 × 768 viewport and 768).
       *Across* (locked): the card spans the body under the summary, above the basal
       estimate, as today's 768–1119 px row draws it; no blank column, 337 px
       to spare at 768, the same first screen at 1024 × 768; it changes width
       and place at 1120 px; and across 872 px at 1024 the Lows value sits
       about 760 px from its label, as in today's spanning row. *Left*
       (structure A as first drawn): the card stays under the metrics, and the
       right column is blank under the glucose profile, 298 px at 1024 and 288
       at 768; at 768 the card is 280 px, 1 px wider than the wearer's 90 d
       needs, so a larger Low count or change would wrap "Pre-empted lows".
       Considered and not drawn: the card in the right column under the
       profile from 768 to 1119 px, rejected for 9 px of slack at 768 (a 288 px
       column) and for changing sides at 1120 px.
  - **Must survive** (each shown in a render or a story's play), restating
    the 2026-12-10 #692 piece 4 list. Items marked *amended* change with this
    lock, their old wording kept as history; the rest stand as written:
    - the 14 / 30 / 90 d switch moves the basal estimate, Meal size, the Low
      events card and the insulin cards together (`Screens/Overview` choose
      30; `Screens/Overview Restructure` `A1280Choose30`, `APhoneChoose30`);
    - *amended:* "the basal estimate's and Meal size's rows one height, none
      half empty, on desktop" reads "on desktop from a 1120 px viewport the
      basal estimate under the glucose profile in the right column, and Meal
      size across the body beneath both columns, each at its own content's
      height; from 768 to 1119 px the basal estimate across the body above
      Meal size" (`A1280`, `A1024`);
    - *amended:* "the insulin row's three cards one height with each other
      from a 1120 px viewport, the row as tall as its tallest card's content;
      from 768 to 1119 px the Low events card across the row above, at its own
      content's height, and the two insulin cards one height with each other"
      reads "the Insulin summary and the Bolus review as halves beneath Meal
      size from a 768 px viewport, one height with each other, the row as tall
      as its taller card's content" (`A1280Below`, `A1024`, `A768`);
    - *amended:* "the Low events card first in the insulin row" reads "the
      Low events card under the metrics in the left column from a 1120 px
      viewport, across the body under the summary from 768 to 1119 px, and on
      the phone the first card after the summary" (`A1280`, `A1024`, `A768`,
      `APhone`);
    - *amended:* "the phone's one column in proportion, Meal size then Low
      events then Insulin summary then Bolus review" reads "the phone's one
      column, the summary, then Low events, the basal estimate, Meal size, the
      Insulin summary and the Bolus review, Meal size in proportion with the
      basal estimate" (`APhone`);
    - the basal estimate's and Meal size's states, and the Low events card's
      and the insulin cards' No data and skeleton (`BasalCard`,
      `MealSizeCard`, `LowEventsCard`, `InsulinSummaryCard`,
      `BolusReviewCard`; `A1280NoData`, `A1280Reading`);
    - no change drawn against a null or partly recorded previous window,
      Pre-empted lows apart from the Lows, Carbs eaten one count, and "–",
      never 0, for the Carb log's four counts in a window it never watched
      (`LowEventsCard` stories; the live contract test);
    - the Overview's Stale drawing its last answers, the Low events card's
      among them, under Unavailable and Retry (`A1280Stale`, `APhoneStale`);
    - *amended:* "the Overview as one scrolling page, the summary its first
      screenful" reads "the Overview as one scrolling page: on desktop from a
      1120 px viewport, at a 1280 × 720 viewport, its first screen holds both
      columns whole, the window switch, the metrics, the Low events card, the
      glucose profile and the basal estimate, with no card cut, except while
      the Overview is Stale, when the header's Unavailable and Retry push the
      basal estimate's legend 11 px below it; on the phone the summary its
      first screenful" (`A1280`, `A1280Stale`, `APhone`, `A1280Below`);
    - the basal and carb ratio Setting cards with Done, Undo, Not on pump and
      Snooze, and the Snoozed list's Restore (`Screens/Queue`);
    - a correction-factor Trial on Changes, with its before → after and its
      result pill (`Screens/Changes`).
  - **The build piece** (#694's next piece, `revise` on the shipped
    Overview), checked against this entry and nothing else:
    1. Put layout A as locked on `OverviewScreen`: from a 1120 px viewport
       (a 968 px body) the left column (the window switch and its date line,
       the metrics, the Low events card) and the right (the glucose profile,
       level with the switch, then the basal estimate), each stacking on its
       own, every card 24 px under what precedes it and at its own content's
       height; 24 px under the taller column, Meal size across the body at its
       own height, then the Insulin summary and the Bolus review as halves,
       24 px apart, one height, as tall as the taller one's content. From 768
       to 1119 px: the switch and the metrics beside the profile, then the Low
       events card, the basal estimate and Meal size each across the body,
       then the halves. Phone: the summary, Low events, the basal estimate,
       Meal size, the Insulin summary, the Bolus review. The metrics column
       keeps `clamp(280px, 100% − 48px − 300px, 360px)` and its 48 px gap.
       The mock's composition (`OverviewRestructure.stories.tsx`) and its
       grid (`OverviewRestructure.css`) are the reference; move the CSS into
       `OverviewScreen.css` and delete both mock files.
    2. Keep every card, word, number, state and control exactly as today; the
       Loading frame stays today's three full-width blocks; Stale and
       Unavailable stay today's header.
    3. Carry the mock's plays onto `Screens/Overview`, replacing the plays
       the amended must-survive items retire (Estimates Desktop and Phone, the
       insulin row's shapes in Tablet, Edge and Laptop, Scrolled): the first
       screen at a 1280 × 720 viewport (both columns end inside it; not in
       Stale); the order at 1440, 1280, 1120, 1024, 768 and the phone; the
       24 px gaps; own content heights; the halves; Meal size in proportion on
       the phone; nothing wrapping and the profile's legend one line from an
       864 px viewport, only today's two wraps below it; the window switch
       moving every card; No data, a window not yet read, Loading and Stale.
    4. The live contract test changes only if a screen-model fact moves (none
       is expected); the browser smoke must still draw each tab's primary
       content.
    5. Amend, in the same change: §1.1's Overview row only if it names a
       place; §1.3's Overview Default cell and its Loading cell's order; and
       §4.2's Desktop and Phone placement lines for GlucoseProfile, BasalCard,
       MealSizeCard, InsulinSummaryCard, BolusReviewCard and LowEventsCard;
       and the surfaces spec's placement requirements for the low events card
       and the insulin cards, removing the mock's requirement.
    6. Take before and after renders through the permitted offline QA serve
       at 1440 × 900, 1280 × 720, 1120 × 720, 1024 × 768, 768 × 1024 and
       390 × 844, synthetic stores only.
    7. Leave #694 open: the Insulin summary's and the Bolus review's form is
       a later piece, pending the operator's answer.

    Built by #694's piece 2 (`openspec/changes/archive/2026-12-15-overview-restructure-build/`):
    the mock is deleted, and the stories this entry names run on
    `Screens/Overview` under the same names.

### 2.6 Deferred (not cut)
Not built in the current screens. The engine still serves what each needs, and
nothing is removed from the engine or the fixtures for them.
- Pattern evidence drill-in (its aligned-episodes chart is now the open
  card's TraceChart, §2.5 2026-10-14; the dated episode list is still deferred):
  from an open Pattern, one screen with one
  aligned-episodes chart (each episode's glucose trace aligned at its trigger —
  the bolus for meal patterns, the treatment for treated lows, the night for
  overnight lows — with the median on top) and the dated episode list beneath
  (peak ▲ / nadir ▼ → resolution); the engine already serves the episodes.
  Operator, 2026-10-13: wants to see the glucose impact without "too many
  graphs" — one chart per drill-in.
- A rank number on collapsed Queue rows.
- Other statistics on their own labelled lines in the open Pattern
  ("High-carb sequences 9 / 35 less in range · 17–36%").
- The "(example)" caption on a Setting shown as an example.
- A designed signed-out page (2026-11-28, #534): after Sign out the person
  lands on the provider's end-session page or a plain "Signed out." with no
  way back into Harmonic.

## 4. Component inventory (approved 2026-10-12)

Thirty components (the TraceChart replaced the CauseWaffle and the
BasalCard joined, §2.5 2026-10-14; the Delta joined, §2.5 2026-10-13 and
2026-10-19; the HabitCard joined, drawn by the PatternCard's component, §2.5
2026-10-19; the MealSizeCard joined, §2.5 2026-10-19; the IsfCard retired,
§2.5 2026-10-20 #564; the InsulinSummaryCard and the BolusReviewCard join,
§2.5 2026-10-25, locked 2026-10-26; the LowEventsCard joins, §2.5 2026-12-10,
locked 2026-12-10). Screens are composed only from these. Every state listed
gets a Storybook story in step 3. "Fields" are the only served data a component
may display; derived values name their formula in the provenance table.

### 4.1 Size per role (one each)

| Role | Size |
|---|---|
| Type | 34 figure · 22 title · 17 body · 13 label · 11 caption. Weights 400 and 600 only. Tabular numerals. |
| Primary button | 50 px, full width, `--primary` fill. One per screen. |
| Secondary button | 32 px, outlined neutral. |
| Text button | 32 px hit area, no fill. |
| Icon button | 44 px target, 20 px glyph. |
| Segmented control | 28 px. |
| Answer button (Prompt) | 44 px, outlined neutral, equal widths. |
| Navigation item | 44 px target, 24 px glyph. |
| List row | 48 px minimum. |

### 4.2 Components

Every component's error state is "Unavailable" with Retry at screen level
unless noted. Loading is a skeleton of the component's own shape.

**Shell**

1. **NavBar**: the phone tab bar and the desktop/tablet rail; five items, an
   icon above a label; the selected item has a pill behind its icon (§2.5,
   2026-10-14). The phone tab bar is 64 px above the device's bottom inset,
   with 24 px glyphs, its items centred in it (§2.5, 2026-10-14); on Firefox
   for Android it takes no inset (§2.5, 2026-10-19).
   - States: default; item selected; with a count badge; with an alert badge.
   - Fields: `prompts[answer=null]` length, Lows and Rises (Day count); `status.last_error` and
     `status.last_success_at` (Settings alert).
   - Desktop: the rail, with the same items and badges, opened by the
     wordmark (§2.5, 2026-10-13).
   - Glyphs: Queue, Changes, Overview, Day, and a gear for Settings. The
     sliders glyph belongs to the Setting kind.
2. **ScreenHeader**: the screen title plus one trailing slot (a control, or a
   labelled action). A tab screen's title is not drawn: the nav already shows
   it selected, so it is the h1 a screen reader reads, and the header draws
   only its slot, at the line's end, or, with nothing else, takes no height
   and leaves no gap under it (§2.5, 2026-10-20 and #585). A drill-down
   sub-screen, which the nav does not name, draws its title.
   - Desktop: a pane whose header draws nothing starts its content at the
     pane's top, so the Queue's ranking and the open item beside it start
     level (§2.5, #585).
   - States: default (a tab screen: nothing drawn); with action ("+ Log
     carbs"); with Day's day leading the line ("Sun 25 May ⌄"); unavailable
     ("Unavailable" + Retry); drill-down ("‹ Parent" back control above the
     drawn title, §2.2), with a count ("1 / 2"). The Overview's date moved
     under its window switch (§2.5, 2026-10-14).
   - Fields: none of its own.
   - Desktop: the same, at the top of each pane; a drill-down's back control
     sits in the header of the pane that owns it.
3. **SegmentedControl**: 14 / 30 / 90 d.
   - States: each option selected; disabled (window lacks coverage).
   - Fields: `outcomes_*.coverage.days`.
   - On the Overview, the line beneath it is the window's date span and its
     comparison: "30 Sep – 13 Oct · vs previous 14 d", or the span alone when
     the previous period has no data. Fields: `outcomes_*.span_start,
     span_end`, `outcomes_*.previous.window_days, span_start`.
   - Desktop: the same, full width of its group.
4. **Button**, in the roles from §4.1.
   - Settings' Sign out is the secondary role, spanning the column in the
     Token field's place (§2.5, 2026-11-28 #534).
   - States: default; pressed; focused; disabled; busy.
   - Fields: none.
   - Desktop: the same, with a visible focus ring.
5. **StatePill**: a one-word state, as a borderless tinted tag (§2.2).
   - States: Uncertain, Maturing, Better, Worse, Unclear, Focus, Not on pump
     (`--warn`, §2.5 2026-10-14 Done). An item's kind is never a pill; its
     glyph carries it.
   - Words only, at the one pill size; no glyph inside a pill.
   - Fields: `findings.outcome_patterns[].wide` (Uncertain: the pattern's Queue admission does not hold at its low end, ADR 485); the trial and focus lifecycle and result.
   - Desktop: the same.
6. **TransientBar**: a label plus one text action, shown above the tab bar.
   - States: "Snoozed until <date>" + Undo (§2.5, 2026-10-20); "Focus started" +
     Changes, which opens that tab (§2.5, 2026-10-20); "Waiting for pump" + Undo,
     after a Done (§2.5, 2026-10-14 Done); "Not saved" + Retry.
   - Fields: the snooze-until date (now + 14 d).
   - Desktop: the same, at the bottom of the detail pane; Undo also on ⌘Z.
28. **Delta**: one change between two served values, ▲ or ▼ and the amount
    (larger − smaller, between the values as printed), with an optional unit;
    every change on every screen is one (§2.5, 2026-10-13 and 2026-10-19).
    - States: the good way for its metric (green, `--wk-status-favorable`);
      the bad way (red, `--wk-status-adverse`); a metric where neither way is
      better (its arrow, neutral ink); unchanged as printed (no arrow,
      neutral ink).
    - The good ways, one table (`frontend/ui/direction.ts`): In range up;
      Below 70, Above 180, Mean, GMI, CV down; Peak down; Nadir up; a habit's
      share down; Lows down (§2.5 2026-12-10, the operator's vote c); none for Control-IQ's Delivered, Above and Below. Never the
      engine's verdict, which is the StatePill's.
    - Fields: the two values it compares, as each caller serves them.
    - Desktop: the same.

**Queue**

7. **QueueRow**: a collapsed recommendation, with a leading 20 px kind glyph
   (Pattern: rising dots; Habit: a loop of two arrows, §2.5 2026-10-19;
   Setting: sliders; named "Pattern" / "Habit" / "Setting" for assistive tech,
   and no kind pill), its title, one magnitude
   ("9 of 71 lows") and no cause (§2.5, 2026-10-14: "drop the leading cause
   entirely"; the open card names the causes). A Pattern with an impact ends in a trailing value:
   the caption Peak (high) or Nadir (low) on the title line, and beneath it
   the shared Delta (▲ / ▼ and the amount) of own − Typical as printed, with
   mg/dL, green or red by its direction: a lower Peak or a higher Nadir is
   the good way (§2.5, 2026-10-19). The row is two lines with or without it,
   and the chevron sits on the title line (§2.5, 2026-10-14).
   - States: default (multi-cause, no cause named); selected (desktop);
     mid-swipe (snooze reveal); the reveal filled with the accent's tint
     while a release would snooze; leaving (sliding off, then closing up,
     before it snoozes) (§2.5, 2026-10-23); single cause (the same row; the no-cause
     state is retired with the overnight Pattern, ADR 499);
     with impact, high (Peak) or
     low (Nadir); without impact (no trailing value); habit (the Pattern
     row with the Habit glyph; its magnitude the habit's case file's count; no
     trailing value; §2.5 2026-10-19); setting (current →
     suggested replaces the magnitude); setting Not on pump (the StatePill on the title line,
     inside its 22 px, so the row keeps its height; §2.5 2026-10-14 Done);
     snoozed (read-only: no chevron, swipe
     or selection; a last line "Until <date>" + Restore); loading.
   - Fields: `guidance.candidates[].title, kind, priority, admitted,
     preference`; `findings.outcome_patterns[].k, n` and the noun; a habit's
     case file's `summary.claimed, denominator, noun` (ADR 528); the
     impact as
     PatternCard reads it (the case file's `traces`, ADR 523), its delta the
     derived `own − typical`.
   - Desktop: a list row that selects into the detail pane. Snooze is an icon
     the open card's Snooze text action (shortcut S); there's no swipe.
8. **PatternCard**: the open pattern, showing the magnitude, a TraceChart
   (§2.5, 2026-10-14), and Focus (§2.5, 2026-10-20), drawn only while the
   served admission allows a Focus (drill-down.md). No Range: only a Setting
   has one; Uncertain carries a pattern's confidence (ADR 485). No cause is
   named, except a multi-cause Pattern's watched one.
   - States: episodes drawn; median and band (more than eight); empty chart
     ("No data"); Uncertain
     (the tag at the end of the magnitude line); with or without the impact
     line (Peak or Nadir · Typical, mg/dL, beneath the magnitude);
     pinned (Focus replaced by a "Focus" pill); no Focus while a change is
     watched; multi-cause (no Focus, the chart a drill-down row with a
     trailing "›", drill-down.md); multi-cause pinned ("Focus" over the
     watched cause's served title, §2.2 Caption + value pair); loading.
   - Header row: the title and (phone) the collapse chevron, a control that
     closes the card to its row (§2.5, 2026-10-23). Snooze is a text action
     centred beneath Focus (or the Focus pill), 16 px below it, on desktop
     only; on the phone the card swipes to Snooze as a row does, sized for
     the card (§2.5, 2026-10-23).
   - Fields: `outcome_patterns[].k, n, wide`; the count sentence (count,
     denominator, noun); the case file's `traces` (the chart, and the impact
     line: each cohort's highest or lowest served median at or after minute 0).
   - Desktop: fills the detail pane up to 720 px; no collapse chevron.
26. **HabitCard** (§2.5, 2026-10-19): a standalone habit's open card, drawn by
    the PatternCard's component from the habit's served data: the count in
    figure type ("2 of 6 highs"), a TraceChart of the habit's episodes against
    Typical with its episodes named Habit in the legend, and Focus (§2.5,
    2026-10-20), drawn only while the served admission allows one. No
    Uncertain (the engine serves none for a habit) and no impact line. Pinned,
    the Focus pill takes Focus's place; Snooze is the text action centred 16 px
    beneath either on desktop. On the phone the card swipes to Snooze as a row
    does, with no Snooze text action, and its chevron closes it to its row
    (§2.5, 2026-10-23).
    - States: episodes drawn (eight or fewer); median and band (more than
      eight); pinned; no Focus while a change is watched; loading.
    - Fields: `guidance.candidates[subject=habit:<lever>].title`; the habit's
      findings row's `chips` (the tone); its case file's (`finding:<lever>`)
      `summary.claimed, denominator, noun` and `traces` (ADR 528);
      `focus.focuses[].subject, status` (pinned: an active Focus under the
      habit's own key).
    - Desktop: fills the detail pane up to 720 px; no collapse chevron.
9. **TraceChart** (replaces the CauseWaffle, §2.5 2026-10-14): a Pattern's
   episodes against Typical, aligned at their start; glucose up on the one
   glucose axis every chart uses (at least 50–220 mg/dL, "mg/dL", 100 / 200 /
   300 labelled), minutes across ("Minutes", ticks every 60), dotted 70 and 180
   lines, a hairline at minute 0 when the window opens before it. Typical a grey
   median over its 25–75 band; the Pattern each episode's thin trace in its
   glucose colour (eight or fewer), else its coloured median over its band. A
   gap in the readings or in the served bins is left blank, never bridged.
   Legend: Pattern (Habit on a HabitCard, §2.5 2026-10-19), Typical (each
   only when drawn).
   - States: episodes; episodes with a gap; median and band; empty ("No data").
   - Fields: the case file's `traces.anchor, window_min,
     pattern.episodes[][].minute, bg, pattern.points[], typical.points[]`
     (`minute, median, p25, p75`; a bin is served only from three readings).
   - Desktop: wider, same marks.
10. **SettingCard**: the open setting, showing current → suggested in figure
    type, the time block as its title, a compact EvidenceChart, and the stat
    row every setting card ends in (§2.5, 2026-10-14): Estimate, Range, then
    the served count (Nights for basal, Meal runs for I:C). One button, Done,
    the card's primary (§2.5, 2026-10-14 Done).
    - States: default; range collapsed (lo = hi, single value shown);
      matured into a Trial (Changes link): the block lies in a matured basal
      Trial's served block (#506), whether or not it starts where the Trial
      starts; Not on pump (the StatePill on the title line, after the block).
    - Done: full width at the card's foot, where Focus sits on a PatternCard.
      Snooze: a text action centred 16 px beneath Done, on desktop only; on
      the phone the card swipes to Snooze as a row does, sized for the card,
      and its chevron closes it to its row (§2.5, 2026-10-23).
    - Fields: `guidance.candidates[].acknowledgment.state` (`not_on_pump`).
    - Fields: the suggestion is `guidance.candidates[].action[].recommended`
      of the action at the card's block start, the value a Done records
      there; every other number is the pooled 30 d analysis's, the one that
      suggestion is built from: `analyze.basal[slot].current, estimate.value,
      estimate.lo, hi, days, evidence.night_roster[].delivered_rate`;
      `analyze.ic_blocks[].current_values, estimate.value, lo, hi,
      evidence.counted_runs[].true_ic` and its length (ADR 523; §2.5,
      2026-12-10 #702).
    - Desktop: fills the detail pane up to 720 px.
11. **EvidenceChart**: a setting's evidence, one row of dots against current
    and the estimate in its range: a basal night's delivered rate or an I:C
    counted meal run's ratio. Dots that would
    touch spread either side of the row; beneath the ticks the axis names
    itself ("I:C · g/U") (§2.5, 2026-10-14).
    - States: default; zero variance (a compact strip); nights beyond the
      axis, counted ("‹ 3", "2 ›") in a gutter reserved at that end, outside
      the plot (§2.5, 2026-10-14).
    - The axis covers the marks, padded; it goes below 0 only when the range
      does. Every tick keeps its mark, but a tick label that would touch its
      neighbour is left out; the last, which carries the unit, always shows.
    - Fields: the pooled 30 d analysis's
      `analyze.basal[slot].evidence.night_roster`;
      `analyze.ic_blocks[].evidence.counted_runs[].true_ic` (§2.5, 2026-12-10
      #702).
    - Desktop: wider, same marks.

**Overview**

12. **GlucoseProfile**: 24 h over the selected window (14, 30 or 90 d). Shows
    the median, the 10–90% spread, the above-180 tint, the 70/180 lines with a
    250 tick, meal density, and one Median callout.
    - States: default; insufficient data ("No data"); not yet read (its
      skeleton).
    - Fields: `time_of_day[days].window.data_days`, `pooled.bins[]` (median,
      p10, p90), `pooled.meals`, `target_range`.
    - Desktop: from a 1120 px viewport the right column's first part, level
      with the window switch, above the BasalCard (560 px at 1120, 712 px from
      1272); from 768 to 1119 px beside the metrics (§2.5, 2026-12-10 #694).
    - Phone: under the metrics, the summary's last part.
13. **TimeInRangeBar**: five AGP bands, each labelled; 70–180 labelled
    "In range".
    - States: each window.
    - Fields: `outcomes_*.metrics.tbr_lvl1, tbr_lvl2, tir, tar_lvl1, tar_lvl2`
      (bands derived as differences).
    - Desktop: the same.
14. **MetricFigure**: a value, its unit, and its change against the previous
    period of the same length (a Delta: arrow, units, green or red by its
    direction on every metric, §2.5 2026-10-19), the difference taken between
    the values as printed.
    - States: moved the good way (green); the bad way (red); unchanged
      (neutral); not available; no previous data (no change).
    - Fields: `outcomes_*.metrics.tir, mean_glucose, gmi, cv, tbr_lvl1,
      tar_lvl1`, and the same under `outcomes_*.previous.metrics`.
    - Desktop: the same, in a row.
15. **DayRibbon**: a week of days, gapless, on one band with one trace that
    runs on from day to day, hairline dividers, and each day's weekday and
    date above and ▽/△ counts or ✓ and in-range % beneath; each day picks
    itself.
    - States: default; selected; a week without readings.
    - Fields: `day_navigator.days[]`.
    - Day's month is its weeks stacked, with ‹ › stepping to the previous and
      next month (loading, or Unavailable with Retry, while a month is not
      read); on phone the weeks scroll inside the drop-down under its name
      and ‹ ›, which end above the tab bar (§2.5, 2026-11-10); desktop keeps
      the selected week in view, across months. Selected:
      the whole column takes a `--primary` tint at 18%, 7 px radius, behind the
      trace, and its weekday and date are `--primary`; no bar. (The standalone
      DayTile went with the Overview's recent-days strip, §2.5 2026-10-14.)

22. **IsfCard**: retired (§2.5, 2026-10-20 #564). Harmonic serves no ISF
    estimate, so neither the Overview nor the Queue draws one.

25. **BasalCard** (§2.5, 2026-10-14; 2026-10-20 #564): the basal estimate
    for the selected window, the first card below the Overview's summary.
    Titled "Basal" with "estimate". The day's 48 half-hour slots: the
    programmed rate a dashed step, each slot's estimate a solid tick over its
    range, ▲ or ▼ above a slot whose staging verdict asserts a move; the rate
    ticks with "U/h", the hours 00:00–24:00; legend Current, Estimate, Range.
    Nothing to act on.
    - States: with moves; holds (no marks); no data ("No data"); not yet read
      (its skeleton).
    - Fields: `analyze.basal[].slot, current, estimate.value, lo, hi,
      asserts_move, direction`, read from `/api/analyze?window=N`.
    - Desktop: from a 1120 px viewport the right column, under the
      GlucoseProfile, at its own content's height; from 768 to 1119 px across
      the body, under the LowEventsCard and above Meal size (§2.5, 2026-12-10
      #694).
    - Phone: under the LowEventsCard, in proportion with Meal size.

27. **MealSizeCard** (§2.5, 2026-10-19): how far glucose climbs after meals of
    each size, over the selected window as the estimates are (§2.5, 2026-10-19
    #565), below the basal estimate, its height (§2.5, 2026-10-19 #559;
    2026-10-20 #564). Titled "Climb by meal size" (§2.5, 2026-10-23 #611). One row per size, <25 g, 25–39 g, 40–59 g
    and 60 g+, each two lines on one shared mg/dL axis (§2.5, 2026-10-20 #602):
    Climb, then At 3 h, each its median as a dot on a capped 25–75% whisker,
    Climb's in neutral ink and At 3 h's in the estimate blue; the signed
    medians in one column after the plot, At 3 h's followed by "n of N meals"
    where it read fewer than the size's meals. Each size's bounds over its
    meal count start the row. Grid lines at the ticks, a stronger one at 0;
    the legend Climb, At 3 h, 25–75% beside "mg/dL" beneath the axis. Nothing
    to act on.
    - States: populated; a line of one meal (its dot, no whisker); a size of
      no meal (its row, "–"); a size with no At 3 h (its Climb line, "–"); no
      data ("No data"); not yet read (its skeleton).
    - Fields: `meal_size.window`; `meal_size.sizes[].carbs_from,
      carbs_to, count`, `climb.median, p25, p75`, `at_3h.median, p25, p75,
      count`,
      read from `/api/explore/meal-size?days=N`.
    - Desktop: across the body at its own content's height, from a 1120 px
      viewport 24 px under the taller of the two columns, from 768 to 1119 px
      under the BasalCard (§2.5, 2026-12-10 #694).
    - Phone: under the BasalCard, in proportion with it.
29. **InsulinSummaryCard** (§2.5, 2026-10-25, locked 2026-10-26): the
    selected window's insulin as daily averages, titled "Insulin summary".
    Three blocks, each a headline row with its value at the §4.1 title size
    (22 px, as MetricFigure's value) and its parts at body size, every row label, share, value: "Average daily insulin" in U, with
    Basal and Bolus; "Average daily boluses", with Manual and Control-IQ;
    "Average daily carbs" in g. Neutral ink only. Nothing to act on.
    - States: populated; no boluses in the window (Bolus 0.0 U with its share,
      the boluses 0.0 with "–" for each share); no data ("No data"); not yet
      read (its skeleton). A null value prints "–".
    - Fields: `insulin.window, delivery_days`, `daily_dose.units`,
      `basal.units, share`, `bolus.units, share`, `boluses.count`,
      `boluses.manual.count, share`, `boluses.control_iq.count, share`,
      `carbs.grams`, read from `/api/explore/insulin?days=N`.
    - Desktop: below Meal size, the first half of a row beside the
      BolusReviewCard, from a 768 px viewport, at one height with it, the row
      as tall as its taller card's content (§2.5, 2026-12-10 #694).
    - Phone: below Meal size, before the BolusReviewCard.
30. **BolusReviewCard** (§2.5, 2026-10-25, locked 2026-10-26): the selected
    window's bolus units as daily averages, titled "Bolus review (daily
    average)" on one line, the title the operator's request named (Tandem
    Source's own). Two blocks under their headings, every row label,
    share, value in U at body size: Type (Food, Correction, Override,
    Control-IQ) and Delivery method (Standard, Extended, Quick, Control-IQ).
    Neutral ink only. Nothing to act on.
    - States: populated; no boluses in the window (every row 0.0 U, "–" for
      its share); no data ("No data"); not yet read (its skeleton). A null
      value prints "–".
    - Fields: `insulin.window, delivery_days`; `by_type.food, correction,
      override, control_iq` and `by_method.standard, extended, quick,
      control_iq`, each `units, share`, read from
      `/api/explore/insulin?days=N`.
    - Desktop: below Meal size, the second half of the row the
      InsulinSummaryCard sets out, at its height (§2.5, 2026-12-10 #694).
    - Phone: below the InsulinSummaryCard, the Overview's last card.
31. **LowEventsCard** (§2.5, 2026-12-10, locked 2026-12-10): the
    selected window's Lows and what was eaten for them, as counts, titled
    "Low events". Two blocks, every row label, value and change: Lows at
    the §4.1 title size with its Delta against the previous window (fewer
    green, more red), and Carbs eaten, No carbs and Not sure beneath at body
    size; Pre-empted lows at the title size, the last row. Neutral ink but
    the Delta. Nothing to act on.
    - States: populated (Lows rising); Lows falling; not watched (no
      observed day: the four Carb log counts "–"); a previous window partly recorded, or with
      no Low count (no change, no previous count); no Lows (0); no data ("No
      data"); not yet read (its skeleton).
    - Fields: `low_events.window`, `lows`, `previous.lows, reading_days,
      data_days`, `answers.confirmed_rescue, explicit_no, not_sure`,
      `carb_logged_lows`, `preempted_lows`, and `observed_days`, never
      printed, only whether it is 0; read from
      `/api/explore/low-events?days=N`. Carbs eaten is
      `answers.confirmed_rescue + carb_logged_lows`, answers and covered
      Lows, not matched Lows (§2.5);
      the change is `lows − previous.lows` as printed.
    - Desktop: from a 1120 px viewport the left column's last part, under
      the metrics, 360 px wide, at its own content's height; from 768 to
      1119 px across the body under the summary, above the BasalCard (§2.5,
      2026-12-10 #694).
    - Phone: the first card after the summary, above the BasalCard.

**Changes**

16. **ChangeCard**: the active Trial or Focus (§2.5, 2026-10-14).
    - A Trial: the setting and block as the title ("I:C 11:00–14:00"), the
      state pill on that line, the date beneath; before → after per block in
      the shared columns (one setting the figure: its slot, before → after, its units; a
      whole-profile switch each setting named on its own line); the data
      collected: Days "n of N", and for a carb ratio Trial Meals before and
      Meals after; End at its foot once matured.
    - A Focus: how often the habit happened before → after, its meals as
      ticks against the gate, and Before/After values with a Δ once matured,
      with End. The share's Δ and each outcome's are green or red by their
      direction (the habit less often, Peak lower, Nadir higher), whatever
      the verdict in the pill (§2.5, 2026-10-19). A Focus pinned on a Habit has no Pattern: its title line is
      the habit and its date (§2.5, 2026-10-19).
    - States: Trial maturing; Trial matured with a result (Better / Worse /
      Unclear); carb ratio Trial (meals); whole-profile switch; Focus with no
      data yet; Focus maturing; Focus matured with a result (the engine's
      verdict on the habit); none ("No active change").
    - Fields: `trials.trials[]` (parameter, block, changed_at, before, after,
      changes, maturing, state); the active Trial's
      `reassessment.comparison.denominators.*.contributing_meals`;
      `focus.focuses[]`; a Focus's retained comparison (`readiness.after`
      count and required, `adherence` before and after rate and assessment,
      `outcomes` peak, nadir, tir, tbr, tar); `admission`.
    - Desktop: the same, in the Changes pane.
    - Beside it on the Changes screen (§2.5, 2026-10-14 Done): the "Waiting
      for pump" ListGroup, in the slot between the current change (with its
      modules) and the Previous row, one ListRow per Setting waiting after a
      Done, drawn as a Previous row is, in the same columns: its name and
      block, then current → suggested; no date and no result pill. Fields:
      the Trial roster's `waiting[].parameter, acknowledgment.blocks[]
      .start_min, end_min, current, recommended, units` (`/api/verify/trials`,
      which Changes reads in place of the guidance, ADR 524).
23. **ChangeTrace**: the active Trial's glucose before and after, for the
    changed block (§2.5, 2026-10-14).
    - Before grey, After the accent: a median over its 25–75% band, or each
      episode as a thin line when an arm has fewer than three; 70 and 180
      dashed; "mg/dL" once; the legend names the episode once ("Nights",
      "Meals"), then "Before 55" and "After 2" in the engine's counts; an arm
      that left meals off prints its count against the card's meals, "Before
      71 of 74" (§2.5, 2026-10-19, one meal count).
    - States: by clock across a block (basal; ISF); across the whole day (a
      whole-profile switch); at each in-block meal bolus, −30 to 240 minutes,
      with "Minutes" (carb ratio); an arm drawn episode by episode; an after
      with nothing read yet, the before drawn alone and "After 0" (§2.5,
      2026-10-19).
    - Fields: the comparison's `views.before|after.trace` (`alignment`,
      `start_min`, `start`, `end`, `episodes`, `left_off`, `bins[].t, median,
      p25, p75`, `traces`) and `denominators.before|after.contributing_meals`
      (ADR 524).
    - Desktop: the pane's width.
    - Phone: at 390 and 320 px the legend's episode name, Before (with any
      "of N") and After hold one row; a meal trace's keys close up on the
      narrowest phone to keep it (§2.5, 2026-10-23 #611).
24. **ChangeMetrics**: one module of a Trial's metrics, before → after with
    the shared Delta, in fixed columns shared by every module (§2.5,
    2026-10-14).
    - Every Δ green or red by the way it moved for its metric, maturing or
      matured, never by the engine's verdict (§2.5, 2026-10-19, colour shows
      direction).
    - States: In range / Below 70 / Above 180 (the target metric strong);
      Mean / GMI / CV; Basal vs Pump profile: Delivered (U/h), Above and
      Below (% of the time), where neither way is better (neutral Δ); a
      glucose module closed by its "Readings" row, before → after, with no
      Δ; a maturing Trial's module (each Δ coloured as a matured one's); an
      after with nothing read yet (each after blank, no Δ) (§2.5, 2026-10-19).
    - Fields: the comparison's `outcomes[key=tir|tbr|tar|mean|gmi|cv].before,
      after`; `outcomes[key=tir].denominators.before, after`
      (Readings); `views.before|after.basal.delivered, above, below` (ADR 524,
      ADR 554).
    - Phone: one line a row from a 360 px phone, the label column never
      narrower than the longest label; narrower, each label on its own line
      above its values, the columns unchanged (§2.5, 2026-10-19, one meal
      count).
    - Desktop: the same, the pane's width.

**Day**

17. **DayChart**: one day. Shows glucose with the 70–180 band, a marks lane
    (a Pattern glyph at each of the day's findings, every moment the engine
    counted toward a habit, above the meal / correction and logged-carb
    markers), basal as its difference from the Pump profile (above, below,
    Suspend hatched, on a signed U/h scale; §2.5, 2026-10-14), and an event
    list below, where a counted bolus carries its habits' titles and any other
    finding is its own Pattern row with its reading (§2.5, 2026-10-14, every
    finding of the day).
    - States: default; no data; with logged carbs, which carries findings of
      several kinds; on the phone mid-swipe, the next or previous day's chart
      beside it, or its skeleton (§2.5, 2026-10-23, the Day swipe follows the
      finger).
    - Fields: `timeline.cgm, boluses, basal, pump_events, sleep_windows`;
      `carbs.carb_entries`; `model_view.findings[].t, kind, bg,
      levers[].lever, title` (`/api/model-view?date=`).
    - Desktop: wide, under the selected week's DayRibbon.
18. **PromptCard**: one prompt, a Low or a Rise (§2.5, 2026-10-14 Rises).
    A Low shows "▼ Low · <date time> · <mg/dL>", its sparkline over the 70
    line with the nadir ringed, Yes · No · False low; a Rise shows
    "▲ Rise · <date time> · <mg/dL>", its peak's, over the 180 line with the
    peak ringed, Yes · No. On phone Not sure is a text action centred beneath
    them (the swipe is its shortcut, by a Queue row's rule, §2.5 2026-10-23).
    - States: unanswered; Yes recorded (a checkmark on Yes, labelled "Recorded"
      for screen readers only, plus the optional grams field); mid-swipe (Not
      sure); the reveal filled with the accent's tint while a release would
      record Not sure (§2.5, 2026-10-23); each a Low or a Rise.
    - Fields: `prompts[].detector, anchor_t, key_t, key_bg, cgm`; answers
      posted to `/api/prompts/answer` with `detector` and `anchor_t`; grams via
      `PATCH /api/carbs/{id}`.
    - Desktop: a last button, Not sure, instead of the text action and the swipe.
19. **LogCarbsEntry**: a grams field sized to 3 digits, Time (a tappable row,
    default now), and Save.
    - States: empty; filled (§2.5, 2026-10-25: Save closes it, and a refusal
      is the bar's "Not saved").
    - Fields: posts `t, grams, certainty` to `/api/carbs`.
    - Desktop: a popover anchored to "+ Log carbs"; on phone, a bottom sheet
      on the system keyboard.
21. **InsulinBar**: the selected day's insulin, "Insulin" and its total
    above one stacked bar of it, its parts labelled beneath in U and %: Basal
    (delivered, grey as the chart's basal), Meal (the meal teal), Correction
    (neutral ink) and Control-IQ (its automatic boluses only, hatched). Each
    value prints its own rounding to one decimal; each % is the part as
    printed ÷ the total as printed.
    - States: default; no data (no bar); loading.
    - Fields: `timeline.insulin_totals.basal, meal, correction,
      control_iq_bolus, total` (ADR 492); `null` serves no bar.
    - Desktop: the same, the parts in one row, beside the Lows and Rises rows
      under the selected week.

**The app**

22. **AdvisoryNotice**: §1.5's Advisory term as a title, its meaning beneath,
    and Understood, the one primary, centred on the canvas before any tab
    (§2.5, 2026-11-02).
    - States: default.
    - Fields: §1.5's own text.
    - Desktop: the same.

**Settings**

20. **ListRow**: label, inline value or state, ›; read-only rows have no ›.
    - States: navigable; read-only; with alert ("⚠ Failed"); with a secondary
      button ("Update"); a previous change (Changes · Previous: its name and
      block, date, what moved in the shared columns, its result pill); field
      (the account form's Email and Password, and the root's Token); with a
      served detail beneath the label, wrapped at any width (the Error row's
      raw text under its label, §2.5 2026-10-14).
    - Fields: `status` (`last_error_label` inline, `last_error` beneath);
      `credentials.configured, email` (masked), `region`;
      `pump_settings.profile.segments[]`.
    - Desktop: the same.

The Glossary page is ListRow plus `.glossary` definitions. The Pump profile
segment table is ListRow in a dense variant. The Token field (§2.5,
2026-10-14) is a field row in its own group under the root list, with Save,
the root's one primary, beneath it; it is on the root, in Loading, in
Unavailable and in Stale (§2.5, 2026-11-28 #534), and the token is kept in the
browser, never read back from the engine. For a browser the status read says is signed in, Sign out, a secondary
Button, takes the Token field's place on the root and in Loading, Unavailable
and Stale, and the root has no primary (§2.5, 2026-11-28 #534).

## 3. Files beside this document
- `build.py`: the exploration generator. It reads captured API answers, which are not committed.
- `provenance.tsv`: every value in the last exploration render, mapped to its source field.
- `copycheck.py`: lists every visible string in a mockup and flags microcopy, exempting `.glossary`.

---

## Appendix — consolidated brief from the first exploration (2026-10-12)


This brief is the single source of truth. It supersedes `SPEC.md` and every
earlier round message. Decisions recorded here are settled; do not re-open them.

### 0. Context
Harmonic is a self-hosted tool for one person on a Tandem pump with Control-IQ.
It suggests changes to basal, correction factor (CF) and carb ratio (CR), and
coaches habits. It is **advisory only** and never writes to the pump.

The engine is good. The user has rejected three UI generations because they were
exploration workstations. This is a rewrite in place: **simplify the
experience, not the engine.** Hide complexity; don't remove capability.

Platforms: phone first, then tablet. Desktop gets its own layout.

### 1. Absolute rules (any violation is a failure)
1. **No microcopy.**
   - Allowed: labels, values with units, counts with denominators, dates,
     durations, axis and legend labels, one-word state pills, one-verb buttons.
   - Banned: sentences, questions, subtitles, captions, explanations, empty-state
     prose and tooltip sentences.
   - The single exception is the Glossary list (inside `.glossary`), where each
     entry gets a one-line definition.
2. **Engine-only content.**
   - Every visible number or data label traces to a captured payload in `api/*.json`.
     Record each one in `provenance.tsv` as engine, derived (state the formula),
     prototype, example or UI.
   - Never invent labels, actions, advice, thresholds or targets. The engine has
     no clinical targets except the 70–180 range.
   - Untraceable means deleted.
3. **No predictions.**
   - Before/after appears only for a change the user has made, using data
     collected after it.
4. **Never mix units.**
   - Never pair numbers with different denominators.
   - An interval sits only next to the statistic it belongs to.
5. **Colour is never the only signal.**
   - Pair it with a glyph (▲ ▼ ✓ ⚠ !), a label or a position.
6. **At most one primary button per screen.**
   - It must be the only accent-filled control on that screen.
   - It sits apart from other tap targets, outside any swipe area.
   - It must be hard to hit by accident.
7. **Every screen fits its frame.**
   - No scrolling, no clipping. `harness.js` must report `data-harness="ok"`.
   - When a screen doesn't fit, cut content. Never shrink type below 11 px.
8. **Every screen owns only its own content.**
   - No stray controls, status strips or toasts that look like content items.
9. **Real data stays in the scratchpad.**
   - Nothing goes into the repo.
   - Never run `harmonic serve` or `fetch`.
   - New captures use the in-process FastAPI TestClient against `work.db` with
     `enable_fetch_loop=False`, the pattern already used in `build.py` and its
     neighbours.

### 2. Craft standard (the current mockup fails this; fix it)
The user's latest verdict: "undesigned, uninspired". Specific failures:
- Three different button sizes on one screen.
- The time control doesn't look tappable.
- The grams field is sized for 900 g.
- A popover hovers in an arbitrary place.
- Charts aren't full width.
- Stacked prompt cards: you can't tell what a keyboard belongs to, and you can
  swipe one item while answering another.

Build a small, explicit design system and apply it everywhere. Write it at the
top of the page as a token sheet, as labels and swatches, not prose.

**Type scale:** 5 steps at most, for example 34 large title / 22 figure /
17 body / 13 label / 11 caption, with tabular numerals for every number.

**Spacing:** a 4/8 grid. Side margin 16 phone, 24 tablet, 32 desktop. One rhythm.

**Controls: exactly two button sizes.**
- Primary: full width, 50 px tall.
- Compact: 32 px, used for outlined neutral and text buttons.

Other control rules:
- Icon buttons are 44 px touch targets.
- Anything tappable looks tappable. A value you can change (e.g. Time) is a
  native-style row with a value and a chevron, or an inline picker pill.
- Inputs are sized to their content. The grams field fits 3 digits, has the
  unit inline, and the number is the visual focus.

**Framing:** as little as possible.
- No boxes that only group things.
- Use full-bleed sections, hairline separators and spacing.
- Keep a container only where it does a job:
  - the expanded Queue card, as a subtle surface change
  - sheets and popovers
  - Day tiles
- Charts span the full content width. Tables have no outer borders.

**Overlays:**
- Phone and tablet use bottom sheets attached to the system keyboard.
- Desktop uses a popover anchored to and visually connected with its trigger
  (with an arrow or edge alignment), or a centred modal. Nothing floats
  arbitrarily.

**Keyboards:**
- The app uses the native numeric keyboard (`inputmode="numeric"`). The mockup
  draws an iOS-style system numeric keyboard docked to the bottom edge, directly
  attached to the focused field's sheet or screen.
- The tab bar is hidden while the keyboard is up.
- Desktop draws no keyboard.

**Look:** clinical, premium, restrained.
- Palette: warm paper, white, teal accent.
- Glucose colours: `--low` / `--inrange` / `--high` / `--vhigh` (see `harness.css`).
- Radii: about 10 px containers, 8 px controls.
- No soft shadows except on overlays.
- No cute chips, no bubbly pills.

**Feel:** a native app, iOS grouped-but-flat. Not a website, not a stack of cards.

### 3. Information architecture (settled)
Tabs, plain nouns: **Queue · Changes · Overview · Day · Settings**. Line icons.
Phone uses a bottom tab bar; tablet and desktop use a left rail.

**Badges:** one system, top-right of the icon, 16 px.
- Count badge: a neutral-dark pill. Day shows the number of unanswered prompts.
- Alert badge: a warning-colour circle with "!". Settings shows it when the
  last sync failed.
- No other screen shows sync state.

### Queue
Owns only the ranked recommendations.

**Order:** `guidance.candidates` where `admitted` is true and
`preference.set_aside` is false, sorted by `priority` descending. That gives
Highs after meals 40, Highs after treating lows 29, Lows after meals 14, and
Lows after correcting highs 10.

**Cards:** one stack of identical cards.
- Collapsed: rank, title, kind (Pattern / Setting), headline count, chevron.
- Tapping expands a card in place, accordion style. The others stay visible.
  There's no sheet.

**Expanded Pattern card:**
- Headline from `findings.outcome_patterns[key]` k/n, worded with the engine's
  outcome words, e.g. "Meals ran high 34 / 150", with "Range 19–27%" from that
  pattern's `wilson`.
- Causes on the SAME denominator: Carb undercount 22 / 150, Late bolus 8 / 150.
- Other statistics on their own labelled line with their own interval:
  "High-carb sequences 9 / 35 less in range · 17–36%".
- A "Wide" pill when `support.wide`.
- Episodes as plain dated rows (peak ▲ / nadir ▼ → resolution), with no count.
  Low values use `--low` plus ▼.
- **Pin** is the only action, the primary, at the foot of the card.

**Expanded Setting card:**
- current → engine estimate with units, Range lo–hi, n with its engine noun
  (e.g. "19 days").
- One compact full-width chart of current (step) vs estimate with its CI band.
- **No button.** A Trial starts by itself when the pump reports the new value.
- No setting is admitted today. Show one as an example from
  `analyze.json` basal 07:00–08:00, captioned "(example)".

**Snooze:**
- The only removal. It lasts 14 days and returns early if the evidence changes.
- Phone and tablet: swipe a collapsed card to reveal a **snooze icon**, line
  drawn, with no text, date or coloured block.
- Desktop: an icon-only button in the detail header (`aria-label` "Snooze 14 days").
- After snoozing, a transient bar shows "Snoozed · Until 26 Oct" with **Undo**
  as neutral text. It sits above the tab bar, or at the bottom of the desktop
  detail pane.
- A quiet footer row "Snoozed · N ›" at the end of the list appears only when
  N > 0. It opens the Snoozed list (rows with "Until <date>" and Restore).
- There is no dismiss and no "never".

**Desktop Queue:** master–detail.
- Ranked list on the left, with the selected row shown by tint, an accent bar
  and a focus ring. Arrow keys move the selection.
- Detail on the right, with the snooze icon button top-right and Pin at the foot.
- No hover-revealed actions anywhere.

### Changes
A watched change is either a **Trial** (a pump setting change, detected
automatically) or a **Focus** (a habit pinned by hand). One is active at a time.

- **Active card:** a Trial, carb ratio 07:00–11:00, 4 → 4.4 g/U, labelled
  "Maturing", Days 0 / 14, with frozen Before (14 d) values and an empty After
  column. This is an **example** state: no data has arrived since the change.
- **Last change:** one row: Trial · Profile · 5 Aug, Unclear, in range
  81.4% → 77.7%, ▼3.7 pts.
- Result words: Maturing / Unclear / Better / Worse.

### Overview
- Segmented 14 / 30 / 90 d control.
- Hero: in range 65.9% with ▼12.2 pts vs 90 d.
- Three five-band time-in-ranges bars with band labels (superseded 2026-10-13:
  one bar, for the selected window).
- A short designed table: Below 70, Above 180, Mean, Pre-meal, Post-meal 2 h.
  Columns are 14 / 30 / 90 plus Δ 14/90 with arrows. The selected window is
  emphasised and the others quieter. Red and green apply only to the below- and
  above-range shares; other arrows are grey.
- The engine's fixed 30-day time-of-day strip.
- Tablet and desktop: the full 10-row table.
- `tar_lvl1` already includes everything above 250 and `tbr_lvl1` everything
  below 54. **Never add the two levels.**
- Pre/post-meal medians are **prototype** values: 150/142/136 and 170/161/141.

### Day
Owns the day, carb logging and prompts.

**Day navigator** (the user likes the current app's navigator), restyled:
- Tiles with weekday/date, a sparkline over a tint (green clean, amber highs
  only, red lows), ▽N / △N counts or ✓, and in-range %.
- Data from `/api/day-navigator?month=2026-09`. Capture it into
  `api/day_navigator_2026-09.json` if it isn't there.
- Phone: a swipeable week strip, with a Month sheet holding the full grid.
- Tablet and desktop: the month grid in the left pane, the selected day on the right.

**Day content:**
- 4 stats.
- One full-width chart: glucose with the range band, bolus markers (meal vs
  correction; the timeline has no other type), basal delivered vs programmed,
  and logged-carb markers with a legend.
- A short timestamped event list.
- Use `timeline_2026-09-29.json` and `carbs.json`.

**Log carbs:** a labelled control "+ Log carbs" in the Day header.
- Phone: a bottom sheet on the system keyboard containing:
  - a grams field (focused, 3 digits)
  - Time as a tappable row defaulting to now
  - **Save** as the only primary
- No certainty control and no preset amounts.
- Desktop: an anchored popover.
- Engine call: POST `/api/carbs`. A typed amount is sent with certainty "exact".

**Prompts:**
- Unanswered prompts appear as one section row on Day, "▼ Lows · 3 ›", plus the
  Day tab badge.
- The Prompts screen shows **one prompt at a time**, with "1 / 3" in the header.
  The prompt shows "Low · 26 Sep 13:27 · 69 mg/dL" and a full-width sparkline
  with the low marked.
- Under the label "Carbs" sit three neutral buttons: **Yes · No · False low**.
- **Yes** records immediately as carbs with unknown grams (one tap). It then
  shows "Recorded", an optional grams field focused on the system keyboard, and
  a "Next" text action.
- **Swiping the prompt** records "not-sure". Desktop shows Not sure as a fourth
  button instead.
- Nothing else is interactive while a prompt is active.
- Engine calls:
  - POST `/api/prompts/answer` with answer ∈ {carbs, no, not-sure, false-low}
  - PATCH `/api/carbs/{id}` for grams added later
- Never show the engine's question or context sentences.

### Settings
The root is a grouped list:
- **Tandem Source** (inline "⚠ Failed") ›
- **Pump profile** (inline "P008") ›
- **Glossary** ›

**Tandem Source:**
- State ⚠ Failed
- Last success 30 Sep 17:18
- Last attempt 12 Oct 14:52
- Error "HTTP 400 · eventIds"
- Data 5 Jul 2025 – 30 Sep 2026 · 228 d
- Email · Region: fully masked plus US
- Password: Set, with a compact outlined Update button
- Never show a real email or a secret.

**Pump profile:**
- Header: P008 · 12 Oct 14:52
- DIA 5 h · Max bolus 15 U · Target 110 mg/dL
- A read-only segment table: start, basal, CF, CR.

**Glossary:**
- Lists only the terms visible in the app, alphabetically, each with a
  one-line definition.
- Sources: the repo's `frontend/glossary.js` and `CONTEXT.md`.
- "Hide 14 d" is replaced by "Snooze".

### 4. Screens to deliver
**Phone (390×844):**
- Queue (card 1 expanded)
- Queue (card 2 expanded)
- Queue just after a snooze (confirmation bar)
- Snoozed list (example)
- Queue setting card (example)
- Changes (example)
- Overview
- Day (week strip)
- Day month sheet
- Prompts (Yes tapped, keyboard up)
- Prompts (mid-swipe on Not sure)
- Log carbs (keyboard up)
- Settings root
- Tandem Source
- Pump profile
- Glossary

**Tablet (1180×820):**
- Queue
- Overview
- Day

**Desktop (1440×900, `.desktop` frame):**
- Queue (master–detail)
- Queue with the setting selected (example)
- Overview
- Day (month grid with the selected day, Log carbs popover open)

At the top of the page, add the token sheet (type scale, spacing, the two
button sizes, colours, input and row specs), drawn with swatches and labels.

### 5. Files and checks
**Working folder:**
`/private/tmp/claude-501/-Users-connor-Code-harmonichq-harmonic/8b673b5e-3331-415c-923a-a53babd464ea/scratchpad/redesign/`

**Inputs:**
- `api/*.json`: the captured engine answers
- `work.db`: for any new capture, read-only via TestClient
- `harness/harness.css` and `harness/harness.js`

**Previous agent's output (reference only):** `out/final/`
- `build.py`, `provenance.tsv` and `mockup.html`, a mid-revision state of a
  previous agent; its Day screens overflow
- Treat it as reference. Its data mappings are verified; its visual craft is
  rejected.

**Write to `out/v2/`:**
- `build.py`, a generator reading `../../api/*.json`
- `mockup.html`, linking `../../harness/harness.css` and `harness.js`
- `provenance.tsv`

**Checks:**
- `harness.js` must print `data-harness="ok"`:

  ```
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --virtual-time-budget=3000 --dump-dom file://<mockup> | grep -o 'data-harness="[^"]*"'
  ```

- `python3 ../../copycheck.py <mockup>` may flag only data labels, never a
  sentence outside `.glossary`.
- Look at your own renders before reporting:
  `--screenshot --window-size=2900,<tall>`, then crop regions.
