import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IncidentArticle } from "@/components/IncidentArticle";
import { formatIncidentDate } from "@/lib/format";
import { lastChangeDate } from "@/lib/change-log";
import { readSnapshot, snapshotIncident } from "@/lib/snapshot-data";

type Props = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return readSnapshot().features.map((feature) => ({ id: feature.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const incident = snapshotIncident(id);
  if (!incident) return { title: "Incident" };
  const title = incident.properties.church_name;
  const description = `${formatIncidentDate(incident.properties.incident_date, incident.properties.date_precision)}. ${incident.properties.description}`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
  };
}

export default async function IncidentPage({ params }: Props) {
  const { id } = await params;
  const incident = snapshotIncident(id);
  if (!incident) notFound();
  return (
    <main id="main" className="page">
      <IncidentArticle incident={incident} updated={lastChangeDate(incident.id)} />
    </main>
  );
}
