import {
  cpSync,
  existsSync,
  mkdirSync,
  rmSync,
  statSync,
  readdirSync,
  readFileSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules", "cesium", "Build", "Cesium");
const cesiumPackage = JSON.parse(
  readFileSync(join(root, "node_modules", "cesium", "package.json"), "utf8"),
);
const version = cesiumPackage.version;
const destRoot = join(root, "public", "cesium");
const dest = join(destRoot, version);
const dirs = ["Workers", "Assets", "Widgets", "ThirdParty"];
const MAX_BYTES = 25 * 1024 * 1024;

if (!existsSync(source)) {
  throw new Error("Cesium build output not found. Run npm install first.");
}

rmSync(destRoot, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });

for (const dir of dirs) {
  cpSync(join(source, dir), join(dest, dir), { recursive: true });
}

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(path);
      continue;
    }
    const size = statSync(path).size;
    if (size > MAX_BYTES) {
      throw new Error(`${path} is ${size} bytes, over the 25 MiB Cloudflare Pages limit`);
    }
  }
}

walk(dest);
console.log(
  `Copied Cesium ${version} Workers, Assets, Widgets, and ThirdParty into public/cesium/${version}`,
);
