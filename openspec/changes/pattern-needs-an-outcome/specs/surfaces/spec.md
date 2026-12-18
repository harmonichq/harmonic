## MODIFIED Requirements

### Requirement: Every set-aside subject guidance lists carries its served name

The guidance read SHALL serve a `title` on every set-aside subject it lists.
For a set-aside subject the read no longer carries, the name SHALL come from the
backend's own name source for that subject, looked up by the whole subject and
never parsed from it:

| Subject | Name source |
|---|---|
| setting | the setting-label table |
| habit | its Lever's title |
| the uncaused-highs investigation | its title |
| Pattern | its roster title |

A set-aside Pattern the roster carries is served present with its roster title;
one the roster does not carry, because no outcome belongs to it, is served as an
absent row named by that title.

A subject outside the closed subject set SHALL be served with no title. No name
SHALL enter the set-aside comparison state.

#### Scenario: Set-aside subjects the read no longer carries are named

- **GIVEN** set-aside preferences for a setting, a habit, a Pattern and the uncaused-highs investigation that the read serves no candidate for
- **WHEN** the guidance read serves them as absent rows
- **THEN** the setting row is titled by its setting label, the habit row by its Lever's title, the Pattern row by its roster title and the investigation row by its title
- **AND** each row remains set aside

#### Scenario: A set-aside Pattern is served present with its roster title

- **GIVEN** a set-aside Pattern preference for a Pattern the roster carries
- **WHEN** the guidance read serves it
- **THEN** the Pattern is served present, not absent, with its roster title and remains set aside
