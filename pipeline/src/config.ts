export const USER_AGENT =
  "ChurchFireTracker/1.0 (+https://churchfiretracker.com)";

export const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const DEFAULT_SUPABASE_URL = "https://yyoptxivcpouyjoqcsyg.supabase.co";

export const DEFAULT_PUBLISHABLE_KEY =
  "sb_publishable_OD2SgsxUa8BuBvCAcKyLXw_OzVCQhmX";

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

export function env(name: string): string | undefined {
  const value = process.env[name];
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

export function requireWriteSecrets():
  | { supabaseUrl: string; serviceRoleKey: string }
  | { missing: string[] } {
  const supabaseUrl = env("SUPABASE_URL");
  const serviceRoleKey = env("SUPABASE_SERVICE_ROLE_KEY");
  const missing: string[] = [];
  if (!supabaseUrl) missing.push("SUPABASE_URL");
  if (!serviceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (missing.length > 0) return { missing };
  return { supabaseUrl: supabaseUrl!, serviceRoleKey: serviceRoleKey! };
}

export function publicSupabaseConfig(): { supabaseUrl: string; publishableKey: string } {
  return {
    supabaseUrl: env("SUPABASE_URL") ?? DEFAULT_SUPABASE_URL,
    publishableKey: env("SUPABASE_PUBLISHABLE_KEY") ?? DEFAULT_PUBLISHABLE_KEY,
  };
}

export function isDryRun(argv = process.argv.slice(2)): boolean {
  return argv.includes("--dry-run");
}
