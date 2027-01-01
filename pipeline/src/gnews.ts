import { BROWSER_UA } from "./config.ts";
import { politeFetch } from "./http.ts";
import { isGoogleNewsUrl } from "./url.ts";

const COOKIE = "CONSENT=YES+cb; SOCS=CAI";

export async function resolveGoogleNewsUrl(
  link: string,
  fetchImpl?: typeof fetch,
): Promise<string> {
  if (!isGoogleNewsUrl(link)) return link;
  try {
    const gid = new URL(link).pathname.split("/").filter(Boolean).pop();
    if (!gid) return link;
    const article = await politeFetch(
      `https://news.google.com/rss/articles/${gid}`,
      { headers: { "User-Agent": BROWSER_UA, Cookie: COOKIE } },
      fetchImpl
        ? { minIntervalMs: 800, timeoutMs: 6000, retries: 1, fetchImpl }
        : { minIntervalMs: 800, timeoutMs: 6000, retries: 1 },
    );
    const html = await article.text();
    const sg = html.match(/data-n-a-sg="([^"]+)"/)?.[1];
    const ts = html.match(/data-n-a-ts="([^"]+)"/)?.[1];
    if (!sg || !ts) return link;

    const inner =
      `["garturlreq",[["X","X",["X","X"],null,null,1,1,"US:en",null,1,` +
      `null,null,null,null,null,0,1],"X","X",1,[1,1,1],1,1,null,0,0,null,0],` +
      `"${gid}",${ts},"${sg}"]`;
    const body = new URLSearchParams({
      "f.req": JSON.stringify([[["Fbv4je", inner, null, "generic"]]]),
    });
    const resolved = await politeFetch(
      "https://news.google.com/_/DotsSplashUi/data/batchexecute",
      {
        method: "POST",
        headers: {
          "User-Agent": BROWSER_UA,
          Cookie: COOKIE,
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        },
        body,
      },
      fetchImpl
        ? { minIntervalMs: 800, timeoutMs: 6000, retries: 1, fetchImpl }
        : { minIntervalMs: 800, timeoutMs: 6000, retries: 1 },
    );
    const raw = await resolved.text();
    const payload = raw.split("\n\n")[1];
    if (!payload) return link;
    const url = JSON.parse(JSON.parse(payload)[0][2])[1];
    return typeof url === "string" && url.startsWith("http") ? url : link;
  } catch {
    return link;
  }
}
