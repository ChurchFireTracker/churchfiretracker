import type {
  Cause,
  DatePrecision,
  IncidentType,
  LocationPrecision,
  Outcome,
  Severity,
  SourceType,
} from "./types";

export const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  fire: "Fire",
  explosion: "Explosion",
  vandalism: "Vandalism",
  break_in_theft: "Break-in or theft",
};

export const SEVERITY_LABELS: Record<Severity, string> = {
  total_loss: "Total loss",
  major_damage: "Major damage",
  minor_damage: "Minor damage",
};

export const OUTCOME_LABELS: Record<Outcome, string> = {
  arrested: "Arrested",
  charged: "Charged",
  convicted: "Convicted",
  acquitted: "Acquitted",
  charges_dropped: "Charges dropped",
  no_charges: "No charges",
  unknown: "Unknown",
};

export const LOCATION_PRECISION_LABELS: Record<LocationPrecision, string> = {
  exact: "Exact location",
  approximate: "Approximate location",
  city: "City-level location",
};

export const DATE_PRECISION_LABELS: Record<DatePrecision, string> = {
  day: "Day",
  month: "Month",
  year: "Year",
};

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
  news: "News",
  official_statement: "Official statement",
  police_fire_record: "Police or fire record",
  court_document: "Court document",
};

export const SUPPORT_LABELS: Record<string, string> = {
  description: "Description",
  cause: "Cause",
  severity: "Severity",
  outcome: "Outcome",
  date: "Date",
  location: "Location",
  history: "History",
};

export const CAUSE_SHAPES: Record<Cause, string> = {
  confirmed_criminal: "Diamond",
  suspected_criminal: "Triangle",
  accidental: "Circle",
  undetermined: "Square",
};

const FIRE_CAUSE_LABELS: Record<Cause, string> = {
  confirmed_criminal: "Confirmed arson",
  suspected_criminal: "Suspected arson",
  accidental: "Accidental",
  undetermined: "Undetermined",
};

const OTHER_CAUSE_LABELS: Record<Cause, string> = {
  confirmed_criminal: "Confirmed criminal act",
  suspected_criminal: "Suspected criminal act",
  accidental: "Accidental",
  undetermined: "Undetermined",
};

const MIXED_CAUSE_LABELS: Record<Cause, string> = {
  confirmed_criminal: "Confirmed arson or criminal act",
  suspected_criminal: "Suspected arson or criminal act",
  accidental: "Accidental",
  undetermined: "Undetermined",
};

export function causeLabel(cause: Cause, incidentType?: IncidentType | "" | null): string {
  if (incidentType === "fire") {
    return FIRE_CAUSE_LABELS[cause];
  }
  if (incidentType) {
    return OTHER_CAUSE_LABELS[cause];
  }
  return MIXED_CAUSE_LABELS[cause];
}

export function incidentTypeLabel(incidentType: IncidentType): string {
  return INCIDENT_TYPE_LABELS[incidentType];
}

export function accidentalAllowed(incidentType: IncidentType): boolean {
  return incidentType === "fire" || incidentType === "explosion";
}
