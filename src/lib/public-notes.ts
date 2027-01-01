const ENUM_LABELS: Record<string, string> = {
  confirmed_criminal: "confirmed criminal act",
  suspected_criminal: "suspected criminal act",
  accidental: "accidental",
  undetermined: "undetermined",
  total_loss: "total loss",
  major_damage: "major damage",
  minor_damage: "minor damage",
  break_in_theft: "break-in / theft",
  official_statement: "official statement",
  police_fire_record: "police or fire record",
  court_document: "court document",
  date_precision: "date precision",
  location_precision: "location precision",
};

export function publicDataNotes(notes: string | null | undefined): string | null {
  if (!notes) return null;
  const trimmed = notes.trim();
  const match = trimmed.match(/^public:\s*([\s\S]+)$/i);
  const body = match?.[1]?.trim();
  if (!body) return null;
  return humanizeNoteEnums(body) || null;
}

export function humanizeNoteEnums(text: string): string {
  return text.replace(
    /\b(confirmed_criminal|suspected_criminal|accidental|undetermined|total_loss|major_damage|minor_damage|break_in_theft|official_statement|police_fire_record|court_document|date_precision|location_precision)\b/g,
    (token) => ENUM_LABELS[token] ?? token,
  );
}
