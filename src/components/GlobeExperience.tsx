"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DetailPanel } from "./DetailPanel";
import { FilterBar } from "./FilterBar";
import { IncidentList } from "./IncidentList";
import { Legend } from "./Legend";
import {
  defaultFilters,
  filterIncidents,
  filtersFromSearchParams,
  filtersToSearchParams,
  uniqueCountries,
} from "@/lib/filters";
import { loadIncidents } from "@/lib/load-incidents";
import type { DataOrigin, Filters, IncidentFeature } from "@/lib/types";

const CesiumGlobe = dynamic(() => import("./CesiumGlobe").then((mod) => mod.CesiumGlobe), {
  ssr: false,
  loading: () => <p className="status-chip">Loading globe…</p>,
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

  const filters = useMemo(
    () => filtersFromSearchParams(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );
  const selectedId = searchParams.get("incident");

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
  const selected = visible.find((item) => item.id === selectedId) ?? null;
  const countries = useMemo(() => uniqueCountries(incidents), [incidents]);

  const writeUrl = useCallback(
    (nextFilters: Filters, incidentId: string | null) => {
      const params = filtersToSearchParams(nextFilters, incidentId);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && selectedId) {
        writeUrl(filters, null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filters, selectedId, writeUrl]);

  return (
    <main id="main" className="globe-shell">
      {origin === "snapshot" && ready ? (
        <p className="banner">
          Showing the published snapshot bundled with this site. Live updates appear when the public
          database is reachable.
        </p>
      ) : null}
      {error ? <p className="banner">{error}</p> : null}
      <FilterBar
        filters={filters}
        countries={countries}
        resultCount={visible.length}
        totalCount={incidents.length}
        open={filtersOpen}
        onToggle={() => setFiltersOpen((value) => !value)}
        onChange={(next) => {
          const stillVisible =
            selectedId !== null &&
            filterIncidents(incidents, next).some((incident) => incident.id === selectedId);
          writeUrl(next, stillVisible ? selectedId : null);
        }}
      />
      <div className={`globe-stage${selected ? " detail-open" : ""}`}>
        <p className="status-chip" aria-live="polite">
          {ready ? `${visible.length} published incidents` : "Loading incidents…"}
        </p>
        <CesiumGlobe
          incidents={visible}
          selectedId={selected?.id ?? null}
          onSelect={(id) => writeUrl(filters, id)}
        />
        <Legend />
        <IncidentList incidents={visible} onSelect={(id) => writeUrl(filters, id)} />
        {selected ? (
          <DetailPanel incident={selected} onClose={() => writeUrl(filters, null)} />
        ) : null}
      </div>
    </main>
  );
}

export function GlobeFallback() {
  return (
    <main id="main" className="page">
      <p>Loading the incident globe…</p>
    </main>
  );
}

export { defaultFilters };
