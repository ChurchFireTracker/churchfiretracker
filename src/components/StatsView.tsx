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

export function StatsView() {
  const [incidents, setIncidents] = useState<IncidentFeature[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadIncidents()
      .then((result) => setIncidents(result.collection.features))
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
    </main>
  );
}
