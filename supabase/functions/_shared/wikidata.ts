import { matchChurchAndIncident, type ChurchRecord, type IncidentRecord } from "./match.ts";
import { ewktPoint, type CandidateDraft } from "./candidates.ts";
import { urlHash } from "./url.ts";

export const WIKIDATA_IDS = {
  churchBuilding: "Q16970",
  placeOfWorship: "Q1370598",
  christianity: "Q5043",
  significantEvent: "P793",
  causeOfDestruction: "P770",
  dissolved: "P576",
  conservation: "P5816",
  coordinates: "P625",
  country: "P17",
  referenceUrl: "P854",
  pointInTime: "P585",
  fire: "Q3196",
  arson: "Q327541",
  conflagration: "Q168983",
  destruction: "Q17781833",
  explosion: "Q179057",
  demolishedOrDestroyed: "Q56556915",
  ruinous: "Q56557159",
  partiallyDestroyed: "Q60539160",
} as const;

const EVENT_VALUES = [
  WIKIDATA_IDS.fire,
  WIKIDATA_IDS.arson,
  WIKIDATA_IDS.conflagration,
  WIKIDATA_IDS.destruction,
  WIKIDATA_IDS.explosion,
].map((id) => `wd:${id}`).join(" ");

const CONSERVATION_VALUES = [
  WIKIDATA_IDS.demolishedOrDestroyed,
  WIKIDATA_IDS.ruinous,
  WIKIDATA_IDS.partiallyDestroyed,
].map((id) => `wd:${id}`).join(" ");

export interface SparqlBinding {
  [key: string]: { type: string; value: string; datatype?: string; "xml:lang"?: string } | undefined;
}

export interface SparqlResponse {
  head: { vars: string[] };
  results: { bindings: SparqlBinding[] };
}

export interface WikidataHit {
  entityUrl: string;
  qid: string;
  label: string;
  lat: number | null;
  lon: number | null;
  country: string | null;
  date: string | null;
  eventType: string | null;
  eventLabel: string | null;
  enwiki: string | null;
  localwiki: string | null;
  refs: string[];
}

function churchOrChristianWorship(): string {
  return `
    {
      ?item wdt:P31/wdt:P279* wd:${WIKIDATA_IDS.churchBuilding} .
    } UNION {
      ?item wdt:P31/wdt:P279* wd:${WIKIDATA_IDS.placeOfWorship} .
      ?item wdt:P140/wdt:P279* wd:${WIKIDATA_IDS.christianity} .
    }
  `;
}

function sharedOptionals(): string {
  return `
    OPTIONAL { ?item wdt:P625 ?coord }
    OPTIONAL { ?item wdt:P17 ?country . ?country rdfs:label ?countryLabel . FILTER(LANG(?countryLabel) = "en") }
    OPTIONAL { ?item rdfs:label ?itemLabelEn . FILTER(LANG(?itemLabelEn) = "en") }
    OPTIONAL {
      ?stmt prov:wasDerivedFrom ?refNode .
      ?refNode pr:P854 ?ref .
    }
    OPTIONAL {
      ?enwiki schema:about ?item ;
              schema:isPartOf <https://en.wikipedia.org/> .
    }
    OPTIONAL {
      ?localwiki schema:about ?item ;
                 schema:isPartOf ?wiki .
      FILTER(?wiki != <https://en.wikipedia.org/>)
      FILTER(CONTAINS(STR(?wiki), "wikipedia.org"))
    }
  `;
}

function queryShell(body: string): string {
  return `
PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX pq: <http://www.wikidata.org/prop/qualifier/>
PREFIX pr: <http://www.wikidata.org/prop/reference/>
PREFIX prov: <http://www.w3.org/ns/prov#>
PREFIX schema: <http://schema.org/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
SELECT ?item ?itemLabelEn ?event ?eventLabel ?date ?coord ?countryLabel ?ref ?enwiki ?localwiki WHERE {
  ${churchOrChristianWorship()}
  ${body}
  OPTIONAL { ?stmt pq:P585 ?eventDate }
  OPTIONAL { ?item wdt:P576 ?endDate }
  BIND(COALESCE(?eventDate, ?endDate) AS ?date)
  FILTER(BOUND(?date) && ?date >= "2000-01-01T00:00:00Z"^^xsd:dateTime)
  OPTIONAL { ?event rdfs:label ?eventLabel . FILTER(LANG(?eventLabel) = "en") }
  ${sharedOptionals()}
}
LIMIT 500
`.trim();
}

export function buildSignificantEventQuery(): string {
  return queryShell(`
  ?item p:P793 ?stmt .
  ?stmt ps:P793 ?event .
  VALUES ?event { ${EVENT_VALUES} }
  `);
}

