import { resolve } from "node:path";
import { isDryRun, requireWriteSecrets } from "./config.ts";
import { exportPublished } from "./export.ts";
import { finishRun, startRun } from "./runs.ts";

async function main(): Promise<void> {
  const rootDir = resolve(process.cwd(), "..");
  if (isDryRun()) {
    const result = await exportPublished(rootDir);
    console.log(`Dry run export: ${result.incidents} incidents, ${result.sources} sources, changed=${result.changed}`);
    return;
  }

  const secrets = requireWriteSecrets();
  const client = "missing" in secrets
    ? null
    : { url: secrets.supabaseUrl, key: secrets.serviceRoleKey };
  if (!client) {
    console.log("pipeline_runs logging skipped: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set.");
  }

  const runId = await startRun(client, "export");
  try {
    const result = await exportPublished(rootDir);
    await finishRun(client, runId, {
      job: "export",
      status: "success",
      itemsSeen: result.incidents,
      itemsWritten: result.changed ? 1 : 0,
      message: result.changed
        ? `Exported ${result.incidents} published incidents and ${result.sources} sources.`
        : "Published export is unchanged.",
    });
    if (process.env.GITHUB_OUTPUT) {
      const { appendFileSync } = await import("node:fs");
      appendFileSync(process.env.GITHUB_OUTPUT, `changed=${result.changed ? "true" : "false"}\n`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishRun(client, runId, {
      job: "export",
      status: "error",
      itemsSeen: 0,
      itemsWritten: 0,
      message,
    });
    throw error;
  }
}

await main();
