import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const collection = JSON.parse(
  readFileSync(join(root, "public", "data", "incidents.geojson"), "utf8"),
);
const base = "https://churchfiretracker.com";
const paths = ["/", "/stats/", "/methodology/", "/about/", "/data/", "/feed.xml"];

for (const feature of collection.features ?? []) {
  paths.push(`/incident/${feature.id}/`);
}

const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${base}${path}</loc></url>`).join("\n")}
</urlset>
`;

writeFileSync(join(root, "public", "sitemap.xml"), body);
writeFileSync(
  join(root, "public", "robots.txt"),
  `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`,
);
console.log(`Wrote sitemap with ${paths.length} URLs`);
