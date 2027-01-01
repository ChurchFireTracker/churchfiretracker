import { formatIncidentDate } from "./format";
import type { IncidentFeature } from "./types";

export function citationSet(incident: IncidentFeature, updated: string | null) {
  const props = incident.properties;
  const date = formatIncidentDate(props.incident_date, props.date_precision);
  const permalink = `https://churchfiretracker.com/incident/${props.id}/`;
  const updatedText = updated ?? "date not recorded in the bundled change log";
  const title = `${props.church_name}, ${date}`;

  return {
    permalink,
    apa: `ChurchFireTracker. (${updatedText}). ${title}. https://churchfiretracker.com/incident/${props.id}/`,
    mla: `"${title}." ChurchFireTracker, ${updatedText}, ${permalink}.`,
    chicago: `ChurchFireTracker. "${title}." Last updated ${updatedText}. ${permalink}.`,
    bibtex: `@misc{churchfiretracker_${props.id},\n  title = {${title}},\n  howpublished = {\\url{${permalink}}},\n  note = {ChurchFireTracker, last updated ${updatedText}},\n  year = {${props.incident_date.slice(0, 4)}}\n}`,
  };
}
