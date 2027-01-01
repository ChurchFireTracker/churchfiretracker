# ChurchFireTracker

ChurchFireTracker is an open-source, transparent tracker of churches damaged or destroyed since 2000. A source-backed record of churches damaged or destroyed by fire, vandalism, and other criminal attacks since 2000. The public site is an interactive globe: each published incident has a short factual description, classification, investigation outcome, and the sources that support it.

Live site: [churchfiretracker.com](https://churchfiretracker.com)

The dataset is small and incomplete. Absence from the map is not evidence that no incident occurred. See [methodology](src/app/methodology/page.tsx) for inclusion and classification rules.

## Setup

Requirements: Node.js 22 or later.

```bash
git clone https://github.com/ChurchFireTracker/churchfiretracker.git
cd churchfiretracker
cp .env.example .env.local
npm install
npm run dev
```

The globe loads a build-time snapshot from `public/data/incidents.geojson`. If the public Supabase key is present, the browser also tries the live published dataset.

## Environment variables

| Name                                   | Purpose                                                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase project URL. Default in `.env.example`: `https://yyoptxivcpouyjoqcsyg.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public publishable key. Supplied at deploy time. Do not commit it.                          |

If the key is missing, the site still renders from the snapshot.

## Scripts

| Script                      | Purpose                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run dev`               | Copy Cesium assets, generate the snapshot, start the Next.js dev server                                 |
| `npm run build`             | Copy Cesium assets, generate the snapshot, produce a static export in `out/`                            |
| `npm run lint`              | ESLint                                                                                                  |
| `npm run typecheck`         | TypeScript, strict                                                                                      |
| `npm test`                  | Snapshot checks against the seed rows                                                                   |
| `npm run generate-snapshot` | Write `public/data/incidents.geojson` from Supabase when credentials exist, otherwise from `data/seed/` |

## Data model

Applied schema lives in `supabase/migrations/`. Public readers see only published rows.

- `sources`: publisher, title, URL, optional archive URL, type, date
- `churches`: name, location, precision, optional sourced history
- `incidents`: date and precision, incident type, description, cause, severity, outcome, data notes, status
- `incident_sources`: which fields each source supports
- `change_log`: public history of published incident changes

Incident type: `fire`, `explosion`, `vandalism`, `break_in_theft`  
Cause: `confirmed_criminal`, `suspected_criminal`, `accidental`, `undetermined`

Severity: `total_loss`, `major_damage`, `minor_damage`  
Outcome: `arrested`, `charged`, `convicted`, `acquitted`, `charges_dropped`, `no_charges`, `unknown`

The browser reads churches through `public_churches` and incidents through the `public_incidents_geojson` RPC. The seed CSV snapshot is in `data/seed/` and is licensed CC BY 4.0. See `docs/DATA_RULES.md`.

## Cloudflare Pages

Hosting is Cloudflare Pages. After merge, use:

| Setting               | Value                                                              |
| --------------------- | ------------------------------------------------------------------ |
| Build command         | `npm run build`                                                    |
| Output directory      | `out`                                                              |
| Node version          | `22`                                                               |
| Environment variables | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |

The site is a static export. No Pages Functions or server runtime are required.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Data corrections and new incidents need source URLs. Use the GitHub issue templates.

Code is MIT licensed. The open-data snapshot is CC BY 4.0.
