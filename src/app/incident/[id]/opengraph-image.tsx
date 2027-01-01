import { readFileSync } from "node:fs";
import { join } from "node:path";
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
  const logo = readFileSync(join(process.cwd(), "public", "brand", "logo.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#07080A",
          color: "#F5F6F8",
          padding: 64,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <img src={src} width={72} height={72} alt="" />
          <div style={{ fontSize: 28 }}>ChurchFireTracker</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 60, lineHeight: 1.05 }}>{title}</div>
          <div style={{ fontSize: 28, color: "#B7BDC7" }}>{meta}</div>
        </div>
        <div style={{ fontSize: 22, color: "#FFB21A" }}>Source-backed record since 2000</div>
      </div>
    ),
    size,
  );
}
