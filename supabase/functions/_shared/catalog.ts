import type { ChurchRecord, IncidentRecord } from "./match.ts";
import { parsePoint } from "./geo.ts";
import { selectAll, type DbClient } from "./runtime.ts";

export { parsePoint } from "./geo.ts";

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
