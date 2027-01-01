"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ControlPanel } from "./ControlPanel";
import { CountUp } from "./CountUp";
import { DetailPanel } from "./DetailPanel";
import { GlobePoster, projectIncident } from "./GlobePoster";
import { IncidentTable } from "./IncidentTable";
import { Legend } from "./Legend";
import { countryName } from "@/lib/countries";
import {
  defaultFilters,
  filterIncidents,
  filtersFromSearchParams,
  filtersToSearchParams,
  uniqueCountries,
} from "@/lib/filters";
import { formatIncidentDate, formatLocation } from "@/lib/format";
import { causeLabel, incidentTypeLabel, SEVERITY_LABELS, OUTCOME_LABELS } from "@/lib/labels";
import { formatSavedDataDate, loadIncidents } from "@/lib/load-incidents";
import type { Filters, IncidentFeature } from "@/lib/types";

const CesiumGlobe = dynamic(() => import("./CesiumGlobe").then((mod) => mod.CesiumGlobe), {
  ssr: false,
});

type Props = {
  initialIncidents: IncidentFeature[];
  prebuiltIds: string[];
};

export function GlobeExperience({ initialIncidents, prebuiltIds }: Props) {
  const searchRef = useRef<HTMLInputElement | null>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const [incidents, setIncidents] = useState<IncidentFeature[]>(initialIncidents);
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<"globe" | "list">("globe");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mountGlobe, setMountGlobe] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);
  const [globeError, setGlobeError] = useState<string | null>(null);
  const [globeAttempt, setGlobeAttempt] = useState(0);
  const [hover, setHover] = useState<{ label: string; x: number; y: number } | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const shareableIds = useMemo(() => new Set(prebuiltIds), [prebuiltIds]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      setFilters(filtersFromSearchParams(params));
      setSelectedId(params.get("incident"));
      setView(params.get("view") === "list" ? "list" : "globe");
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const requestGlobe = useCallback(() => {
    setGlobeError(null);
    setGlobeReady(false);
    setMountGlobe(true);
    setGlobeAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    document.body.classList.add("globe-home");
    return () => document.body.classList.remove("globe-home");
  }, []);

  useEffect(() => {
    if (view !== "globe" || mountGlobe) return;
    const start = () => requestGlobe();
    const onInteract = () => start();
    window.addEventListener("pointerdown", onInteract, { once: true });
    const timer = window.setTimeout(start, 2800);
    return () => {
      window.removeEventListener("pointerdown", onInteract);
      window.clearTimeout(timer);
    };
  }, [mountGlobe, requestGlobe, view]);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      loadIncidents()
        .then((result) => {
          if (cancelled) return;
          setIncidents(result.collection.features);
          if (result.origin === "snapshot") {
            setSavedNotice(`Showing saved data from ${formatSavedDataDate(result.savedAt)}.`);
          } else {
            setSavedNotice(null);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSavedNotice("Showing saved data from an earlier build.");
          }
        });
    };
    const idle = window.requestIdleCallback?.(refresh, { timeout: 2500 });
    const timer = idle === undefined ? window.setTimeout(refresh, 400) : undefined;
    return () => {
      cancelled = true;
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  const visible = useMemo(() => filterIncidents(incidents, filters), [incidents, filters]);
  const selected = incidents.find((item) => item.id === selectedId) ?? null;
  const countries = useMemo(() => uniqueCountries(visible), [visible]);
  const latest = useMemo(
    () =>
      [...visible].sort((a, b) =>
        b.properties.incident_date.localeCompare(a.properties.incident_date),
      )[0] ?? null,
    [visible],
  );
  const confirmed = visible.filter((item) => item.properties.cause === "confirmed_criminal").length;
  const dots = useMemo(
    () =>
      visible.flatMap((incident) => {
        const [lon, lat] = incident.geometry.coordinates;
        const point = projectIncident(lon, lat);
        if (!point) return [];
        return [
          {
            id: incident.id,
            x: point.x,
            y: point.y,
            incidentType: incident.properties.incident_type,
          },
        ];
      }),
    [visible],
  );

  const writeUrl = useCallback(
    (nextFilters: Filters, incidentId: string | null, nextView = view) => {
      setFilters(nextFilters);
      setSelectedId(incidentId);
      setView(nextView);
      const params = filtersToSearchParams(nextFilters, incidentId);
      if (nextView === "list") params.set("view", "list");
      const query = params.toString();
      const next = query ? `${window.location.pathname}?${query}` : window.location.pathname;
      window.history.replaceState(null, "", next);
    },
    [view],
  );

  const closeDetail = useCallback(() => {
    writeUrl(filters, null, view);
    queueMicrotask(() => lastFocusRef.current?.focus());
  }, [filters, view, writeUrl]);

  const openDetail = useCallback(
    (id: string, nextView = view) => {
      lastFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      writeUrl(filters, id, nextView);
    },
    [filters, view, writeUrl],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (selectedId) closeDetail();
        else if (filtersOpen) setFiltersOpen(false);
      }
      if (event.key === "/" && !(event.target instanceof HTMLInputElement)) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeDetail, filtersOpen, selectedId]);

  const chips = activeChips(filters);
  const searchHits = useMemo(() => {
    const query = filters.query.trim().toLowerCase();
    if (query.length < 2) return [];
    return visible
      .filter((incident) => {
        const haystack = [
          incident.properties.church_name,
          incident.properties.city,
          incident.properties.region,
          countryName(incident.properties.country_iso2),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      })
      .slice(0, 6);
  }, [filters.query, visible]);

  return (
    <main id="main" className="globe-shell">
      <section
        className={`hero${view === "list" ? " is-list" : ""}${selected ? " has-detail" : ""}${filtersOpen ? " filters-open" : ""}`}
        aria-labelledby="home-heading"
      >
        <div className="globe-stage">
          {view === "globe" ? (
            <>
              <GlobePoster dots={dots} faded={globeReady}>
                {mountGlobe && !globeError ? (
                  <CesiumGlobe
                    key={globeAttempt}
                    incidents={visible}
                    selectedId={selected?.id ?? null}
                    onSelect={(id) => (id ? openDetail(id) : closeDetail())}
                    onHover={(label, point) =>
                      setHover(label && point ? { label, x: point.x, y: point.y } : null)
                    }
                    onReady={() => setGlobeReady(true)}
                    onError={(message) => {
                      setGlobeError(message);
                      setGlobeReady(false);
                    }}
                  />
                ) : null}
              </GlobePoster>
              {hover ? (
                <div className="hover-tip" style={{ left: hover.x + 16, top: hover.y + 16 }}>
                  {hover.label}
                </div>
              ) : null}
            </>
          ) : (
            <IncidentTable
              incidents={visible}
              headingId="stage-list-heading"
              heading="Incident list"
              onSelect={(id) => openDetail(id, "list")}
            />
          )}
        </div>

        <div className="hero-copy">
          <h1 id="home-heading">Church damage, sourced and mapped</h1>
          <p>Published incidents of church damage since 2000.</p>
        </div>

        <div className="stat-strip" aria-label="Headline statistics">
          <div>
            <CountUp value={visible.length} />
            <span>Published incidents</span>
          </div>
          <div>
            <CountUp value={countries.length} />
            <span>Countries</span>
          </div>
          <div>
            <CountUp value={confirmed} />
            <span>Confirmed criminal act</span>
          </div>
          <div className="stat-latest">
            {latest ? (
              <a href={`/?incident=${latest.id}`}>
                <strong>{latest.properties.church_name}</strong>
                <span>
                  {formatLocation({
                    city: latest.properties.city,
                    region: latest.properties.region,
                    country: countryName(latest.properties.country_iso2),
                  })}
                </span>
                <small>
                  {formatIncidentDate(
                    latest.properties.incident_date,
                    latest.properties.date_precision,
                  )}
                </small>
              </a>
            ) : (
              <strong>No matching incident</strong>
            )}
          </div>
        </div>

        {view === "globe" && mountGlobe && !globeReady && !globeError ? (
          <p className="globe-loading" role="status">
            Loading the 3D globe
          </p>
        ) : null}

        {globeError && view === "globe" ? (
          <div className="globe-error" role="alert">
            <p>{globeError} The poster map and incident list remain available.</p>
            <button type="button" className="load-globe" onClick={requestGlobe}>
              Retry 3D globe
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => writeUrl(filters, selectedId, "list")}
            >
              Open incident list
            </button>
          </div>
        ) : null}

        <div className="control-dock">
          <div className="dock-row">
            <div className="field search-field">
              <label htmlFor="search">Search church or location</label>
              <input
                ref={searchRef}
                id="search"
                type="search"
                value={filters.query}
                onChange={(event) =>
                  writeUrl({ ...filters, query: event.target.value }, selectedId)
                }
                autoComplete="off"
                placeholder="Search church or location"
              />
              {searchHits.length > 0 ? (
                <ul className="search-results" aria-label="Search results">
                  {searchHits.map((incident) => (
                    <li key={incident.id}>
                      <button type="button" onClick={() => openDetail(incident.id, "globe")}>
                        {incident.properties.church_name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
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
          </div>
          {chips.length > 0 ? (
            <div className="chip-row">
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
          ) : null}
        </div>

        {view === "globe" ? <Legend /> : null}
        <ControlPanel
          open={filtersOpen}
          filters={filters}
          countries={uniqueCountries(incidents)}
          onClose={() => setFiltersOpen(false)}
          onChange={(next) => {
            const stillVisible =
              selectedId !== null &&
              filterIncidents(incidents, next).some((incident) => incident.id === selectedId);
            writeUrl(next, stillVisible ? selectedId : null);
          }}
        />
        {selected ? (
          <DetailPanel
            incident={selected}
            hasShareablePage={shareableIds.has(selected.id)}
            onClose={closeDetail}
          />
        ) : null}
        {selectedId && !selected ? (
          <p className="missing-incident" role="status">
            No published incident matches this link.
          </p>
        ) : null}
        {visible.length === 0 ? (
          <p className="empty-state">No published incidents match these filters.</p>
        ) : null}
      </section>

      {savedNotice ? <p className="snapshot-note">{savedNotice}</p> : null}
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
    chips.push({ key: "cause", label: causeLabel(filters.cause, filters.incidentType), clear: "" });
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
      <section className="hero">
        <div className="hero-copy">
          <h1>Church damage, sourced and mapped</h1>
        </div>
      </section>
    </main>
  );
}
