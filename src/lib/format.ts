import type { DatePrecision } from "./types";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatIncidentDate(isoDate: string, precision: DatePrecision): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year) {
    return isoDate;
  }
  if (precision === "year") {
    return String(year);
  }
  const monthName = MONTHS[(month ?? 1) - 1] ?? "";
  if (precision === "month") {
    return `${monthName} ${year}`;
  }
  return `${day} ${monthName} ${year}`;
}

export function formatAsOfDate(isoDate: string | null): string | null {
  if (!isoDate) {
    return null;
  }
  return formatIncidentDate(isoDate, "day");
}

export function formatLocation(parts: {
  city: string | null;
  region: string | null;
  country: string;
}): string {
  return [parts.city, parts.region, parts.country].filter(Boolean).join(", ");
}

export function currentYear(): number {
  return new Date().getUTCFullYear();
}
