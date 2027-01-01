import type { ChurchRecord, IncidentRecord } from "./match.ts";
import { selectAll, type DbClient } from "./runtime.ts";

export async function loadMatchCatalog(client: DbClient): Promise<{
  churches: ChurchRecord[];
  incidents: IncidentRecord[];
}> {
  const churchesRaw = await selectAll<{ id: string; name: string; city: string | null; location: unknown }>(
    client,
    "churches",
    "?select=id,name,city,location",
  );
  const incidents = await selectAll<IncidentRecord>(client, "incidents", "?select=id,church_id,incident_date");
  const churches: ChurchRecord[] = [];
  for (const church of churchesRaw) {
    const point = parsePoint(church.location);
    if (!point) continue;
    churches.push({ id: church.id, name: church.name, city: church.city, lat: point.lat, lon: point.lon });
  }
  return { churches, incidents };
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
