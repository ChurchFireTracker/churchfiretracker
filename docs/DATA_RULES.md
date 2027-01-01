# Data rules

These rules govern what ChurchFireTracker publishes.

## Public facts only

The site shows published incidents and the sources linked to them. Draft, in-review, and retracted records stay private. Unsourced church history notes are withheld by `public_churches`.

## Inclusion

- Christian place of worship, including former or unused church buildings
- Not church halls or rectories
- Incident on or after 1 January 2000
- Damaged or destroyed by fire from any cause, or physically damaged or destroyed by a deliberate criminal act
- Criminal acts in scope: explosion or explosive device; vandalism, including damage to altars, statues, tabernacles, windows, and graffiti; break-in or theft that damages the building or its fixtures
- Exclude incidents with no physical damage, such as threats or hoaxes
- Sources that support the published fields

## Incident type

`fire`, `explosion`, `vandalism`, or `break_in_theft`.

## Cause

- `confirmed_criminal`: official finding, charge-backed determination, or conviction. Displayed as confirmed arson for fires.
- `suspected_criminal`: police, fire officials, or prosecutors say so. Displayed as suspected arson for fires.
- `accidental`: official determination; allowed only for fire and explosion
- `undetermined`: none of the above

Media speculation is not enough for a suspected criminal classification. Vandalism and break-ins are criminal by nature, but they are still classified by what authorities have stated.

## Severity

- `total_loss`: destroyed or unrestorable without reconstruction, for example a gutted church or a collapsed structure after an explosion
- `major_damage`: substantial damage, building unusable for a period, for example a destroyed roof or a wrecked sanctuary interior
- `minor_damage`: limited damage; main worship space largely intact or quickly reused, for example broken windows or a contained side-room fire

## Outcome

`arrested`, `charged`, `convicted`, `acquitted`, `charges_dropped`, `no_charges`, or `unknown`.

`outcome_as_of` is the date of the latest reviewed source that confirms the outcome. If no source states an outcome, the value is `unknown`.

## Sources

Each published incident lists its sources with publisher, title, date, type, archive link when present, and the fields that source supports.

Publication requires source support for description, cause, and severity.

When sources conflict, use this order: court, investigators, official statement, news. Record remaining uncertainty in `data_notes`.

## Precision

- Date precision `month` is shown as month and year, for example March 2019.
- Location precision `approximate` or `city` is labelled and marked differently from an exact building coordinate.

## Coverage

Minor vandalism is heavily under-reported. The dataset prioritizes verifiable major incidents first.

## Licensing

- Code: MIT
- Open-data snapshot in `data/`: CC BY 4.0
