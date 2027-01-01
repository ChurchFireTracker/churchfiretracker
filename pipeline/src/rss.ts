export interface RssItem {
  title: string;
  link: string;
  publishedAt: string | null;
  snippet: string | null;
  outlet: string | null;
}

function decode(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function tag(block: string, name: string): string | null {
  const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return match ? decode(match[1] ?? "") : null;
}

export function parseRss(xml: string): RssItem[] {
  const items: RssItem[] = [];
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const block of blocks) {
    const title = tag(block, "title");
    const link = tag(block, "link");
    if (!title || !link) continue;
    const pub = tag(block, "pubDate");
    const description = tag(block, "description");
    const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i);
    items.push({
      title,
      link,
      publishedAt: pub ? new Date(pub).toISOString() : null,
      snippet: description ? description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : null,
      outlet: sourceMatch ? decode(sourceMatch[1] ?? "") : null,
    });
  }
  return items;
}
