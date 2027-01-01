import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Data",
  description: "Open data API, feeds, and license for ChurchFireTracker.",
  alternates: { canonical: "/data/" },
};

export default function DataPage() {
  return (
    <main id="main" className="page">
      <h1>Open data</h1>
      <p className="lede">
        Published incidents are available as static files generated at build time. The dataset is
        licensed under CC BY 4.0.
      </p>
      <h2>API</h2>
      <ul>
        <li>
          <a href="/api/v1/incidents.json">/api/v1/incidents.json</a>
        </li>
        <li>
          <a href="/api/v1/incidents.geojson">/api/v1/incidents.geojson</a>
        </li>
        <li>
          <a href="/api/v1/incidents/inc_001.json">/api/v1/incidents/inc_001.json</a>
        </li>
        <li>
          <a href="/api/v1/stats.json">/api/v1/stats.json</a>
        </li>
      </ul>
      <p>
        Each response includes a <code>license</code> field set to CC BY 4.0. Example:
      </p>
      <pre>{`GET https://churchfiretracker.com/api/v1/incidents/inc_001.json`}</pre>
      <p>
        These files are served with <code>Access-Control-Allow-Origin: *</code>, so browser clients
        on other origins can read them.
      </p>
      <h2>Feeds</h2>
      <ul>
        <li>
          <a href="/feed.xml">All incidents (Atom)</a>
        </li>
        <li>
          <a href="/feed/fr.xml">France</a>
        </li>
        <li>
          <a href="/feed/us.xml">United States</a>
        </li>
      </ul>
      <h2>Other downloads</h2>
      <ul>
        <li>
          <a href="/data/incidents.geojson">Published incidents GeoJSON</a>
        </li>
        <li>
          <a href="https://github.com/ChurchFireTracker/churchfiretracker/tree/main/data/seed">
            Seed CSV files
          </a>
        </li>
      </ul>
    </main>
  );
}
