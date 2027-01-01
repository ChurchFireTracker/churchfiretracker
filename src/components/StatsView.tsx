"use client";

import { useEffect, useMemo, useState } from "react";
import { loadIncidents } from "@/lib/load-incidents";
import {
  countsByCause,
  countsByCountry,
  countsByType,
  countsByYear,
  type CountRow,
} from "@/lib/stats";
import type { IncidentFeature } from "@/lib/types";
import { countryName } from "@/lib/countries";
import { EVIDENCE_LABELS, highestTier } from "@/lib/evidence";

function downloadCsv(incidents: IncidentFeature[]) {
  const header = [
    "id",
    "church_name",
    "country_iso2",
    "incident_date",
    "incident_type",
    "cause",
    "severity",
    "outcome",
  ];
  const lines = [
    header.join(","),
    ...incidents.map((incident) =>
      header
        .map((key) => {
          const value = String(incident.properties[key as keyof typeof incident.properties] ?? "");
          return `"${value.replaceAll('"', '""')}"`;
        })
        .join(","),
    ),
  ];
  const blob = new Blob([`${lines.join("\n")}\n`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "churchfiretracker-incidents.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function ChartBlock({ title, rows }: { title: string; rows: CountRow[] }) {
  const [showTable, setShowTable] = useState(false);
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section className="chart-block">
      <div className="chip-row">
        <h2>{title}</h2>
        <button
          type="button"
          className="icon-button"
          onClick={() => setShowTable((value) => !value)}
        >
          {showTable ? "Show chart" : "Show table"}
        </button>
      </div>
      {showTable ? (
        <table>
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Incidents</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td>{row.label}</td>
                <td>{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="bar-chart" role="img" aria-label={`${title} bar chart`}>
          {rows.map((row) => (
            <div className="bar-row" key={row.key}>
              <span>{row.label}</span>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${(row.count / max) * 100}%` }} />
              </div>
              <span className="tabular">{row.count}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function StatsView({ initialIncidents }: { initialIncidents: IncidentFeature[] }) {
  const [incidents, setIncidents] = useState<IncidentFeature[]>(initialIncidents);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadIncidents()
      .then((result) => {
        if (result.origin === "live") setIncidents(result.collection.features);
      })
      .catch(() => setError("Published incident data could not be loaded."));
  }, []);

  const years = useMemo(() => countsByYear(incidents), [incidents]);
  const countries = useMemo(() => countsByCountry(incidents), [incidents]);
  const types = useMemo(() => countsByType(incidents), [incidents]);
  const causes = useMemo(() => countsByCause(incidents), [incidents]);
  const countryCount = countries.length;

  return (
    <main id="main" className="page">
      <h1>Statistics</h1>
      <p className="lede">
        Published incidents only. Each chart has a table, and the current published set can be
        downloaded as CSV.
      </p>
      {error ? <p>{error}</p> : null}
      <div className="stat-grid">
        <div className="stat-card">
          <p className="muted">Published incidents</p>
          <p className="stat-number">{incidents.length}</p>
        </div>
        <div className="stat-card">
          <p className="muted">Countries</p>
          <p className="stat-number">{countryCount}</p>
        </div>
        <div className="stat-card">
          <p className="muted">Years represented</p>
          <p className="stat-number">{years.length}</p>
        </div>
      </div>
      <p>
        <button type="button" className="icon-button" onClick={() => downloadCsv(incidents)}>
          Download CSV
        </button>
      </p>
      <ChartBlock title="Incidents by year" rows={years} />
      <ChartBlock title="Incidents by type" rows={types} />
      <ChartBlock title="Incidents by cause" rows={causes} />
      <ChartBlock title="Incidents by country" rows={countries} />
      <CoverageTable incidents={incidents} />
    </main>
  );
}

function CoverageTable({ incidents }: { incidents: IncidentFeature[] }) {
  const rows = countsByCountry(incidents).map((country) => {
    const subset = incidents.filter((incident) => incident.properties.country_iso2 === country.key);
    const tiers = { court: 0, investigators: 0, official: 0, news: 0, none: 0 };
    for (const incident of subset) {
      tiers[highestTier(incident.properties.sources)] += 1;
    }
    return { ...country, tiers };
  });

  return (
    <section className="chart-block">
      <h2>Coverage by country</h2>
      <p>
        This dataset reflects available reporting. It is not a census of every church fire or
        criminal attack.
      </p>
      <table>
        <caption>Incident count and highest source tier by country</caption>
        <thead>
          <tr>
            <th scope="col">Country</th>
            <th scope="col">Incidents</th>
            <th scope="col">Court record</th>
            <th scope="col">Investigators</th>
            <th scope="col">Official statement</th>
            <th scope="col">News only</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{countryName(row.key)}</td>
              <td>{row.count}</td>
              <td>{row.tiers.court}</td>
              <td>{row.tiers.investigators}</td>
              <td>{row.tiers.official}</td>
              <td>{row.tiers.news}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">
        {EVIDENCE_LABELS.news} means the highest linked source is a news report.
      </p>
    </section>
  );
}
