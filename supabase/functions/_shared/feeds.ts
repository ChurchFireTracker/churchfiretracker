import { GDELT_URL } from "./config.ts";
import { LANGUAGE_EDITIONS, gdeltQuery, googleNewsUrl } from "./queries.ts";

export interface FeedTask {
  kind: "gdelt" | "gnews";
  lang: string;
  query: string;
  url: string;
}

export function feedTasks(): FeedTask[] {
  const tasks: FeedTask[] = [];
  for (const edition of LANGUAGE_EDITIONS) {
    for (const query of Object.values(edition.topics)) {
      tasks.push({ kind: "gnews", lang: edition.lang, query, url: googleNewsUrl(edition, query) });
    }
  }
  for (const edition of LANGUAGE_EDITIONS) {
    const query = gdeltQuery(edition);
    const params = new URLSearchParams({
      query,
      mode: "artlist",
      format: "json",
      maxrecords: "50",
      timespan: "6h",
      sort: "datedesc",
    });
    tasks.push({ kind: "gdelt", lang: edition.lang, query, url: `${GDELT_URL}?${params}` });
  }
  return tasks;
}
