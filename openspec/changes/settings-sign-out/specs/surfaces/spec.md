## ADDED Requirements

### Requirement: Settings offers Sign out to a signed-in browser in the Token field's place

When the status read says a sign-in session admitted this browser, the Settings
root SHALL show, in the place under its root list that holds the Token field and
its Save, one secondary button labelled "Sign out", and SHALL show no Token
field and no primary control. Pressing it, by pointer, Enter or Space, SHALL send
the whole page to `/auth/sign-out`. The screen SHALL decide "signed in" only from
the served `signed_in` being true; absent or false, Settings SHALL show the Token
field and its Save as before. In Loading, Unavailable and Stale the screen SHALL
decide from the status the app already holds, showing the Token field when none
is held. When the status read is refused, the status the app holds SHALL say not
signed in from then on, remembered across visits until a status read says signed
in again, while any other failure SHALL leave what is held as it is.

#### Scenario: A signed-in browser sees Sign out and no Token field

- **GIVEN** a status answer serving `signed_in` true
- **WHEN** the Settings root renders, on phone or desktop
- **THEN** Sign out shows under the root list as a secondary button
- **AND** no Token field, no Save and no primary control shows

#### Scenario: Sign out sends the page to the sign-out route

- **GIVEN** the signed-in Settings root
- **WHEN** the person Tabs to Sign out and presses Enter, or Space
- **THEN** the page is sent to exactly `/auth/sign-out`

#### Scenario: A browser that is not signed in keeps the Token field

- **GIVEN** a status answer with no `signed_in`, or `signed_in` false
- **WHEN** the Settings root renders, in its populated, Loading or Unavailable state
- **THEN** the Token field and its Save show as locked, and no Sign out shows

#### Scenario: A held signed-in status draws Sign out before the engine answers

- **GIVEN** the app holds a status answer serving `signed_in` true
- **WHEN** Settings renders in Loading, Unavailable or Stale
- **THEN** Sign out shows and the Token field does not

#### Scenario: A refused status read drops a held signed-in answer

- **GIVEN** a browser whose held status says signed in
- **WHEN** its status read is refused
- **THEN** Settings shows the Token field and not Sign out
- **AND** it still does on the next visit before any read lands
