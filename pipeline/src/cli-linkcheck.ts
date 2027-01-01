import { isDryRun, requireWriteSecrets } from "./config.ts";
import { checkLinks } from "./linkcheck.ts";
import { finishRun, skipMissingSecrets, startRun } from "./runs.ts";

async function main(): Promise<void> {
  const secrets = requireWriteSecrets();
  if ("missing" in secrets) {
    skipMissingSecrets("linkcheck", secrets.missing);
    return;
  }
  if (isDryRun()) {
    console.log("Dry run: linkcheck would HEAD/GET each source URL and record status. Nothing is deleted.");
    return;
  }
  const client = { url: secrets.supabaseUrl, key: secrets.serviceRoleKey };
  const runId = await startRun(client, "linkcheck");
  try {
    const result = await checkLinks(client);
    await finishRun(client, runId, {
      job: "linkcheck",
      status: "success",
      itemsSeen: result.seen,
      itemsWritten: result.written,
      message: `Checked ${result.written} source URLs. No rows deleted.`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishRun(client, runId, {
      job: "linkcheck",
      status: "error",
      itemsSeen: 0,
      itemsWritten: 0,
      message,
    });
    throw error;
  }
}

await main();
