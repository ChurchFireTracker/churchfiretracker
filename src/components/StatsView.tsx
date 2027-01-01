"use client";

import { useEffect, useMemo, useState } from "react";
import { loadIncidents } from "@/lib/load-incidents";
import {
  countsByCause,
  countsByCountry,
  countsByOutcome,
  countsBySeverity,
  countsByType,
  countsByYear,
  type CountRow,
} from "@/lib/stats";
import type { IncidentFeature } from "@/lib/types";

function ChartTable({ title, rows }: { title: string; rows: CountRow[] }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <section className="chart-block">
      <h2>{title}</h2>
      <div className="bar-chart" role="img" aria-label={`${title} bar chart`}>
        {rows.map((row) => (
          <div className="bar-row" key={row.key}>
            <span>{row.label}</span>
            <div className="bar-track">
              <div className="bar-fill" style={{ width: `${(row.count / max) * 100}%` }} />
            </div>
            <span>{row.count}</span>
          </div>
        ))}
      </div>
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
  const severities = useMemo(() => countsBySeverity(incidents), [incidents]);
  const outcomes = useMemo(() => countsByOutcome(incidents), [incidents]);

  return (
    <main id="main" className="page">
      <h1>Statistics</h1>
      <p className="lede">
        Counts below use only published incidents. Charts are accompanied by tables for
        screen-reader and keyboard access.
      </p>
      {error ? <p>{error}</p> : null}
      <p>
        <strong>{incidents.length}</strong> published incidents in the current dataset.
      </p>
      <ChartTable title="Incidents by year" rows={years} />
      <ChartTable title="Incidents by country" rows={countries} />
      <ChartTable title="Incidents by type" rows={types} />
      <ChartTable title="Incidents by cause" rows={causes} />
      <ChartTable title="Incidents by severity" rows={severities} />
      <ChartTable title="Incidents by outcome" rows={outcomes} />
    </main>
  );
}
