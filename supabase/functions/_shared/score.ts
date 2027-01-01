import { RELEVANCE_KEEP_MIN } from "./config.ts";

export type IncidentType = "fire" | "explosion" | "vandalism" | "break_in_theft";

export interface ScoreInput {
  title: string;
  snippet?: string | null;
  language?: string | null;
}

export interface ScoreResult {
  score: number;
  keep: boolean;
  dropReason: string | null;
  detectedIncidentType: IncidentType | null;
}

const CHURCH_TERMS = [
  "church", "cathedral", "chapel", "basilica", "parish", "abbey", "minster",
  "kirche", "kathedrale", "kapelle", "dom ",
  "église", "eglise", "cathédrale", "cathedrale", "chapelle",
  "iglesia", "catedral", "capilla",
  "igreja", "catedral", "capela",
  "chiesa", "cattedrale", "cappella",
  "kościół", "kosciol", "katedra", "kaplica",
  "kerk", "kathedraal", "kapel",
  "simbahan", "katedral",
  "kanisa",
  "교회", "성당",
  "चर्च", "गिरजाघर", "गिरजा",
];

const FIRE_TERMS = [
  "fire", "blaze", "burned", "burnt", "burning", "arson", "inferno",
  "incendie", "brûlé", "brule", "feu",
  "incendio", "quemad", "fuego",
  "incêndio", "incendio", "queimad",
  "brand", "feuer", "angezündet",
  "incendio", "fuoco", "rogo",
  "pożar", "pozar", "podpal",
  "brand", "vuur",
  "sunog",
  "moto",
  "화재", "불",
  "आग", "अग्नि",
];

const EXPLOSION_TERMS = [
  "explosion", "explode", "bombing", "bomb blast", "ied", "blast",
  "attentat", "bombe",
  "explosión", "explosion", "atentado",
  "explosão", "explosao",
  "explosion", "bombe",
  "esplosione", "bomba",
  "wybuch", "bomba",
  "explosie", "bom",
  "pagsabog",
  "mlipuko",
  "폭발", "폭탄",
  "विस्फोट", "बम",
];

const VANDALISM_TERMS = [
  "vandal", "desecrat", "defaced", "smashed", "graffiti", "destroyed statue",
  "vandalisme", "dégrad", "degrad", "profan",
  "vandalismo", "profan",
  "vandalismo", "pichação",
  "vandalismus", "schänd", "beschädigt",
  "vandalismo", "sfregiat",
  "wandal", "zbezczesz",
  "vandalisme", "vernield",
  "paninira",
  "uharibifu",
  "훼손", "파손",
  "तोड़फोड़", "अपवित्र",
];

const THEFT_TERMS = [
  "burglar", "break-in", "break in", "stolen", "theft", "robbery", "looted",
  "cambriol", "vol ",
  "robo", "hurto", "allanamiento",
  "roubo", "furto", "arromb",
  "einbruch", "diebstahl", "gestohlen",
  "furto", "rapina", "scippo",
  "włamanie", "wlamanie", "kradzież", "kradziez",
  "inbraak", "diefstal", "gestolen",
  "nakaw", "pagnanakaw",
  "wizi", "wizi",
  "도난", "절도", "침입",
  "चोरी", "सेंधमारी",
];

const DAMAGE_TERMS = [
  "damage", "damaged", "destroyed", "burned", "burnt", "collapsed", "gutted",
  "ruins", "roof", "altar", "window", "statue",
  "détruit", "detruit", "endommag",
  "destru", "dañad", "danad",
  "destru", "danific",
  "zerstört", "beschädigt",
  "distrutt", "dannegg",
  "zniszcz", "uszkodz",
  "verwoest", "beschadig",
];

const NOISE_PATTERNS: Array<{ reason: string; re: RegExp }> = [
  { reason: "metaphor", re: /\b(dumpster fire|trial by fire|baptism of fire|fire sale|on fire with|set the (world|league|charts) on fire)\b/i },
  { reason: "sports", re: /\b(fc |cf |united|rovers|athletic|premier league|nba|nfl|mlb|fifa|goalkeeper|striker)\b/i },
  { reason: "surname", re: /\b(mr|mrs|ms|dr)\.?\s+church\b/i },
  { reason: "surname", re: /\bchurchill\b/i },
  { reason: "threat_only", re: /\b(bomb threat|threatened to (burn|bomb)|death threat)\b/i },
  { reason: "no_damage", re: /\b(no fire found|no damage|undamaged|false alarm)\b/i },
  { reason: "rebuild_only", re: /\b(reopens? after|fundraiser after|rebuild(ing)? after|opens after)\b/i },
  { reason: "church_as_helper", re: /\bchurch collects\b|\bchurch holds\b|\bparish launches fundraiser\b/i },
];

function haystack(input: ScoreInput): string {
  return `${input.title} ${input.snippet ?? ""}`.toLowerCase();
}

function hasAny(text: string, terms: string[], wholeWord = false): boolean {
  return terms.some((term) => {
    const needle = term.toLowerCase().trim();
    if (!needle) return false;
    if (wholeWord || needle.length <= 3) {
      const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?:$|[^\\p{L}\\p{N}])`, "iu").test(text);
    }
    return text.includes(needle);
  });
}

function detectType(text: string): IncidentType | null {
  if (hasAny(text, FIRE_TERMS)) return "fire";
  if (hasAny(text, EXPLOSION_TERMS)) return "explosion";
  if (hasAny(text, VANDALISM_TERMS)) return "vandalism";
  if (hasAny(text, THEFT_TERMS)) return "break_in_theft";
  return null;
}

export function scoreCandidate(input: ScoreInput): ScoreResult {
  const text = haystack(input);
  for (const noise of NOISE_PATTERNS) {
    if (noise.re.test(text)) {
      if (noise.reason === "threat_only" && hasAny(text, DAMAGE_TERMS) && hasAny(text, FIRE_TERMS.concat(EXPLOSION_TERMS))) {
        continue;
      }
      return { score: 0, keep: false, dropReason: noise.reason, detectedIncidentType: null };
    }
  }

  const church = hasAny(text, CHURCH_TERMS, true);
  const type = detectType(text);
  const damage = hasAny(text, DAMAGE_TERMS);
  let score = 0;
  if (church) score += 0.28;
  if (type) score += 0.38;
  if (damage) score += 0.22;
  if (/\b(police|firefighters?|pompiers|feuerwehr|bomberos)\b/i.test(text)) score += 0.08;
  if (!church) score -= 0.2;
  score = Math.max(0, Math.min(1, Number(score.toFixed(3))));

  if (!church || !type) {
    return { score, keep: false, dropReason: !church ? "no_church" : "no_incident", detectedIncidentType: type };
  }
  if (type === "break_in_theft" && !damage) {
    return { score, keep: false, dropReason: "theft_without_damage", detectedIncidentType: type };
  }
  return {
    score,
    keep: score >= RELEVANCE_KEEP_MIN,
    dropReason: score >= RELEVANCE_KEEP_MIN ? null : "low_score",
    detectedIncidentType: type,
  };
}
