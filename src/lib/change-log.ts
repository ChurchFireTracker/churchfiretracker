import { readFileSync } from "node:fs";
import { join } from "node:path";

type ChangeRow = {
  record_id: string;
  field: string | null;
  reason: string;
  changed_at: string | null;
};

export function lastChangeDate(incidentId: string): string | null {
  const raw = readFileSync(join(process.cwd(), "public", "data", "change_log.json"), "utf8");
  const parsed = JSON.parse(raw) as { rows: ChangeRow[] };
  const dates = parsed.rows
    .filter((row) => row.record_id === incidentId && row.changed_at)
    .map((row) => row.changed_at as string)
    .sort();
  return dates.at(-1)?.slice(0, 10) ?? null;
}
