# ChurchFireTracker seed dataset, batch 2 (non-fire criminal damage)

Draft seed data: 13 incidents from 2016 to 2026 in which churches were damaged by deliberate criminal acts other than fire: 4 explosions, 5 vandalism cases and 4 break-in/theft cases. They are in 12 countries (Sri Lanka, Philippines, Egypt, Syria, United States, Canada, India, Tanzania, United Kingdom, Ireland) across Asia, Africa, North America and Europe. This batch is for review before import, not for publication as-is.

## Files

- `churches.csv`: one row per church. Same columns as batch 1.
- `incidents.csv`: one row per incident. Same columns as batch 1, with `incident_type` added after `church_id`.
- `sources.csv`: one row per source, with a Wayback Machine snapshot where one was found.
- `incident_sources.csv`: which source supports which fields of which incident.

IDs continue batch 1: churches `ch_016` to `ch_028`, incidents `inc_016` to `inc_028`, sources `src_034` to `src_056`. No church or incident from batch 1 is repeated.

## How the data was verified

1. Candidates were gathered from official statements (U.S. Department of Justice, a county district attorney, a government situation report, a state news agency reporting the interior ministry) and from established news outlets, then screened against the inclusion rules: a Christian place of worship, physical damage, a deliberate criminal act, 2000 or later, and no fire.
2. Every source URL in `sources.csv` was loaded and read. Justice Department pages block direct downloads, so the Hopkinsville release was read from its Wayback snapshot; the live URL is still the one recorded. Each source was checked against the fields it is linked to in `incident_sources.csv`.
3. Cause, severity and outcome follow the batch rules:
   - `confirmed_criminal` only with a conviction or guilty plea.
   - `suspected_criminal` where police, prosecutors or officials attribute the damage to a deliberate attack but no conviction was found.
   - `undetermined` was not needed.
   - `accidental` is not used.
4. `outcome_as_of` is the publication date of the latest source reviewed that confirms the outcome. Guilty pleas are recorded as `convicted`. Where no source ties an arrest or charge to the incident, the outcome is `unknown`.
5. `archive_url` comes from the Wayback availability API. It is blank where the API returned no snapshot (src_039, src_045, src_047, src_056).
6. Coordinates come from Wikipedia or Wikidata for the church, or from the OpenStreetMap object named for the church. Holy Redeemer Church in Ambala had no confirmed building coordinates, so the town coordinates are used with `city` precision. The Geita cathedral and St. Robert's in El Campo are marked `approximate` (see notes).
7. Descriptions are written in our own words and cover property damage only. No casualty counts or motives are recorded. `history_note` is blank for every church. Two `year_built` values are filled from linked sources (Ambala, Kew) and those links carry `history` in `supports`.
8. Denomination is filled only where a source states it. It is blank for Langtoft, Cabra and Kew.

## Per-incident uncertainties

- **inc_016 St. Sebastian's Church, Katuwapitiya (LK, 2019-04-21, explosion):** Convictions are of planners and supporters; the bombers died. Severity is `major_damage` because the roof and altar were destroyed but the church was rebuilt and re-consecrated in July 2019.
- **inc_017 Jolo Cathedral (PH, 2019-01-27, explosion):** Outcome is `charged` as of February 2019. No later verdict was found in sources that could be loaded, so a later outcome may exist. Severity `minor_damage` is a judgment call: pews were scattered and windows blown out, but no structural damage is described.
- **inc_018 St. Peter and St. Paul Church, Cairo (EG, 2016-12-11, explosion):** The convictions came from a military court that Amnesty International criticized as unfair. No appeal outcome was checked.
- **inc_019 Mar Elias Church, Damascus (SY, 2025-06-22, explosion):** The Interior Ministry attributes the attack to Islamic State; another group also claimed it according to secondary reporting. Outcome is `unknown` because reported arrests of suspected ISIS members are not tied specifically to this attack.
- **inc_020 Saints Peter and Paul Catholic Church, Hopkinsville (US, 2025-01-28, vandalism):** Guilty plea, sentencing scheduled for March 10, 2026; no sentencing report found. The Justice Department gives January 28 and 29, 2025; January 28 is used. The damaged statue stood outside the church on church grounds.
- **inc_021 St. Jude's Parish, Vancouver (CA, 2021-07-01, vandalism):** Guilty plea, but the sentence was a conditional discharge, which leaves no criminal record. Recorded as `convicted` because of the plea.
- **inc_022 St. Patrick's Catholic Church, Wichita (US, 2025-03-15, vandalism):** Also involved burglary and theft. Classified as vandalism because the reported harm is destroyed statues and artifacts. Severity `minor_damage` is a judgment call because the damage was described as substantial but not structural.
- **inc_023 Holy Redeemer Catholic Church, Ambala (IN, 2021-12-26, vandalism):** Location is city-level only.
- **inc_024 Mary Queen of Peace Cathedral, Geita (TZ, 2023-02-26, vandalism):** The breaking-and-entering charge failed on a technicality, but the defendant was convicted of damaging property. The sources give the value of destroyed property but not which items, so severity `minor_damage` is a judgment call. Coordinates are approximate.
- **inc_025 St Peter's Church, Langtoft (GB, 2019-09, break_in_theft):** Only the month is known. More than 20 churches were targeted by the same gang; only this one is included.
- **inc_026 Our Lady Help of Christians, Cabra (IE, 2025-07-14, break_in_theft):** Damage was cigarette burns to a pew and cushion plus forced entry to the sacristy. A female accomplice was not identified.
- **inc_027 St Anne's Church, Kew (GB, 2026-01-10, break_in_theft):** The defendant broke in, smashed a stained glass window and took candlesticks, but was convicted of criminal damage rather than burglary.
- **inc_028 St. Robert's Catholic Church, El Campo (US, 2023-09-04, break_in_theft):** The tabernacle was unbolted and removed; other damage is not described. Reports differ on the first name of one defendant (Jose vs Jesus Manuel Jaramillo). Coordinates are approximate.

## Candidates dropped

- **Wallsend Baptist Church, Australia (break-in, April 17):** The only accessible report does not state the year of the incident.
- **Maple Grove Baptist Church, Plainfield, Indiana (US):** The vandalism was spray paint on the church sign, not the building or its fixtures.
- **Virgin Mary statue, Porto-Vecchio, Corsica (France):** The statue stands on a roundabout, not at a church.
- **Church of the Immaculate Heart of Mary, Shanbally, Cork (Ireland):** Fires were set inside the church, so it belongs with fire incidents.
- **All Saints' Church, Borella (Sri Lanka):** A grenade was planted but recovered; no damage is reported.
- **St. Bartholomew Catholic Church, Katy (US):** A tabernacle was stolen, but no damage to the building or fixtures is reported.
- **Makassar Cathedral (Indonesia, 2021):** Police said the damage was to the entrance gate and vehicles, not clearly to the church building.
- **Guapi, Colombia (2024):** The explosion mainly destroyed the curia and episcopal house, not clearly a church building.
- **Dagua, Colombia (2026):** A drone explosive made a hole in a church roof, but the church is not named.
- **Methodist church, Los Ángeles (Chile, 2026):** Doors and windows were broken, but the church is not named and no suspect outcome is reported.
- **Owo, Nigeria (2022):** Mainly a shooting; building damage from the dynamite is not clearly described.
- **Harrisburg, Pennsylvania church copper theft (US):** The reports could not be loaded (403).
