import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("generate-snapshot keeps a complete committed snapshot when Supabase is unreachable", () => {
  const work = mkdtempSync(join(tmpdir(), "cft-snapshot-"));
  mkdirSync(join(work, "scripts"), { recursive: true });
  mkdirSync(join(work, "data", "seed"), { recursive: true });
  mkdirSync(join(work, "public", "data"), { recursive: true });
  cpSync(
    join(root, "scripts", "generate-snapshot.mjs"),
    join(work, "scripts", "generate-snapshot.mjs"),
  );
  cpSync(join(root, "data", "seed", "incidents.csv"), join(work, "data", "seed", "incidents.csv"));

  const complete = JSON.parse(readFileSync(join(root, "public/data/incidents.geojson"), "utf8"));
  writeFileSync(join(work, "public", "data", "incidents.geojson"), `${JSON.stringify(complete)}\n`);

  const result = spawnSync(process.execPath, ["scripts/generate-snapshot.mjs"], {
    cwd: work,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:9",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "invalid",
    },
    encoding: "utf8",
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const kept = JSON.parse(readFileSync(join(work, "public", "data", "incidents.geojson"), "utf8"));
  assert.equal(kept.features.length, complete.features.length);
});

test("generate-snapshot fails when Supabase is unreachable and only the seed snapshot exists", () => {
  const work = mkdtempSync(join(tmpdir(), "cft-seed-"));
  mkdirSync(join(work, "scripts"), { recursive: true });
  mkdirSync(join(work, "data", "seed"), { recursive: true });
  mkdirSync(join(work, "public", "data"), { recursive: true });
  cpSync(
    join(root, "scripts", "generate-snapshot.mjs"),
    join(work, "scripts", "generate-snapshot.mjs"),
  );
  cpSync(join(root, "data", "seed", "incidents.csv"), join(work, "data", "seed", "incidents.csv"));

  const seedIds = readFileSync(join(root, "data/seed/incidents.csv"), "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.split(",")[0]);
  const seedSnapshot = {
    type: "FeatureCollection",
    features: seedIds.map((id) => ({
      type: "Feature",
      id,
      properties: {
        church_name: "Seed church",
        description: "Seed description",
        sources: [{ id: "src" }],
      },
    })),
  };
  writeFileSync(
    join(work, "public", "data", "incidents.geojson"),
    `${JSON.stringify(seedSnapshot)}\n`,
  );

  const result = spawnSync(process.execPath, ["scripts/generate-snapshot.mjs"], {
    cwd: work,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:9",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "invalid",
    },
    encoding: "utf8",
  });

  assert.notEqual(result.status, 0);
});
