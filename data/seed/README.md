# ChurchFireTracker seed dataset

Draft seed data: 15 church fire incidents from 2015 to 2026 in 11 countries (France, United States, Egypt, Chile, Brazil, Germany, United Kingdom, New Zealand, Canada, Israel, Australia). It is meant for review before import, not for publication as-is.

## Files

- `churches.csv`: one row per church.
- `incidents.csv`: one row per fire incident.
- `sources.csv`: one row per source, with a Wayback Machine snapshot where one exists.
- `incident_sources.csv`: which source supports which fields of which incident.

## How the data was verified

1. Candidate incidents were chosen to cover several continents and a mix of causes (confirmed arson, suspected arson, accidental, undetermined) and severities.
2. Each incident was checked against at least one strong source: an official or court statement where available (U.S. Department of Justice, German Federal Court of Justice, New Zealand Police), otherwise major or established news outlets reporting official findings.
3. Cause, severity and outcome follow the project rules:
   - `confirmed_criminal` only with a conviction, guilty plea or court finding.
   - `suspected_criminal` only where police or prosecutors allege arson (here, an arson charge).
   - `accidental` only where fire officials or prosecutors made that determination.
   - `undetermined` otherwise.
4. `outcome_as_of` is the publication date of the latest source reviewed that confirms the outcome. Where no source states an investigative outcome, the outcome is `unknown`, even for accidental fires.
5. Before finishing, every source URL was loaded and read (directly or through a reader that renders the page). Sources that returned 403 to curl but loaded through the reader were kept. Each source was checked against the fields it is linked to in `incident_sources.csv`.
6. `archive_url` comes from the Wayback availability API (`https://archive.org/wayback/available?url=...`) or the Wayback CDX index. It is blank where no snapshot was found.
7. Coordinates come from Wikipedia/Wikidata for the church, or from the OpenStreetMap object named for the church (Napier, Surrey). Where no building coordinates could be confirmed, the town or city coordinates are used and `location_precision` is `city` (Port Barre, Treze de Maio, Bendigo). The Abu Sefein coordinates come from the Wikipedia article on the fire and are marked `approximate`.
8. Descriptions and history notes are written in our own words. History notes are included only where a linked or cited source states the fact. Wikipedia was used for coordinates and some building history (for example construction dates); those history facts are widely documented but the Wikipedia pages are not listed as sources in `sources.csv`.

## Per-incident uncertainties

- **inc_001 Notre-Dame de Paris (FR, 2019-04-15):** The cause was still not established as of November 2024. Prosecutors said evidence leaned toward an accident, but there was no official accidental determination, so it is `undetermined`. No charges had been filed, but no formal closure was found, so the outcome is `unknown`. Later developments after November 2024 were not checked.
- **inc_002 Nantes Cathedral (FR, 2020-07-18):** The conviction was for "destruction and damage to the property of others" by fire, after the defendant admitted setting three fires. Treated as `confirmed_criminal` because a court convicted him of deliberately setting the fire.
- **inc_003 St. Mary Baptist Church, Port Barre (US, 2019-03-26):** Location is city-level only. The two other churches burned by the same person are not included.
- **inc_004 Middle Collegiate Church (US, 2020-12-05):** FDNY called the cause accidental but said its investigation was ongoing. A later report gives the date as December 7; December 5 is used. Severity is `total_loss` although the facade initially survived; it was later demolished. The street address differs between the church website (50 East 7th Street) and Wikipedia (112 Second Avenue).
- **inc_005 Mission San Gabriel (US, 2020-07-11):** The case was dismissed by a judge in 2021 and later pursued again. The defendant pleaded no contest in August 2025 and was sentenced in February 2026.
- **inc_006 First Baptist Dallas (US, 2024-07-19):** Dallas Fire-Rescue said the cause would remain undetermined; the church later said arson was ruled out but no specific cause was found. One report gives the date as July 20; contemporaneous reports say Friday, July 19. Severity is borderline between major damage and total loss: the interior was gutted but the exterior walls were kept.
- **inc_007 Abu Sefein Church (EG, 2022-08-14):** Accounts differ on whether the electrical fault was in the generator or an air-conditioning unit; all official accounts say it was electrical and not deliberate. Severity is the weakest call in the set: sources describe a charred chapel and later restoration but do not clearly state the structural loss, so `major_damage` is a judgment. Coordinates are approximate.
- **inc_008 Iglesia San Antonio de Padua, Iquique (CL, 2024-10-11):** A police (PDI) report was still pending when the fire brigade report was released. Only one source is linked, but it reports the fire brigade and prosecutor findings directly.
- **inc_009 Igreja Matriz São José, Treze de Maio (BR, 2026-10-11):** The fire brigade report found a short circuit, but the parish priest said the police investigation was not finished. Location is city-level. No sourced history was found.
- **inc_010 Stadtkirche Großröhrsdorf (DE, 2023-08-04):** Supported by the Federal Court of Justice press release on the final conviction. No archive snapshot was found.
- **inc_011 St John the Baptist, Harleston (GB, 2025-10-01):** Denomination is recorded as Church of England because the church belongs to the Diocese of Norwich; the sources do not state it explicitly.
- **inc_012 St Paul's Presbyterian, Napier (NZ, 2026-10-26):** Police said the fire was on "last Sunday, 25 October", but 25 October 2026 was a Sunday and the fire started about 1 a.m. on Monday 26 October (Labour Day). 26 October is used. Severity is `total_loss` as a judgment: the church was described as destroyed or gutted and the sanctuary was to be demolished, but the offices were untouched and part of the 1931 rebuild may be salvageable. No court outcome after the charge was found.
- **inc_013 St. George Coptic Orthodox Church, Surrey (CA, 2021-07-19):** Sentence reported as four years in 2022 and "nearly five years" in 2024; four years is used. One CBC article says "October 2021" in its text, but the same article's caption and other reports say July 19, 2021.
- **inc_014 Church of the Multiplication, Tabgha (IL, 2015-06-18):** A search result suggested another defendant was acquitted, but that article could not be loaded, so it is not recorded as fact. A report on an appeal that may have extended the sentence could not be loaded either; the conviction itself is confirmed.
- **inc_015 St Kilian's Church, Bendigo (AU, 2026-07-31):** Fire Rescue Victoria initially said there was no evidence the fire was suspicious; police later charged a man with arson, so it is `suspected_criminal`. Severity `minor_damage` is a judgment: the sacristy was destroyed, but the main church was undamaged and reopened within about three months. One sentence in the charging report misstates the fire date as August 19, the court date. The accused was due back in court on November 2, 2026; no later outcome was found. Location is city-level.

## Candidates considered but not included

- **Greater Union Baptist Church and Mount Pleasant Baptist Church (Louisiana, 2019):** verified through the same Department of Justice release, but left out to avoid weighting the seed toward one case.
- **Vondelkerk, Amsterdam (2026):** the newspaper pages reporting the police conclusion would not load.
- **Kigungu Mapeera church, Uganda (2024):** police described an attempted-arson investigation, but no later outcome or confirmed coordinates were found.
- **St Paul's Anglican Church, Gitwangak (Canada, 2021):** police called the fire "suspicious" but no explicit arson finding or outcome was found.
- **Áng Sơn church, Vietnam (2026) and GPdI church, Kudus (Indonesia, 2026):** only preliminary or suspected causes were reported.
- **New Apostolic Church, Towerby (South Africa, 2026):** the cause was still under investigation and no confirmed coordinates were found.
