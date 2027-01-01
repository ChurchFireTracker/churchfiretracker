"use client";

import { useState } from "react";

export function SourceFavicon({ url, publisher }: { url: string; publisher: string }) {
  const [failed, setFailed] = useState(false);
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    host = "";
  }

  if (!host || failed) {
    return (
      <span className="source-favicon" aria-hidden="true">
        {publisher.slice(0, 1)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="source-favicon"
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`}
      alt=""
      width={18}
      height={18}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
