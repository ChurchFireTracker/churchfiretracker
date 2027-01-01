export {
  WIKIDATA_IDS,
  buildCauseOfDestructionQuery,
  buildConservationQuery,
  buildSignificantEventQuery,
  hitsToCandidates,
  parsePoint,
  parseSparqlResults,
  wikidataQueries,
} from "../../supabase/functions/_shared/wikidata.ts";
export type {
  SparqlResponse,
  WikidataHit,
} from "../../supabase/functions/_shared/wikidata.ts";
