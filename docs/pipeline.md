# ChurchFireTracker pipeline

The pipeline finds candidate reports, keeps published sources reachable, and exports the published dataset. It does not invent causes or motives. Discovery hits stay in `candidates` until the daily verification run reviews them.

The live database currently holds **28 published incidents**: 15 fire, 4 explosion, 5 vandalism, and 4 break-in/theft.

Write jobs run as Supabase Edge Functions. They use the `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` values that Supabase injects into the function runtime. No GitHub secret and no human hand-off is required for ingest, Wikidata, archive, or link check.

## Architecture

```mermaid
flowchart TD
  cron[pg_cron plus pg_net] -->|x-cron-token from Vault| ingest[Edge Function ingest]
  cron --> wiki[Edge Function wikidata]
  cron --> archive[Edge Function archive]
  cron --> linkcheck[Edge Function linkcheck]
  gdelt[GDELT DOC 2.0] --> ingest
  gnews[Google News RSS] --> ingest
  sparql[Wikidata SPARQL] --> wiki
  ingest --> candidates[(candidates)]
  wiki --> candidates
  candidates --> verify[daily verification run]
  verify -->|accepted after source checks| published[(published incidents)]
  verify -->|rejected or duplicate| candidates
  published --> export[GitHub Actions export]
  sources[(sources)] --> archive
  sources --> linkcheck
  archive --> sources
  linkcheck --> sources
  export --> data[data CSV GeoJSON datapackage]
```

| Job | Where it runs | Schedule | Auth |
| --- | --- | --- | --- |
| `ingest` | Edge Function `ingest` | `17 */4 * * *` | `x-cron-token`, `verify_jwt = false` |
| `wikidata` | Edge Function `wikidata` | `23 6 * * 1` | `x-cron-token`, `verify_jwt = false` |
| `archive` | Edge Function `archive` | `41 4 * * *` | `x-cron-token`, `verify_jwt = false` |
| `linkcheck` | Edge Function `linkcheck` | `17 5 * * 1` | `x-cron-token`, `verify_jwt = false` |
| `images` | Edge Function `images` | `7 * * * *` | `x-cron-token`, `verify_jwt = false` |
| `export` | GitHub Actions | nightly | public publishable key only |

When public church photos or published church details change, statement-level triggers set `pages_deploy_state.deploy_pending` so the static site rebuilds through the existing pages-deploy-hook debounce.

Each Edge Function rejects a request whose `x-cron-token` does not match Vault. The check is `pipeline_cron_token_ok(token)`, a `SECURITY DEFINER` RPC executable only by `service_role`. Work is chunked to stay under the Edge Function time budget. Progress is stored in `pipeline_runs.cursor`, and an unfinished run calls itself again with the same token.

Shared pure logic lives in `supabase/functions/_shared/`. The vitest suite in `pipeline/tests` imports that code.

## Candidate flow and publication

1. Ingest upserts rows with status `new`. Allowed status values are exactly `new`, `reviewing`, `accepted`, `rejected`, and `duplicate`.
2. A daily verification run reads `candidates`. It may set `reviewing`, then `accepted`, `rejected`, or `duplicate`.
3. Publication happens only after that verification run confirms the sourcing rules: published facts, a real church, physical damage, a date on or after 2000, and a citeable non-wiki source.
4. News ingest never writes `incidents` or `sources` for a new event. Wikidata ingest never publishes.

Wikidata and Wikipedia are discovery only. A Wikidata entity URL, a Wikipedia sitelink, or a Wikipedia citation is not a publishable source. The verification run must replace those with a news report, official statement, police or fire record, or court document before an incident can be published.

## Wikidata discovery

The `wikidata` Edge Function queries `https://query.wikidata.org/sparql` with the project User-Agent. Property IDs were checked against Wikidata before use:

- `Q16970` church building and subclasses
- `Q1370598` structure of worship, filtered to Christianity (`P140` / `Q5043`)
- `P793` significant event
- `P770` cause of destruction, alias "destroyed by"
- `P576` dissolved, abolished or demolished date
- `P5816` state of conservation, including demolished or destroyed (`Q56556915`), ruinous (`Q56557159`), and partially destroyed (`Q60539160`)
- `P625` coordinates, `P17` country, `P854` reference URL, `P585` point in time

Only dates on or after 2000-01-01 are kept. Each hit is stored with `feed='wikidata'`, the Wikidata entity URL, coordinates, sitelinks, and reference URLs in `snippet` and `refs`.

## Rate-limit etiquette

- GDELT: at least 8 seconds between requests; back off on 429.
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
```

Export reads published rows through `public_incidents_geojson` and the public views with the publishable key:

```bash
cd pipeline
npm run export
```

Apply migrations in this order, then deploy the four Edge Functions with `verify_jwt = false`:

1. `supabase/migrations/20270101110000_pipeline.sql`
2. `supabase/migrations/20270101110500_seed_batch2.sql` (already live; do not re-run)
3. `supabase/migrations/20270101110510_publish_batch2.sql` (already live; do not re-run)
4. `supabase/migrations/20270101120000_pipeline_cron.sql`
5. `supabase/migrations/20270101130000_pipeline_lease.sql`
6. `supabase/migrations/20270101140000_church_images.sql`
7. `supabase/migrations/20270101150000_prefer_commons_images.sql`
8. `supabase/migrations/20270101160000_deploy_hook_on_photos.sql` (already live; do not re-run)

Apply the lease migration before deploying the Edge Functions that call `claim_pipeline_run`. After the title normalizer change, recompute stored `refs.normalized_title` values with `node supabase/scripts/recompute-normalized-titles.mjs`. That script is not applied automatically.

Do not apply these from CI. The lead applies them with the Supabase tooling.
