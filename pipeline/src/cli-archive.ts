import { isDryRun, requireWriteSecrets } from "./config.ts";
import { archiveSources } from "./archive.ts";
import { finishRun, skipMissingSecrets, startRun } from "./runs.ts";

async function main(): Promise<void> {
  const secrets = requireWriteSecrets();
  if ("missing" in secrets) {
    skipMissingSecrets("archive", secrets.missing);
    return;
  }
  if (isDryRun()) {
    console.log("Dry run: archive would check sources with a null archive_url.");
    return;
  }
  const client = { url: secrets.supabaseUrl, key: secrets.serviceRoleKey };
  const runId = await startRun(client, "archive");
  try {
    const result = await archiveSources(client);
    await finishRun(client, runId, {
      job: "archive",
      status: "success",
      itemsSeen: result.seen,
      itemsWritten: result.written,
      message: `Wrote ${result.written} archive URLs.`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishRun(client, runId, {
      job: "archive",
      status: "error",
      itemsSeen: 0,
      itemsWritten: 0,
      message,
    });
    throw error;
  }
}

await main();
