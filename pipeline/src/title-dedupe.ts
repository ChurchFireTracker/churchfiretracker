export {
  TITLE_SYNDICATION_JACCARD,
  TITLE_SYNDICATION_WINDOW_DAYS,
  isSyndicationDuplicate,
  normalizeTitle,
  normalizedTitleTokens,
  storedNormalizedTitle,
  syndicationWindowStart,
  withNormalizedTitle,
} from "../../supabase/functions/_shared/title-dedupe.ts";
