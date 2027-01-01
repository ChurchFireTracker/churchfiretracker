const PLACE_PATTERNS = [
  /\bin\s+([A-ZÀ-ÖØ-Ý][\p{L}'’-]+(?:\s+[A-ZÀ-ÖØ-Ý][\p{L}'’-]+){0,3})/u,
  /\bat\s+([A-ZÀ-ÖØ-Ý][\p{L}'’-]+(?:\s+[A-ZÀ-ÖØ-Ý][\p{L}'’-]+){0,3})/u,
  /\bnear\s+([A-ZÀ-ÖØ-Ý][\p{L}'’-]+(?:\s+[A-ZÀ-ÖØ-Ý][\p{L}'’-]+){0,3})/u,
  /\bà\s+([A-ZÀ-ÖØ-Ý][\p{L}'’-]+(?:\s+[A-ZÀ-ÖØ-Ý][\p{L}'’-]+){0,3})/u,
  /\ben\s+([A-ZÀ-ÖØ-Ý][\p{L}'’-]+(?:\s+[A-ZÀ-ÖØ-Ý][\p{L}'’-]+){0,3})/u,
];

const STOP_PLACES = new Set([
  "The", "A", "An", "Church", "Cathedral", "Monday", "Tuesday", "Wednesday",
  "Thursday", "Friday", "Saturday", "Sunday", "January", "February", "March",
  "April", "May", "June", "July", "August", "September", "October", "November",
  "December", "Christmas", "Easter",
]);

export function extractPlace(title: string, snippet?: string | null, fallback?: string | null): string | null {
  const text = `${title}. ${snippet ?? ""}`;
  for (const pattern of PLACE_PATTERNS) {
    const match = text.match(pattern);
    const place = match?.[1]?.trim();
    if (place && !STOP_PLACES.has(place)) return place;
  }
  if (fallback && fallback.trim()) return fallback.trim();
  return null;
}
