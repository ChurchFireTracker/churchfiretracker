# Data rules

These rules govern what ChurchFireTracker publishes.

## Public facts only

The site shows published incidents and the sources linked to them. Draft, in-review, and retracted records stay private. Unsourced church history notes are withheld by `public_churches`.

## Inclusion

- Christian place of worship, including former or unused church buildings
- Not church halls or rectories
- Fire on or after 1 January 2000
- Sources that support the published fields

## Cause

- `confirmed_arson`: official finding or conviction
- `suspected_arson`: police, fire officials, or prosecutors say the fire was arson
- `accidental`: official determination
- `undetermined`: none of the above

Media speculation is not enough for suspected arson.

## Severity

- `total_loss`: destroyed or unrestorable without reconstruction
- `major_damage`: substantial damage, building unusable for a period
- `minor_damage`: limited damage; main worship space largely intact or quickly reused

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

## Licensing

- Code: MIT
- Open-data snapshot in `data/`: CC BY 4.0
