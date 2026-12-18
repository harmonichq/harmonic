## 1. Tests first

- [x] 1.1 A test that fails first, through `build_outcome_patterns` on a store of over-treated lows only: the roster carries no Lows after correcting highs. A second, through `outcome_window_population` on a window of lows none of which belong to a cause: the roster is empty
- [x] 1.2 A set-aside Pattern the roster does not carry is served absent with its roster title; one it carries stays present

## 2. The rule

- [x] 2.1 `build_outcome_patterns` skips a Pattern whose count is zero
- [x] 2.2 `subject_title` names a Pattern subject by its roster title
- [x] 2.3 A test that fails first: a Snooze, and a Focus, on a Pattern the roster does not carry are refused as `superseded_suggestion` and record nothing (they answered 404 and 400). Both endpoints then refuse it through the superseded refusal

## 3. Readers and literals

- [x] 3.1 The QA catalog's literal `outcome_patterns` and `finding_titles` drop every zero-hit Pattern and its title, re-dumped from `execute_case`; an empty literal roster is a legal expectation
- [x] 3.2 Every test that looked a zero-hit Pattern up by key asserts its absence, or moves to a case or window where the Pattern carries an outcome
- [x] 3.3 Regenerate the findings-projection and component-library fixtures
- [x] 3.4 The app contract test: `basal-and-carb-ratio-lower`'s Queue draws the carb ratio as its own card, and the showcase's Day write leaves Highs after treating lows uncarried, its drawn card's Snooze refused as superseded
