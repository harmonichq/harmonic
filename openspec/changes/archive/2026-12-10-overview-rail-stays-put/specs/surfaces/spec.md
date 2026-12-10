## ADDED Requirements

### Requirement: On a screen that holds the rail the document never scrolls

In the rail layout, on a screen at least as tall as the rail, the app's
document SHALL never be scrollable: the rail SHALL stay in place and only a
screen's pane SHALL scroll. Nothing a screen draws inside a pane, a box read
only by a screen reader among them, SHALL make the document taller or wider
than the screen. On a screen shorter than the rail the document SHALL still
scroll every control into reach.

#### Scenario: The Overview on a laptop screen

- **GIVEN** the Overview on a 1280 × 720 screen
- **WHEN** the person scrolls over the rail, or past the end of the pane
- **THEN** the document does not scroll, the rail stays at the top of the
  screen, and nothing below the app is left undrawn

#### Scenario: Every tab on a laptop screen

- **GIVEN** each of the five tabs on a 1280 × 720 screen
- **WHEN** its screen has drawn
- **THEN** the document is no taller and no wider than the screen
