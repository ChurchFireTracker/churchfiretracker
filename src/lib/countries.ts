const displayNames = new Intl.DisplayNames(["en"], { type: "region" });

export function countryName(iso2: string): string {
  const code = iso2.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return iso2;
  try {
    return displayNames.of(code) ?? iso2;
  } catch {
    return iso2;
  }
}
