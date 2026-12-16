# Design — the Overview's restructure (#694, piece 1)

## ADR 694 — Two columns to the fold, the shipped cards unchanged

Connor's request (#694) is an Overview a wearer reads without scrolling on a
laptop. The structure step drew three structures from the shipped cards over
the synthetic `wearer` store, and Connor chose A: "I don't care. Maybe A."
(2026-12-10). Structure A, as approved:

- Laptop and desktop, first screen: left, the window switch, the metrics and
  the Low events card; right, the glucose profile, then the whole basal
  estimate. At 1280 × 720 both columns end inside the first screen with no card
  cut; at 1440 × 900 the top of Meal size also shows.
- Below: Meal size across, then the Insulin summary and the Bolus review as
  halves.
- From 768 to 1119 px the basal estimate drops below, at full width.
- Phone: the summary, Low events, the basal estimate, Meal size, the Insulin
  summary, the Bolus review.

The lock holds these rules. None reopens in the session.

1. **Only places move.** Every card, the metrics, the glucose profile and the
   window switch draw exactly as they do today, from the same components and
   the same served fields: no new number, word, advice, control or state, and
   no card's own form changes. #694's other complaint, that the Insulin summary
   and the Bolus review "do not read as useful at a glance in their current
   form", is not this lock's: structure A moves them below the fold as they
   are. It stays open on #694 as a later piece, pending Connor's answer, and
   building this lock does not close #694. One width follows from the place:
   the window switch sits in the metrics column, so below about an 820 px
   viewport it narrows with that column, to 280 px at 768 (today 320 px).
   Kept as drawn; holding 320 px would push it 40 px into the gap, out of line
   with the metrics.
2. **A chart keeps its height.** §2.2 Charts already decides it: a chart takes
   its container's full width and lays out to it at its true type size, and its
   height is its own constant. So the basal estimate at 712 px is the same
   chart, 408 px narrower; its legend and its hours fit (the slack table). Not
   a vote.
