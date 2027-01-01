import { formatIncidentDate } from "@/lib/format";
import { SOURCE_TYPE_LABELS } from "@/lib/labels";
import { sourcesForField } from "@/lib/evidence";
import type { IncidentSource } from "@/lib/types";

type Props = {
  label: string;
  value: string;
  field: string;
  sources: IncidentSource[];
};

export function CitedFact({ label, value, field, sources }: Props) {
  const direct = sourcesForField(sources, field);
  const supporting =
    direct.length > 0 ? direct : field === "type" ? sourcesForField(sources, "description") : [];
  const missing = value === "Not stated in sources";

  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {value}
        {supporting.length === 0 ? (
          missing ? <span className="muted citation-gap">Not stated in sources</span> : null
        ) : (
          supporting.map((source, index) => (
            <details key={source.id} className="cite-marker">
              <summary aria-label={`Source ${index + 1} for ${label}`}>{index + 1}</summary>
              <div className="cite-card">
                <p>
                  <strong>{source.publisher}</strong>
                </p>
                <p>{source.title}</p>
                <p>
                  {SOURCE_TYPE_LABELS[source.source_type]}
                  {source.published_at
                    ? ` · ${formatIncidentDate(source.published_at, "day")}`
                    : ""}
                </p>
                <p>
                  <a href={source.url}>Live source</a>
                  {source.archive_url ? (
                    <>
                      {" · "}
                      <a href={source.archive_url}>Archived copy</a>
                    </>
                  ) : null}
                </p>
              </div>
            </details>
          ))
        )}
      </dd>
    </div>
  );
}
