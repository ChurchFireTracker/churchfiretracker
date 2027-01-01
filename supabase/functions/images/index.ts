import { USER_AGENT } from "../_shared/config.ts";
import {
  commonsFilePage,
  commonsThumbUrl,
  extractPreviewImage,
  fileNameFromWikidataImage,
  haversineMeters,
  isFreeLicense,
  looksLikeImageResponse,
  type ChurchImageDraft,
} from "../_shared/images.ts";
import { isBudgetExhausted, politeFetch } from "../_shared/http.ts";
import {
  authorizeCron,
  continueFunction,
  deadline,
  edgeEnv,
  isSkippedRun,
  renewLease,
  resumeOrStart,
  saveCursor,
  selectAll,
  timeLeft,
  upsertRows,
  type DbClient,
} from "../_shared/runtime.ts";
import { WIKIDATA_SPARQL_URL } from "../_shared/config.ts";

interface ChurchRow {
  id: string;
  name: string;
  location: unknown;
}

interface IncidentRow {
  id: string;
  church_id: string;
}

interface SourceLink {
  incident_id: string;
  sources: { url: string; publisher: string } | null;
}

function parsePoint(location: unknown): { lat: number; lon: number } | null {
  if (!location) return null;
  if (typeof location === "object" && location !== null && "coordinates" in location) {
    const coords = (location as { coordinates: number[] }).coordinates;
    if (coords?.length >= 2) return { lon: coords[0]!, lat: coords[1]! };
  }
  if (typeof location === "string") {
    const match = location.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
    if (match) return { lon: Number(match[1]), lat: Number(match[2]) };
  }
  return null;
}

async function validateImage(url: string, until: number): Promise<{ width: number | null; height: number | null } | null> {
  const response = await politeFetch(url, {
    method: "GET",
    headers: { "User-Agent": USER_AGENT, Accept: "image/*" },
    redirect: "follow",
  }, { minIntervalMs: 400, timeoutMs: 8000, retries: 1, deadlineMs: until });
  if (!looksLikeImageResponse(response.status, response.headers.get("content-type"))) return null;
  return { width: null, height: null };
}

