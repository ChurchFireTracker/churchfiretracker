# ChurchFireTracker pipeline

The pipeline finds candidate reports, keeps published sources reachable, and exports the published dataset. It does not invent causes or motives. Discovery hits stay in `candidates` until the daily verification run reviews them.

The live database currently holds **28 published incidents**: 15 fire, 4 explosion, 5 vandalism, and 4 break-in/theft.

## Architecture

```mermaid
flowchart TD
  gdelt[GDELT DOC 2.0] --> ingest[ingest every 4 hours]
  gnews[Google News RSS] --> ingest
  wikidata[Wikidata SPARQL weekly] --> wiki[wikidata ingest]
  ingest --> candidates[(candidates)]
  wiki --> candidates
  candidates --> verify[daily verification run]
  verify -->|accepted after source checks| published[(published incidents)]
  verify -->|rejected or duplicate| candidates
  published --> export[nightly export to data/]
  sources[(sources)] --> archive[daily Wayback archive]
  sources --> linkcheck[weekly link check]
  archive --> sources
  linkcheck --> sources
```

Jobs live under `pipeline/` and run from `.github/workflows/pipeline-*.yml`.

| Job | Schedule | Writes |
| --- | --- | --- |
| `ingest` | `17 */4 * * *` | `candidates`, `geocode_cache`, `pipeline_runs` |
| `wikidata` | `23 6 * * 1` | `candidates`, `pipeline_runs` |
| `archive` | daily | `sources.archive_url`, `pipeline_runs` |
| `linkcheck` | weekly | `sources.last_*`, `pipeline_runs` |
| `export` | nightly | `data/` via the public publishable key |

## Candidate flow and publication

1. Ingest upserts rows with status `new`. Allowed status values are exactly `new`, `reviewing`, `accepted`, `rejected`, and `duplicate`.
2. A daily verification run reads `candidates`. It may set `reviewing`, then `accepted`, `rejected`, or `duplicate`.
3. Publication happens only after that verification run confirms the sourcing rules: published facts, a real church, physical damage, a date on or after 2000, and a citeable non-wiki source.
4. News ingest never writes `incidents` or `sources` for a new event. Wikidata ingest never publishes.

Wikidata and Wikipedia are discovery only. A Wikidata entity URL, a Wikipedia sitelink, or a Wikipedia citation is not a publishable source. The verification run must replace those with a news report, official statement, police or fire record, or court document before an incident can be published.

## Wikidata discovery

`pipeline/ingest/wikidata.ts` queries `https://query.wikidata.org/sparql` with the project User-Agent. Property IDs were checked against Wikidata before use:

- `Q16970` church building and subclasses
- `Q1370598` structure of worship, filtered to Christianity (`P140` / `Q5043`)
- `P793` significant event
- `P770` cause of destruction, alias "destroyed by"
- `P576` dissolved, abolished or demolished date
- `P5816` state of conservation, including demolished or destroyed (`Q56556915`), ruinous (`Q56557159`), and partially destroyed (`Q60539160`)
- `P625` coordinates, `P17` country, `P854` reference URL, `P585` point in time

Only dates on or after 2000-01-01 are kept. Each hit is stored with `feed='wikidata'`, the Wikidata entity URL, coordinates, sitelinks, and reference URLs in `snippet` and `refs`.

## Rate-limit etiquette

- GDELT: at least 6 seconds between requests; back off on 429.
- Google News RSS: about 1 request per second; resolve publisher URLs only after scoring.
- Nominatim: 1 request per second; User-Agent `ChurchFireTracker/1.0 (+https://churchfiretracker.com)`; results cached in `geocode_cache`.
- Wikidata SPARQL: 2 seconds between queries; retry 429/503; fall back to `query-next.wikidata.org` if the primary endpoint fails.
- Wayback Save Page Now: availability API first, then at most one save every 15 seconds; back off on 429.
- Link check: HEAD, then GET with a browser User-Agent. Rows are never deleted.

## Local run

```bash
cd pipeline
npm ci
npm test
npm run ingest -- --dry-run
npm run wikidata -- --dry-run
```

Write jobs need `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. If either secret is missing in CI, the workflow logs a skip line and exits 0. Export reads published rows through `public_incidents_geojson` and the public views with the publishable key.

The pipeline migration is `supabase/migrations/20270101110000_pipeline.sql`. The already-applied batch 2 files are `20270101110500_seed_batch2.sql`, `20270101110510_publish_batch2.sql`, and `seed/batch2/`. Do not re-run those seed migrations.
