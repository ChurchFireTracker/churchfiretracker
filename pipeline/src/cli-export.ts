import { resolve } from "node:path";
import { isDryRun } from "./config.ts";
import { exportPublished } from "./export.ts";

async function main(): Promise<void> {
  const rootDir = resolve(process.cwd(), "..");
  const result = await exportPublished(rootDir);
  console.log(
    `${isDryRun() ? "Dry run export" : "Export"}: ${result.incidents} incidents, ${result.sources} sources, changed=${result.changed}`,
  );
  if (process.env.GITHUB_OUTPUT) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(process.env.GITHUB_OUTPUT, `changed=${result.changed ? "true" : "false"}\n`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## export\n\n- Incidents: ${result.incidents}\n- Sources: ${result.sources}\n- Changed: ${result.changed}\n`,
    );
  }
}

await main();
