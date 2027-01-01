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
import { defaultFilters } from "@/lib/filters";

type Props = {
  open: boolean;
  filters: Filters;
  countries: string[];
  onClose: () => void;
  onChange: (next: Filters) => void;
};

export function ControlPanel({ open, filters, countries, onClose, onChange }: Props) {
  const maxYear = currentYear();

  function update<K extends keyof Filters>(key: K, value: Filters[K]) {
    onChange({ ...filters, [key]: value });
  }

  if (!open) return null;

  return (
    <form
      className="control-panel"
      aria-label="Incident filters"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="chip-row">
        <h2 className="serif">Filters</h2>
        <button type="button" className="icon-button" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="control-grid">
        <div className="field">
          <label htmlFor="filter-search">Search church or location</label>
          <input
            id="filter-search"
            type="search"
            value={filters.query}
            onChange={(event) => update("query", event.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="field">
          <label htmlFor="year-from">From year</label>
          <input
            id="year-from"
            type="number"
            min={2000}
            max={filters.yearTo}
            value={filters.yearFrom}
            onChange={(event) => update("yearFrom", Number(event.target.value))}
          />
        </div>
        <div className="field">
          <label htmlFor="year-to">To year</label>
          <input
            id="year-to"
            type="number"
            min={filters.yearFrom}
            max={maxYear}
            value={filters.yearTo}
            onChange={(event) => update("yearTo", Number(event.target.value))}
          />
        </div>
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
        <button type="button" className="icon-button" onClick={() => onChange(defaultFilters())}>
          Clear filters
        </button>
      </div>
    </form>
  );
}
