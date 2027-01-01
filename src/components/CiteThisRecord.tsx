"use client";

import { useState } from "react";
import { citationSet } from "@/lib/citations";
import type { IncidentFeature } from "@/lib/types";

export function CiteThisRecord({
  incident,
  updated,
}: {
  incident: IncidentFeature;
  updated: string | null;
}) {
  const citations = citationSet(incident, updated);
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(label);
  }

  return (
    <section className="cite-block" aria-labelledby="cite-heading">
      <h2 id="cite-heading">Cite this record</h2>
      <p>
        Permalink: <a href={citations.permalink}>{citations.permalink}</a>
      </p>
      <p>Last updated: {updated ?? "not recorded in the bundled change log"}</p>
      {(
        [
          ["APA", citations.apa],
          ["MLA", citations.mla],
          ["Chicago", citations.chicago],
          ["BibTeX", citations.bibtex],
        ] as const
      ).map(([label, value]) => (
        <div key={label} className="cite-format">
          <div className="chip-row">
            <h3>{label}</h3>
            <button type="button" className="icon-button" onClick={() => copy(label, value)}>
              Copy {label}
            </button>
          </div>
          <pre>{value}</pre>
        </div>
      ))}
      <p className="muted" aria-live="polite">
        {copied ? `${copied} citation copied.` : ""}
      </p>
    </section>
  );
}
