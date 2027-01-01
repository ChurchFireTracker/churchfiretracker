"use client";

import { useState } from "react";
import type { ChurchImage } from "@/lib/types";

export function ChurchPhoto({
  image,
  churchName,
  compact = false,
}: {
  image: ChurchImage | null | undefined;
  churchName: string;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!image || failed) return null;

  const caption =
    image.kind === "commons"
      ? `Photo: ${image.credit}${image.license ? `, ${image.license}` : ""} via Wikimedia Commons`
      : `Image: ${image.credit}`;

  return (
    <figure className={compact ? "church-photo church-photo-compact" : "church-photo"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.image_url}
        alt={compact ? "" : churchName}
        width={image.width ?? 800}
        height={image.height ?? 450}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
      {compact ? null : (
        <figcaption>
          <a href={image.source_page_url} rel="noreferrer" target="_blank">
            {caption}
          </a>
          {image.kind === "article_preview" ? (
            <span className="muted"> Preview from the cited article</span>
          ) : null}
        </figcaption>
      )}
    </figure>
  );
}
