import { appendFileSync } from "node:fs";
import type { SupabaseClient } from "./supabase.ts";
import { insertRow, patchRows } from "./supabase.ts";

export interface RunSummary {
  job: "ingest" | "wikidata" | "archive" | "linkcheck" | "export";
  status: "success" | "skipped" | "error";
  itemsSeen: number;
  itemsWritten: number;
  message: string;
  details?: Record<string, unknown>;
}

export async function startRun(
  client: SupabaseClient | null,
  job: RunSummary["job"],
): Promise<string | null> {
  if (!client) return null;
  const id = crypto.randomUUID();
  await insertRow(client, "pipeline_runs", {
    id,
    job,
    status: "running",
    github_run_id: process.env.GITHUB_RUN_ID ?? null,
  });
  return id;
}

export async function finishRun(
  client: SupabaseClient | null,
  id: string | null,
  summary: RunSummary,
): Promise<void> {
  writeStepSummary(summary);
  if (!client || !id) return;
  await patchRows(client, "pipeline_runs", `?id=eq.${id}`, {
    finished_at: new Date().toISOString(),
    status: summary.status,
    items_seen: summary.itemsSeen,
    items_written: summary.itemsWritten,
    message: summary.message,
    details: summary.details ?? {},
  });
}

export function writeStepSummary(summary: RunSummary): void {
  const path = process.env.GITHUB_STEP_SUMMARY;
  const markdown = [
    `## ${summary.job}`,
    "",
    `- Status: ${summary.status}`,
    `- Seen: ${summary.itemsSeen}`,
    `- Written: ${summary.itemsWritten}`,
    `- ${summary.message}`,
    "",
  ].join("\n");
  if (path) appendFileSync(path, markdown);
  console.log(markdown);
}

export function skipMissingSecrets(job: RunSummary["job"], missing: string[]): void {
  const message = `Skipping ${job}: missing ${missing.join(" and ")}.`;
  console.log(message);
  writeStepSummary({
    job,
    status: "skipped",
    itemsSeen: 0,
    itemsWritten: 0,
    message,
  });
}
