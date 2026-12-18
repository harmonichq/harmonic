## ADDED Requirements

### Requirement: A setting's range is compared with its programmed value at the pump's step

Each setting kind's range SHALL be taken to the step the pump programs that setting
in before it is compared with the programmed value: basal at 0.001 U/h, carb ratio
at 0.1 g below 1:10 and whole grams from 1:10 up. A range whose bound the pump
cannot tell from the programmed value SHALL hold the setting.

#### Scenario: A basal range starts under a step above the set rate

- **GIVEN** a basal slot whose nights all ran above its set 0.60 U/h, half of them by 0.0004 U/h
- **WHEN** the basal analysis runs
- **THEN** the slot's range starts at 0.6004 U/h and the slot holds

#### Scenario: A carb ratio band starts under a step above the programmed ratio

- **GIVEN** a carb ratio block programmed at 5.0 g/U whose band starts at 5.0139 g/U
- **WHEN** the blocks are analyzed
- **THEN** the band does not exclude the programmed ratio and the block holds
