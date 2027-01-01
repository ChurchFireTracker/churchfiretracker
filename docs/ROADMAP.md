# Roadmap

These items were considered for the design pass and deferred so the foundation can stay correct and polished.

## Later

- Timeline scrubber with an inline histogram of incidents per year, filtering as the control moves.
- Optional play control that steps through years, disabled when reduced motion is requested.
- Command palette on Cmd/Ctrl-K for jumping to churches, places, and countries.
- Cluster markers drawn as donut rings that show the cause mix inside each cluster.

## Shipped

- Field-level source markers on the detail panel and incident pages.
- Evidence tier badge with source count and outcome-as-of date.
- Cite-this-record formats and permalink on incident pages.
- Static open data API under `/api/v1/`.
- Atom feeds for all incidents and for each country in the dataset.
- Prefilled correction and data-report issue forms.
- Coverage table by country and source tier on the stats page.

## Current foundation

- Design tokens, Newsreader and Source Sans 3, and light and dark themes.
- Globe with numbered clusters, search, collapsible filters, and filter chips.
- Detail panel with sources and source strength derived from linked `supports` data.
- Accessible list view.
- Static incident pages with structured data and build-time Open Graph images.
- Stats with headline counts, charts, table toggles, and CSV download.