async function commonsImage(
  church: ChurchRow,
  point: { lat: number; lon: number },
  until: number,
): Promise<ChurchImageDraft | null> {
  const sparql = `
    SELECT ?item ?itemLabel ?coord ?image WHERE {
      SERVICE wikibase:around {
        ?item wdt:P625 ?coord .
        bd:serviceParam wikibase:center "Point(${point.lon} ${point.lat})"^^geo:wktLiteral .
        bd:serviceParam wikibase:radius "0.3" .
      }
      OPTIONAL { ?item wdt:P18 ?image }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }
    LIMIT 12
  `;
  const response = await politeFetch(WIKIDATA_SPARQL_URL, {
    method: "POST",
    headers: {
      Accept: "application/sparql-results+json",
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": USER_AGENT,
    },
    body: new URLSearchParams({ query: sparql, format: "json" }),
  }, { minIntervalMs: 2000, timeoutMs: 15000, retries: 1, deadlineMs: until });
  if (!response.ok) return null;
  const payload = await response.json() as {
    results?: { bindings?: Array<Record<string, { value?: string }>> };
  };
  const churchName = church.name.trim().toLowerCase();
  let fileName: string | null = null;
  for (const binding of payload.results?.bindings ?? []) {
    const label = binding.itemLabel?.value?.trim().toLowerCase() ?? "";
    const image = binding.image?.value;
    const coord = binding.coord?.value;
    if (!image) continue;
    const match = coord?.match(/Point\(([-\d.]+) ([-\d.]+)\)/);
    if (match) {
      const distance = haversineMeters(point.lat, point.lon, Number(match[2]), Number(match[1]));
      if (distance > 300) continue;
    }
    if (label && churchName && !label.includes(churchName) && !churchName.includes(label)) continue;
    fileName = fileNameFromWikidataImage(image);
    if (fileName) break;
  }
  if (!fileName) {
    const search = await politeFetch(
      `https://www.wikidata.org/w/api.php?${new URLSearchParams({
        action: "wbsearchentities",
        search: church.name,
        language: "en",
        format: "json",
        limit: "5",
      })}`,
      { headers: { "User-Agent": USER_AGENT } },
      { minIntervalMs: 1000, timeoutMs: 10000, retries: 1, deadlineMs: until },
    );
    if (search.ok) {
      const body = await search.json() as { search?: Array<{ id?: string }> };
      for (const hit of body.search ?? []) {
        if (!hit.id) continue;
        const entity = await politeFetch(
          `https://www.wikidata.org/wiki/Special:EntityData/${hit.id}.json`,
          { headers: { "User-Agent": USER_AGENT } },
          { minIntervalMs: 1000, timeoutMs: 10000, retries: 1, deadlineMs: until },
        );
        if (!entity.ok) continue;
        const data = await entity.json() as {
          entities?: Record<string, {
            claims?: { P18?: Array<{ mainsnak?: { datavalue?: { value?: string } } }>; P625?: Array<{ mainsnak?: { datavalue?: { value?: { latitude?: number; longitude?: number } } }> };
          }>;
        };
        const record = data.entities?.[hit.id];
        const image = record?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
        const coord = record?.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
        if (!image) continue;
        if (coord?.latitude != null && coord.longitude != null) {
          if (haversineMeters(point.lat, point.lon, coord.latitude, coord.longitude) > 300) continue;
        }
        fileName = fileNameFromWikidataImage(image);
        if (fileName) break;
      }
    }
  }
  if (!fileName) return null;

  const info = await politeFetch(
    `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
      action: "query",
      titles: `File:${fileName}`,
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
      iiurlwidth: "800",
      format: "json",
    })}`,
    { headers: { "User-Agent": USER_AGENT } },
    { minIntervalMs: 1000, timeoutMs: 10000, retries: 1, deadlineMs: until },
  );
  if (!info.ok) return null;
  const body = await info.json() as {
    query?: { pages?: Record<string, { imageinfo?: Array<{
      thumburl?: string;
      url?: string;
      thumbwidth?: number;
      thumbheight?: number;
      extmetadata?: Record<string, { value?: string }>;
    }> }> };
  };
  const page = Object.values(body.query?.pages ?? {})[0];
  const imageinfo = page?.imageinfo?.[0];
  if (!imageinfo) return null;
  const license = imageinfo.extmetadata?.LicenseShortName?.value ?? imageinfo.extmetadata?.License?.value ?? null;
  if (!isFreeLicense(license)) return null;
  const imageUrl = imageinfo.thumburl ?? commonsThumbUrl(fileName);
  const valid = await validateImage(imageUrl, until);
  if (!valid) return null;
  const artist = (imageinfo.extmetadata?.Artist?.value ?? "Unknown")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim() || "Unknown";
  return {
    church_id: church.id,
    incident_id: null,
    kind: "commons",
    image_url: imageUrl,
    source_page_url: commonsFilePage(fileName),
    credit: artist,
    license,
    license_url: imageinfo.extmetadata?.LicenseUrl?.value ?? null,
    width: imageinfo.thumbwidth ?? null,
    height: imageinfo.thumbheight ?? null,
  };
}

async function articlePreview(
  churchId: string,
  incidentId: string,
  sources: Array<{ url: string; publisher: string }>,
  until: number,
): Promise<ChurchImageDraft | null> {
  for (const source of sources) {
    try {
      const page = await politeFetch(source.url, {
        headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
        redirect: "follow",
      }, { minIntervalMs: 800, timeoutMs: 8000, retries: 1, deadlineMs: until });
      if (!page.ok) continue;
      const html = await page.text();
      const imageUrl = extractPreviewImage(html, source.url);
      if (!imageUrl || !imageUrl.startsWith("https://")) continue;
      const valid = await validateImage(imageUrl, until);
      if (!valid) continue;
      return {
        church_id: churchId,
        incident_id: incidentId,
        kind: "article_preview",
        image_url: imageUrl,
        source_page_url: source.url,
        credit: source.publisher,
        license: null,
        license_url: null,
        width: null,
        height: null,
      };
    } catch (error) {
      if (isBudgetExhausted(error)) throw error;
    }
  }
  return null;
}

Deno.serve(async (req) => {
  const env = edgeEnv();
  const client: DbClient = { url: env.url, key: env.serviceRoleKey };
  if (!(await authorizeCron(req, client))) {
    return new Response("unauthorized", { status: 401 });
  }

  const claimed = await resumeOrStart(client, "images", req);
  if (isSkippedRun(claimed)) {
    return Response.json({ ok: true, status: "skipped" });
  }
  const run = claimed;
  const churches = await selectAll<ChurchRow>(
    client,
    "churches",
    "?select=id,name,location&order=id",
  );
  const published = await selectAll<IncidentRow>(
    client,
    "incidents",
    "?status=eq.published&select=id,church_id",
  );
  const publishedChurchIds = new Set(published.map((row) => row.church_id));
  const existing = await selectAll<{ church_id: string }>(
    client,
    "church_images",
    "?status=eq.active&select=church_id",
  );
  const hasImage = new Set(existing.map((row) => row.church_id));
  const pending = churches.filter((church) => publishedChurchIds.has(church.id) && !hasImage.has(church.id));
  const links = await selectAll<SourceLink>(
    client,
    "incident_sources",
    "?select=incident_id,sources(url,publisher)",
  );
  const sourcesByIncident = new Map<string, Array<{ url: string; publisher: string }>>();
  for (const link of links) {
    if (!link.sources) continue;
    const list = sourcesByIncident.get(link.incident_id) ?? [];
    list.push(link.sources);
    sourcesByIncident.set(link.incident_id, list);
  }
  const incidentsByChurch = new Map<string, string[]>();
  for (const incident of published) {
    const list = incidentsByChurch.get(incident.church_id) ?? [];
    list.push(incident.id);
    incidentsByChurch.set(incident.church_id, list);
  }

  let index = Number(run.cursor?.index ?? 0);
  let written = run.items_written;
  const until = deadline();

  while (index < pending.length && timeLeft(until)) {
    const church = pending[index]!;
    try {
      await renewLease(client, run);
      const point = parsePoint(church.location);
      let draft: ChurchImageDraft | null = null;
      if (point) draft = await commonsImage(church, point, until);
      if (!draft) {
        for (const incidentId of incidentsByChurch.get(church.id) ?? []) {
          draft = await articlePreview(church.id, incidentId, sourcesByIncident.get(incidentId) ?? [], until);
          if (draft) break;
        }
      }
      if (draft) {
        await upsertRows(client, "church_images", [{
          ...draft,
          status: "active",
          checked_at: new Date().toISOString(),
        }], "church_id,image_url");
        written += 1;
      }
      index += 1;
    } catch (error) {
      if (!isBudgetExhausted(error)) throw error;
      break;
    }
  }

  const done = index >= pending.length;
  await saveCursor(
    client,
    run,
    { index },
    pending.length,
    written,
    done,
    done
      ? `Image lookup finished for ${pending.length} churches.`
      : `Image lookup paused at church ${index} of ${pending.length}.`,
  );
  if (!done) await continueFunction("images", req.headers.get("x-cron-token") ?? "", client);
  return Response.json({ ok: true, done, index, written });
});