export function buildCauseOfDestructionQuery(): string {
  return queryShell(`
  ?item p:P770 ?stmt .
  ?stmt ps:P770 ?event .
  VALUES ?event { ${EVENT_VALUES} }
  `);
}

export function buildConservationQuery(): string {
  return queryShell(`
  ?item p:P5816 ?stmt .
  ?stmt ps:P5816 ?event .
  VALUES ?event { ${CONSERVATION_VALUES} }
  `);
}

export function wikidataQueries(): string[] {
  return [
    buildSignificantEventQuery(),
    buildCauseOfDestructionQuery(),
    buildConservationQuery(),
  ];
}

export function parsePoint(wkt: string | undefined): { lat: number; lon: number } | null {
  if (!wkt) return null;
  const match = wkt.match(/Point\(([-\d.]+)\s+([-\d.]+)\)/i);
  if (!match) return null;
  return { lon: Number(match[1]), lat: Number(match[2]) };
}

function qidFromUri(uri: string | undefined): string | null {
  if (!uri) return null;
  return uri.match(/\/(Q\d+)$/)?.[1] ?? null;
}

function detectType(eventQid: string | null, label: string | null): string {
  const text = `${eventQid ?? ""} ${label ?? ""}`.toLowerCase();
  if (text.includes("q179057") || text.includes("explosion")) return "explosion";
  return "fire";
}

export function parseSparqlResults(payload: SparqlResponse): WikidataHit[] {
  const byQid = new Map<string, WikidataHit>();
  for (const row of payload.results.bindings) {
    const qid = qidFromUri(row.item?.value);
    if (!qid) continue;
    const date = row.date?.value ?? null;
    if (!date || date < "2000-01-01") continue;
    const point = parsePoint(row.coord?.value);
    const existing = byQid.get(qid);
    const ref = row.ref?.value;
    if (existing) {
      if (ref && !existing.refs.includes(ref)) existing.refs.push(ref);
      if (!existing.enwiki && row.enwiki?.value) existing.enwiki = row.enwiki.value;
      if (!existing.localwiki && row.localwiki?.value) existing.localwiki = row.localwiki.value;
      continue;
    }
    byQid.set(qid, {
      entityUrl: `https://www.wikidata.org/wiki/${qid}`,
      qid,
      label: row.itemLabelEn?.value ?? qid,
      lat: point?.lat ?? null,
      lon: point?.lon ?? null,
      country: row.countryLabel?.value ?? null,
      date,
      eventType: qidFromUri(row.event?.value),
      eventLabel: row.eventLabel?.value ?? null,
      enwiki: row.enwiki?.value ?? null,
      localwiki: row.localwiki?.value ?? null,
      refs: ref ? [ref] : [],
    });
  }
  return [...byQid.values()];
}

export function hitsToCandidates(
  hits: WikidataHit[],
  churches: ChurchRecord[],
  incidents: IncidentRecord[],
): CandidateDraft[] {
  return hits.map((hit) => {
    const matched = matchChurchAndIncident(
      {
        title: hit.label,
        placeText: hit.country,
        lat: hit.lat,
        lon: hit.lon,
        publishedAt: hit.date,
      },
      churches,
      incidents,
    );
    const snippet = [
      "Discovery only: Wikidata/Wikipedia are not publishable sources.",
      hit.eventLabel ? `Event: ${hit.eventLabel}` : null,
      hit.date ? `Date: ${hit.date.slice(0, 10)}` : null,
      hit.country ? `Country: ${hit.country}` : null,
      hit.enwiki ? `enwiki: ${hit.enwiki}` : null,
      hit.localwiki ? `local wiki: ${hit.localwiki}` : null,
      hit.refs.length ? `refs: ${hit.refs.join(" ")}` : null,
    ].filter(Boolean).join(" | ");
    return {
      url: hit.entityUrl,
      url_hash: urlHash(hit.entityUrl),
      title: hit.label,
      snippet,
      language: "en",
      published_at: hit.date,
      outlet: "Wikidata",
      feed: "wikidata",
      query: "wikidata-sparql",
      detected_incident_type: detectType(hit.eventType, hit.eventLabel),
      place_text: hit.country,
      location: hit.lat != null && hit.lon != null ? ewktPoint(hit.lon, hit.lat) : null,
      matched_church_id: matched.churchId,
      matched_incident_id: matched.incidentId,
      cluster_key: hit.qid.toLowerCase(),
      relevance_score: 0.7,
      status: "new",
      refs: {
        discovery_only: true,
        publishable: false,
        wikidata: hit.entityUrl,
        enwiki: hit.enwiki,
        localwiki: hit.localwiki,
        reference_urls: hit.refs,
        event: hit.eventLabel,
        date: hit.date,
      },
    };
  });
}
