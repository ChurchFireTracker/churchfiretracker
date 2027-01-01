import type {
  Cause,
  DatePrecision,
  LocationPrecision,
  Outcome,
  Severity,
  SourceType,
} from "./types";

export const CAUSE_LABELS: Record<Cause, string> = {
  confirmed_arson: "Confirmed arson",
  suspected_arson: "Suspected arson",
  accidental: "Accidental",
  undetermined: "Undetermined",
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
  confirmed_arson: "Diamond",
  suspected_arson: "Triangle",
  accidental: "Circle",
  undetermined: "Square",
};
