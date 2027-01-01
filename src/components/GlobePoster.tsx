import type { ReactNode } from "react";

type Dot = {
  id: string;
  x: number;
  y: number;
  incidentType: string;
};

type Props = {
  dots: Dot[];
  faded: boolean;
  children?: ReactNode;
};

export function GlobePoster({ dots, faded, children }: Props) {
  return (
    <div className={`globe-poster${faded ? " is-faded" : ""}`}>
      <div className="globe-poster-frame">
        <picture>
          <source srcSet="/globe/poster.avif" type="image/avif" />
          <source srcSet="/globe/poster.webp" type="image/webp" />
          <img
            src="/globe/poster.webp"
            width={1920}
            height={1080}
            alt="Globe showing published church damage incidents"
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <svg
          className="globe-dots"
          viewBox="0 0 1920 1080"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {dots.map((dot) => (
            <circle key={dot.id} cx={dot.x} cy={dot.y} r="9" className={`dot-${dot.incidentType}`} />
          ))}
        </svg>
        {children}
      </div>
    </div>
  );
}

export function projectIncident(lon: number, lat: number): { x: number; y: number } | null {
  const lon0 = (-20 * Math.PI) / 180;
  const lat0 = (18 * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180;
  const phi = (lat * Math.PI) / 180;
  const cosC =
    Math.sin(lat0) * Math.sin(phi) + Math.cos(lat0) * Math.cos(phi) * Math.cos(lambda - lon0);
  if (cosC < 0) return null;
  const x = Math.cos(phi) * Math.sin(lambda - lon0);
  const y = Math.cos(lat0) * Math.sin(phi) - Math.sin(lat0) * Math.cos(phi) * Math.cos(lambda - lon0);
  const radius = 620;
  return { x: 960 + x * radius, y: 560 - y * radius };
}
