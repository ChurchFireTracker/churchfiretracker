export interface LanguageEdition {
  lang: string;
  gdeltLang: string;
  hl: string;
  gl: string;
  ceid: string;
  topics: {
    fire: string;
    arson: string;
    vandalism: string;
    explosion: string;
    theft: string;
  };
}

export const LANGUAGE_EDITIONS: LanguageEdition[] = [
  {
    lang: "en", gdeltLang: "english", hl: "en-US", gl: "US", ceid: "US:en",
    topics: {
      fire: "church fire",
      arson: "church arson",
      vandalism: "church vandalized OR church desecrated",
      explosion: "church explosion OR church bombing",
      theft: "church burglary OR church theft",
    },
  },
  {
    lang: "fr", gdeltLang: "french", hl: "fr", gl: "FR", ceid: "FR:fr",
    topics: {
      fire: "église incendie",
      arson: "église incendie criminel",
      vandalism: "église vandalisée OR église profanée",
      explosion: "église explosion OR église attentat",
      theft: "église cambriolage OR église vol",
    },
  },
  {
    lang: "es", gdeltLang: "spanish", hl: "es", gl: "ES", ceid: "ES:es",
    topics: {
      fire: "iglesia incendio",
      arson: "iglesia incendio provocado",
      vandalism: "iglesia vandalizada OR iglesia profanada",
      explosion: "iglesia explosión OR iglesia atentado",
      theft: "iglesia robo OR iglesia hurto",
    },
  },
  {
    lang: "pt", gdeltLang: "portuguese", hl: "pt-BR", gl: "BR", ceid: "BR:pt-419",
    topics: {
      fire: "igreja incêndio",
      arson: "igreja incêndio criminoso",
      vandalism: "igreja vandalizada OR igreja profanada",
      explosion: "igreja explosão OR igreja atentado",
      theft: "igreja roubo OR igreja furto",
    },
  },
  {
    lang: "de", gdeltLang: "german", hl: "de", gl: "DE", ceid: "DE:de",
    topics: {
      fire: "Kirche Brand",
      arson: "Kirche Brandstiftung",
      vandalism: "Kirche vandalisiert OR Kirche geschändet",
      explosion: "Kirche Explosion OR Kirche Anschlag",
      theft: "Kirche Einbruch OR Kirche Diebstahl",
    },
  },
  {
    lang: "it", gdeltLang: "italian", hl: "it", gl: "IT", ceid: "IT:it",
    topics: {
      fire: "chiesa incendio",
      arson: "chiesa incendio doloso",
      vandalism: "chiesa vandalizzata OR chiesa profanata",
      explosion: "chiesa esplosione OR chiesa attentato",
      theft: "chiesa furto OR chiesa rapina",
    },
  },
  {
    lang: "pl", gdeltLang: "polish", hl: "pl", gl: "PL", ceid: "PL:pl",
    topics: {
      fire: "kościół pożar",
      arson: "kościół podpalenie",
      vandalism: "kościół zdewastowany OR kościół zbezczeszczony",
      explosion: "kościół wybuch OR kościół bomba",
      theft: "kościół włamanie OR kościół kradzież",
    },
  },
  {
    lang: "nl", gdeltLang: "dutch", hl: "nl", gl: "NL", ceid: "NL:nl",
    topics: {
      fire: "kerk brand",
      arson: "kerk brandstichting",
      vandalism: "kerk vernield OR kerk ontheiligd",
      explosion: "kerk explosie OR kerk bomaanslag",
      theft: "kerk inbraak OR kerk diefstal",
    },
  },
  {
    lang: "tl", gdeltLang: "tagalog", hl: "tl", gl: "PH", ceid: "PH:tl",
    topics: {
      fire: "simbahan sunog",
      arson: "simbahan sinunog",
      vandalism: "simbahan sinira OR simbahan nilapastangan",
      explosion: "simbahan pagsabog OR simbahan bomba",
      theft: "simbahan nakawan OR simbahan pagnanakaw",
    },
  },
  {
    lang: "sw", gdeltLang: "swahili", hl: "sw", gl: "TZ", ceid: "TZ:sw",
    topics: {
      fire: "kanisa moto",
      arson: "kanisa kuchomwa",
      vandalism: "kanisa kuharibiwa",
      explosion: "kanisa mlipuko OR kanisa bomu",
      theft: "kanisa wizi OR kanisa kuibiwa",
    },
  },
  {
    lang: "ko", gdeltLang: "korean", hl: "ko", gl: "KR", ceid: "KR:ko",
    topics: {
      fire: "교회 화재",
      arson: "교회 방화",
      vandalism: "교회 훼손 OR 성당 파손",
      explosion: "교회 폭발 OR 성당 폭탄",
      theft: "교회 도난 OR 성당 절도",
    },
  },
  {
    lang: "hi", gdeltLang: "hindi", hl: "hi", gl: "IN", ceid: "IN:hi",
    topics: {
      fire: "चर्च आग OR गिरजाघर आग",
      arson: "चर्च आगजनी",
      vandalism: "चर्च तोड़फोड़ OR गिरजाघर अपवित्र",
      explosion: "चर्च विस्फोट OR गिरजाघर बम",
      theft: "चर्च चोरी OR गिरजाघर सेंधमारी",
    },
  },
];

export function gdeltQuery(edition: LanguageEdition): string {
  const terms = Object.values(edition.topics).join(" OR ");
  return `(${terms}) sourcelang:${edition.gdeltLang}`;
}

export function googleNewsUrl(edition: LanguageEdition, query: string): string {
  const q = `${query} when:1d`;
  const params = new URLSearchParams({
    q,
    hl: edition.hl,
    gl: edition.gl,
    ceid: edition.ceid,
  });
  return `https://news.google.com/rss/search?${params.toString()}`;
}
