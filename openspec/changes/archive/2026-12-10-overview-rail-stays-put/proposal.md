# On a laptop the Overview's rail stays put

## Why

On the Overview at laptop size the rail scrolled away with the page, and the
strip of screen below the app was left undrawn (#696). A wheel over the rail,
or past the end of the Overview's pane, scrolled the whole document: by 50 px
at 1440 × 900, 230 px at 1280 × 720 and 250 px at 1440 × 700, measured on the
synthetic showcase in Chromium. The other four tabs never did.

The document was 950 px tall at every one of those heights. What made it so
was Meal size's hidden header row (Climb, At 3 h), which a screen reader reads
and nobody sees. It is a 1 px box placed against the nearest positioned box,
and nothing between it and the page was positioned, so it was placed against
the page, 949 px down, outside the pane that scrolls Meal size and so outside
anything that clips it. The row came with the Meal size chart (#602).

## What changes

- Meal size's grid is a positioned box, so its hidden header row sits inside
  the card, inside the pane that scrolls it. Nothing visible moves; the screen
  reader reads the same table.
- On a laptop screen no tab's document scrolls: the rail stays in place and
  only a pane scrolls, as the lock's §2.2 Scrolling already says.
- The rail layout on a screen shorter than the rail (a phone on its side) is
  unchanged: the document still scrolls the rail's last item and a pane's end
  into reach (ADR 682).
- The browser smoke opens each of the five tabs at 1280 × 720 and fails if
  the document is taller or wider than the screen.
- No locked design changes.

## Risk contract

- **Must prevent:**
  - the rail scrolling off a laptop screen, or any part of the screen below
    the app left undrawn, on any of the five tabs;
  - a control in the rail layout on a screen shorter than the rail that can no
    longer be brought on screen (ADR 682).
- **Must recover:** nothing automatic; a recurrence is a bug fix, caught by the
  browser smoke on the showcase.
- **Accepted failure:** the smoke reads the showcase store at one laptop size;
  a box escaping its pane only on another store's content, or only on a screen
  taller than 720 px and shorter than the box, is caught when it lands in the
  showcase or reported.
- **Unsupported:** none.
- **Evidence owed:**
  - the smoke's new test failing on the base (the Overview's document 230 px
    taller than a 1280 × 720 screen) and passing with the change;
  - before and after renders of the Overview at 1440 × 900, 1280 × 720 and
    1440 × 700, scrolled over the rail and past the pane's end;
  - the short-screen test (844 × 340) still passing.

## Impact

- Meal size's style, the browser smoke, and the `surfaces` capability, which
  gains the requirement. No analyzer, cap, floor or staging predicate changes.
