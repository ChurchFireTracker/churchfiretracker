const COUNTRY_NAMES: Record<string, string> = {
  AU: "Australia",
  BR: "Brazil",
  CA: "Canada",
  CL: "Chile",
  DE: "Germany",
  EG: "Egypt",
  FR: "France",
  GB: "United Kingdom",
  IL: "Israel",
  NZ: "New Zealand",
  US: "United States",
};

export function countryName(iso2: string): string {
  return COUNTRY_NAMES[iso2] ?? iso2;
}
