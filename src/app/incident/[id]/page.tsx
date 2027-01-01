import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IncidentArticle } from "@/components/IncidentArticle";
import { formatIncidentDate } from "@/lib/format";
import { lastChangeDate } from "@/lib/change-log";
import { clipMetaDescription } from "@/lib/seo";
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
  const description = clipMetaDescription(
    `${formatIncidentDate(incident.properties.incident_date, incident.properties.date_precision)}. ${incident.properties.description}`,
  );
  const image = `/incident/${id}/opengraph-image`;
  return {
    title,
    description,
    alternates: { canonical: `/incident/${id}/` },
    openGraph: {
      title,
      description,
      type: "article",
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      images: [image],
    },
  };
}

export default async function IncidentPage({ params }: Props) {
  const { id } = await params;
  const incident = snapshotIncident(id);
  if (!incident) notFound();
  return (
    <main id="main" className="page incident-page-shell">
      <IncidentArticle incident={incident} updated={lastChangeDate(incident.id)} />
    </main>
  );
}
