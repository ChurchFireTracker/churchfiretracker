"use client";

import { countryName } from "@/lib/countries";
import { currentYear } from "@/lib/format";
import {
  accidentalAllowed,
  causeLabel,
  INCIDENT_TYPE_LABELS,
  OUTCOME_LABELS,
  SEVERITY_LABELS,
} from "@/lib/labels";
import type { Filters } from "@/lib/types";
import { CAUSES, INCIDENT_TYPES, OUTCOMES, SEVERITIES } from "@/lib/types";

type Props = {
  filters: Filters;
  countries: string[];
  resultCount: number;
  totalCount: number;
  open: boolean;
  onToggle: () => void;
  onChange: (next: Filters) => void;
};

export function FilterBar({
  filters,
  countries,
  resultCount,
  totalCount,
  open,
  onToggle,
  onChange,
}: Props) {
  const maxYear = currentYear();

  function update<K extends keyof Filters>(key: K, value: Filters[K]) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <form
      className={`toolbar${open ? " filters-open" : ""}`}
      onSubmit={(event) => event.preventDefault()}
      aria-label="Incident filters"
    >
      <div className="toolbar-row">
        <div className="field" style={{ flex: 1, minWidth: "14rem" }}>
          <label htmlFor="search">Search church or location</label>
          <input
            id="search"
            type="search"
            value={filters.query}
            onChange={(event) => update("query", event.target.value)}
            autoComplete="off"
          />
        </div>
        <button type="button" className="filter-toggle" onClick={onToggle} aria-expanded={open}>
          {open ? "Hide filters" : "Filters"}
        </button>
        <p className="muted" aria-live="polite">
          {resultCount} of {totalCount} incidents
        </p>
      </div>
      <div className="toolbar-row filters-advanced">
        <fieldset className="field">
          <legend>Year range</legend>
          <div className="year-range">
            <label htmlFor="year-from">From</label>
            <input
              id="year-from"
              type="number"
              min={2000}
              max={filters.yearTo}
              value={filters.yearFrom}
              onChange={(event) => update("yearFrom", Number(event.target.value))}
            />
            <label htmlFor="year-to">To</label>
            <input
              id="year-to"
              type="number"
              min={filters.yearFrom}
              max={maxYear}
              value={filters.yearTo}
              onChange={(event) => update("yearTo", Number(event.target.value))}
            />
          </div>
          <label htmlFor="year-slider">Timeline through {filters.yearTo}</label>
          <input
            id="year-slider"
            type="range"
            min={2000}
            max={maxYear}
            value={filters.yearTo}
            onChange={(event) => update("yearTo", Number(event.target.value))}
          />
        </fieldset>
        <div className="field">
          <label htmlFor="country">Country</label>
          <select
            id="country"
            value={filters.country}
            onChange={(event) => update("country", event.target.value)}
          >
            <option value="">All countries</option>
            {countries.map((code) => (
              <option key={code} value={code}>
                {countryName(code)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="incident-type">Incident type</label>
          <select
            id="incident-type"
            value={filters.incidentType}
            onChange={(event) =>
              update("incidentType", event.target.value as Filters["incidentType"])
            }
          >
            <option value="">All types</option>
            {INCIDENT_TYPES.map((incidentType) => (
              <option key={incidentType} value={incidentType}>
                {INCIDENT_TYPE_LABELS[incidentType]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="cause">Cause</label>
          <select
            id="cause"
            value={filters.cause}
            onChange={(event) => update("cause", event.target.value as Filters["cause"])}
          >
            <option value="">All causes</option>
            {CAUSES.filter(
              (cause) =>
                cause !== "accidental" ||
                !filters.incidentType ||
                accidentalAllowed(filters.incidentType),
            ).map((cause) => (
              <option key={cause} value={cause}>
                {causeLabel(cause, filters.incidentType)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="severity">Severity</label>
          <select
            id="severity"
            value={filters.severity}
            onChange={(event) => update("severity", event.target.value as Filters["severity"])}
          >
            <option value="">All severities</option>
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {SEVERITY_LABELS[severity]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="outcome">Outcome</label>
          <select
            id="outcome"
            value={filters.outcome}
            onChange={(event) => update("outcome", event.target.value as Filters["outcome"])}
          >
            <option value="">All outcomes</option>
            {OUTCOMES.map((outcome) => (
              <option key={outcome} value={outcome}>
                {OUTCOME_LABELS[outcome]}
              </option>
            ))}
          </select>
        </div>
      </div>
    </form>
  );
}
