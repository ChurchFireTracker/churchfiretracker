export const USER_AGENT =
  "ChurchFireTracker/1.0 (+https://churchfiretracker.com)";

export const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
export const GDELT_URL = "https://api.gdeltproject.org/api/v2/doc/doc";
export const WIKIDATA_SPARQL_URL = "https://query.wikidata.org/sparql";
export const WIKIDATA_SPARQL_FALLBACK_URL = "https://query-next.wikidata.org/sparql";

export const MATCH_RADIUS_METERS = 2000;
export const INCIDENT_DAY_WINDOW = 10;
export const NAME_SIMILARITY_MIN = 0.34;
export const TITLE_CLUSTER_MIN = 0.55;
export const TITLE_DUPLICATE_MIN = 0.85;
export const RELEVANCE_KEEP_MIN = 0.42;

export const EDGE_TIME_BUDGET_MS = 45_000;
export const PIPELINE_LEASE_TTL_SECONDS = 90;
export const RESOLVE_TIMEOUT_MS = 6_000;
export const GEOCODE_TIMEOUT_MS = 6_000;
