import { ImageResponse } from "next/og";
import { formatIncidentDate } from "@/lib/format";
import { causeLabel, incidentTypeLabel } from "@/lib/labels";
import { readSnapshot, snapshotIncident } from "@/lib/snapshot-data";

export const dynamic = "force-static";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return readSnapshot().features.map((feature) => ({ id: feature.id }));
}

export default async function OpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const incident = snapshotIncident(id);
  const title = incident?.properties.church_name ?? "ChurchFireTracker";
  const meta = incident
    ? `${incidentTypeLabel(incident.properties.incident_type)} · ${formatIncidentDate(incident.properties.incident_date, incident.properties.date_precision)} · ${causeLabel(incident.properties.cause, incident.properties.incident_type)}`
    : "Source-backed church damage record";

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#f6f4ef",
        color: "#1c1917",
        padding: 64,
      }}
    >
      <div style={{ fontSize: 28, letterSpacing: 1 }}>ChurchFireTracker</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ fontSize: 64, lineHeight: 1.1 }}>{title}</div>
        <div style={{ fontSize: 28, color: "#57534e" }}>{meta}</div>
      </div>
      <div style={{ fontSize: 22, color: "#1f4e79" }}>A source-backed record since 2000</div>
    </div>,
    size,
  );
}
