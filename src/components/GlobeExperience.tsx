"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ControlPanel } from "./ControlPanel";
import { DetailPanel } from "./DetailPanel";
import { IncidentTable } from "./IncidentTable";
import { Legend } from "./Legend";
import { countryName } from "@/lib/countries";
import {
  filterIncidents,
  filtersFromSearchParams,
  filtersToSearchParams,
  uniqueCountries,
} from "@/lib/filters";
import { causeLabel, incidentTypeLabel, SEVERITY_LABELS, OUTCOME_LABELS } from "@/lib/labels";
import { loadIncidents } from "@/lib/load-incidents";
import type { DataOrigin, Filters, IncidentFeature } from "@/lib/types";

const CesiumGlobe = dynamic(() => import("./CesiumGlobe").then((mod) => mod.CesiumGlobe), {
  ssr: false,
  loading: () => <div className="globe-skeleton">Preparing the globe…</div>,
});

export function GlobeExperience() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [incidents, setIncidents] = useState<IncidentFeature[]>([]);
  const [origin, setOrigin] = useState<DataOrigin>("snapshot");
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [mountGlobe, setMountGlobe] = useState(false);

  const filters = useMemo(
    () => filtersFromSearchParams(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );
  const selectedId = searchParams.get("incident");
  const view = searchParams.get("view") === "list" ? "list" : "globe";

  useEffect(() => {
    const start = () => setMountGlobe(true);
    const idle = window.requestIdleCallback?.(start, { timeout: 800 });
    const timer = idle === undefined ? window.setTimeout(start, 1) : undefined;
    return () => {
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadIncidents()
      .then((result) => {
        if (cancelled) return;
        setIncidents(result.collection.features);
        setOrigin(result.origin);
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Published incident data could not be loaded.");
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => filterIncidents(incidents, filters), [incidents, filters]);
  const selected = incidents.find((item) => item.id === selectedId) ?? null;
  const countries = useMemo(() => uniqueCountries(incidents), [incidents]);

  const writeUrl = useCallback(
    (nextFilters: Filters, incidentId: string | null, nextView = view) => {
      const params = filtersToSearchParams(nextFilters, incidentId);
      if (nextView === "list") params.set("view", "list");
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, view],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && selectedId) writeUrl(filters, null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filters, selectedId, writeUrl]);

  const chips = activeChips(filters);

  return (
    <main id="main" className="globe-shell">
      <div className="mission">
        <p className="serif">
          A source-backed record of churches damaged or destroyed by fire, vandalism, and other
          criminal attacks since 2000.
        </p>
        <p className="tabular" aria-live="polite">
          {ready
            ? `${visible.length} of ${incidents.length} published incidents`
            : "Loading records…"}
        </p>
      </div>
      {origin === "snapshot" && ready ? (
        <p className="muted snapshot-note">
          Showing the published snapshot bundled with this site.
        </p>
      ) : null}
      {error ? <p className="banner">{error}</p> : null}
      <div className="toolbar-strip">
        <div className="field search-field">
          <label htmlFor="search">Search church or location</label>
          <input
            id="search"
            type="search"
            value={filters.query}
            onChange={(event) => writeUrl({ ...filters, query: event.target.value }, selectedId)}
            autoComplete="off"
          />
        </div>
        <div className="chip-row">
          <button
            type="button"
            className="filter-toggle"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((value) => !value)}
          >
            {filtersOpen ? "Hide filters" : "Filters"}
          </button>
          <div className="view-toggle" role="group" aria-label="View">
            <button
              type="button"
              aria-pressed={view === "globe"}
              onClick={() => writeUrl(filters, selectedId, "globe")}
            >
              Globe
            </button>
            <button
              type="button"
              aria-pressed={view === "list"}
              onClick={() => writeUrl(filters, selectedId, "list")}
            >
              List
            </button>
          </div>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="chip"
              onClick={() => writeUrl({ ...filters, [chip.key]: chip.clear }, selectedId)}
            >
              {chip.label}
              <span aria-hidden="true"> ×</span>
            </button>
          ))}
        </div>
      </div>
      <div className={`globe-stage${selected ? " detail-open" : ""}`}>
        {!ready ? <div className="globe-skeleton">Loading published incidents…</div> : null}
        {view === "globe" && mountGlobe ? (
          <CesiumGlobe
            incidents={visible}
            selectedId={selected?.id ?? null}
            onSelect={(id) => writeUrl(filters, id)}
          />
        ) : view === "globe" ? (
          <div className="globe-skeleton">Preparing the globe…</div>
        ) : (
          <IncidentTable incidents={visible} onSelect={(id) => writeUrl(filters, id, "list")} />
        )}
        {view === "globe" ? <Legend /> : null}
        <ControlPanel
          open={filtersOpen}
          filters={filters}
          countries={countries}
          onClose={() => setFiltersOpen(false)}
          onChange={(next) => {
            const stillVisible =
              selectedId !== null &&
              filterIncidents(incidents, next).some((incident) => incident.id === selectedId);
            writeUrl(next, stillVisible ? selectedId : null);
          }}
        />
        {selected && view === "globe" ? (
          <DetailPanel incident={selected} onClose={() => writeUrl(filters, null)} />
        ) : null}
        {selected && view === "list" ? (
          <DetailPanel incident={selected} onClose={() => writeUrl(filters, null, "list")} />
        ) : null}
      </div>
    </main>
  );
}

function activeChips(
  filters: Filters,
): Array<{ key: keyof Filters; label: string; clear: string | number }> {
  const chips: Array<{ key: keyof Filters; label: string; clear: string | number }> = [];
  if (filters.country)
    chips.push({ key: "country", label: countryName(filters.country), clear: "" });
  if (filters.incidentType) {
    chips.push({ key: "incidentType", label: incidentTypeLabel(filters.incidentType), clear: "" });
  }
  if (filters.cause) {
    chips.push({
      key: "cause",
      label: causeLabel(filters.cause, filters.incidentType),
      clear: "",
    });
  }
  if (filters.severity) {
    chips.push({ key: "severity", label: SEVERITY_LABELS[filters.severity], clear: "" });
  }
  if (filters.outcome) {
    chips.push({ key: "outcome", label: OUTCOME_LABELS[filters.outcome], clear: "" });
  }
  return chips;
}

export function GlobeFallback() {
  return (
    <main id="main" className="globe-shell">
      <div className="mission">
        <p className="serif">
          A source-backed record of churches damaged or destroyed by fire, vandalism, and other
          criminal attacks since 2000.
        </p>
      </div>
      <div className="globe-stage">
        <div className="globe-skeleton">Loading the incident globe…</div>
      </div>
    </main>
  );
}