3. **The widths the summary uses hold.** The body's 1120 px maximum; the
   metrics column's `clamp(280px, 100% − 48px − 300px, 360px)` and the 48 px
   gap beside it (#650); and the 968 px body, a 1120 px viewport, where the
   Overview already changes shape (ADR 692). The basal estimate leaves the
   right column below that body, which is the approved 768–1119 px band. Not a
   vote. As ADR 692 notes, a classic, always-on scrollbar (about 15 px) moves
   that switch about 15 px later than a 1120 px viewport; the stories, which
   draw no gutter, pin it at 1120.
4. **Each column stacks on its own.** The left column (the switch and the
   metrics, then the Low events card) and the right (the profile, then the
   basal estimate) share no row: aligning the Low events card's top with the
   basal estimate's would push the basal estimate 45 px down and past 720 at
   1280 × 720. Where the two columns' feet meet is vote 1.
5. **Loading keeps today's skeleton.** The screen's Loading frame, three
   full-width blocks, is drawn unchanged, not reshaped into the two columns:
   a default, not a choice made against an alternative, open to Connor.
6. **Grounding.** Synthetic fixtures only, rendered from the built Storybook.
   No serve, no store under `tconnect-data/`, no real value on a render.

## Where the mock lives

`Screens/Overview Restructure` composes the shipped components as
`OverviewScreen` does, with its own CSS (`OverviewRestructure.css`) beside the
shipped `OverviewScreen.css`, and draws Loading and Unavailable through
`OverviewScreen` itself, whose screen frame does not change. It is a mock, not
the screen: `OverviewScreen` and the app are untouched, and the build piece
moves the composition and its rules onto `OverviewScreen` and deletes the
mock.

The CSS is the structure in one grid: the left column's wrapper, the Low
events card and the right column's wrapper as its items, the right spanning
both rows. Below the 968 px body the right wrapper becomes `display:
contents`, so the profile and the basal estimate are the grid's own items: the
profile beside the metrics, the basal estimate across the body. No card is
drawn twice and nothing is measured in script.

## What was measured

Every figure is from the built Storybook in Chromium with Inter loaded, on the
`wearer` store at 14, 30 and 90 days and the Low events card's own stores
(`wearer-rescue-log`, `wearer-first-days`, `wearer-focus-maturing`,
`wearer-no-lows`), never real data.

**The first screen.** At 1280 × 720 and 1440 × 900 alike (the body is at its
1120 px maximum in both): the window switch 24–84 px, the metrics to 407, the
Low events card 431–668; the profile 24–370, the basal estimate 394–679. Both
end inside 720, 41 px to spare. At 1440 × 900 Meal size starts at 703, its top
197 px in view. At 1120 × 720 the same heights, the right column 560 px. At 90
days the metrics draw no changes and end at 341, so the left column ends at
602, 77 px above the right. A window not yet read ends at 668 and 538.

**Stale.** The header's Unavailable and Retry take 44 px; the right column ends
at 731, 11 px past 720, the basal estimate's legend below the fold. The left
ends at 720. Stale is not only a failed read: the app draws it too while a tab
is drawn from answers older than the last sync, until the catch-up read lands
(#566, `frontend/ui/app/App.tsx`). Recorded as what the structure cannot fit,
and the amended first-screen item names it as its one exception; no play
asserts the fold in Stale.

**Wraps that are today's.** Two parts give way below 864 px exactly as today's
Overview does at the same widths, and the plays allow those and nothing else:
the time-in-ranges bar's band labels from 768 to 784 px (the metrics column
under 285 px), and the glucose profile's legend, two lines from 768 to 863 px
(the profile held at 300 px by the column's clamp for bodies of 628 to 708 px,
under the 304 px its legend needs). From 864 px nothing wraps and the legend
is one line, which the plays assert.

**Slack.** For each part, the narrowest width at which nothing in it wraps,
overlaps or leaves the line (found by narrowing the part alone in place), and
its width at each band less that. A negative figure gives way at that band;
each one marked "as today" gives way on today's Overview at the same width.

| Part | Gives first | Needs | 1440, 1280 | 1120 | 1024 | 768 | Phone |
|---|---|---|---|---|---|---|---|
| Date line | "11 May – 25 May · vs previous 14 d" | 220 | 100 | 100 | 100 | 60 | 138 |
| Metrics | the band labels 54–69, 70–180, 181–250 | 285 | 75 | 75 | 75 | −5, as today | 73 |
| Glucose profile | its legend, to two lines | 304 | 408 | 256 | 160 | −16, as today | 54 |
| Low events | "Pre-empted lows" (279 at the wearer's 90 d, 265 on the card's stores) | 279 | 81 | 81 | 81 left, 593 across | 1 left, 337 across | 79 |
| Basal estimate | its legend (282); at 90 d its ▲ and ▼ marks of neighbouring slots touch below 449 | 449 at 90 d | 263 | 111 | 423 | 167 | −91 at 90 d, as today |
| Meal size | its legend | 315 | 805 | 653 | 557 | 301 | 43 |
| Insulin summary | "Average daily boluses" | 294 | 254 | 178 | 130 | 2, as today | 64 |
| Bolus review | "Bolus review (daily average)" | 265 | 283 | 207 | 159 | 31 | 93 |

The widths behind it: from 1272 px the left column 360 and the right 712, the
halves 548, Meal size 1120; at 1120 the right 560, the halves 472; at 1024 the
profile 464, the basal estimate and Meal size 872, the halves 424; at 768 the
left column 280, the profile 288, the basal estimate and Meal size 616, the
halves 296; the phone 358.

The two parts the structure narrows hold: the Low events card loses nothing it
needs at any band from 1120 (81 px), and the basal estimate at 712 px keeps 263
px over its 90-day marks. The only new tight spot is vote 2's "left" at 768,
1 px, which the locked option avoids. Everything negative is today's, at
today's widths.

## The votes, locked 2026-12-12

Connor locked layout A "as drawn": "go for it" (2026-12-12), answering "Say
'locked' to lock layout A as drawn, or tell me what to change". The drawn
defaults were own height and across, so both are his lock. History: on
2026-12-10 both were drawn both ways as votes pending, the drawn default of
each the coordinating session's call; with the lock, the stories of the
options not chosen were deleted, with the CSS only they used.

1. **The columns' feet: own height** (locked). Ragged by up to 77 px at 90 d.
   Not chosen: even, the shorter column's last card stretched, its surface
   empty under its last row.
2. **Low events from 768 to 1119 px: across** (locked). The body's width under
   the summary, above the basal estimate, as today's 768–1119 px row already
   draws it: 337 px of slack at 768, but at 1024 the Lows value sits about
   760 px from its label, and the card changes width and place at 1120 px.
   Not chosen: left, under the metrics, the right column blank under the
   profile (298 px at 1024, 288 at 768) and 1 px of slack at 768. Considered
   and not drawn: the card in the right column under the profile, 9 px of
   slack at 768 and a change of sides at 1120 px.

## Questions this session did not raise

The structure step's own examples were checked and found settled, so they are
not votes: the basal estimate's chart keeps its height (rule 2); the
breakpoint is the 968 px body (rule 3); from 1120 to 1279 px only the right
column's width changes, 560 to 712 px, and both columns end at 668 and 679 as
at 1280; and the left column has no spare height at 1440 × 900 of its own (its
foot and the right column's are vote 1).
