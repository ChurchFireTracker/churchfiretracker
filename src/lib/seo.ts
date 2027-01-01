export function clipDescription(text: string, max = 160): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= max) return normalized;
  const cut = normalized.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = (lastSpace >= 80 ? cut.slice(0, lastSpace) : cut).trim();
  return `${base}…`;
}

export function clipMetaDescription(text: string, max = 160): string {
  let clipped = clipDescription(text, max);
  while (clipped.replace(/'/g, "&#x27;").length > max && clipped.length > 8) {
    clipped = clipDescription(clipped.slice(0, -2), Math.max(8, clipped.length - 2));
  }
  return clipped;
}

export function schemaStartDate(isoDate: string, precision: "day" | "month" | "year"): string {
  if (precision === "year") return isoDate.slice(0, 4);
  if (precision === "month") return isoDate.slice(0, 7);
  return isoDate;
}
