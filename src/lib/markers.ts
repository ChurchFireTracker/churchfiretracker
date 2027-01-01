import type { IncidentType, LocationPrecision, Severity } from "./types";

export const TYPE_COLORS: Record<IncidentType, string> = {
  fire: "#F26A1B",
  explosion: "#E3262B",
  vandalism: "#56B4E9",
  break_in_theft: "#3DDC97",
};

export function severityScale(severity: Severity): number {
  if (severity === "total_loss") return 1.25;
  if (severity === "major_damage") return 1;
  return 0.82;
}

function drawType(
  ctx: CanvasRenderingContext2D,
  incidentType: IncidentType,
  cx: number,
  cy: number,
  size: number,
) {
  ctx.beginPath();
  if (incidentType === "fire") {
    ctx.moveTo(cx, cy - size);
    ctx.quadraticCurveTo(cx + size, cy - size * 0.1, cx, cy + size);
    ctx.quadraticCurveTo(cx - size, cy - size * 0.1, cx, cy - size);
  } else if (incidentType === "explosion") {
    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI / 4) * i - Math.PI / 2;
      const radius = i % 2 === 0 ? size : size * 0.45;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  } else if (incidentType === "vandalism") {
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx + size, cy);
    ctx.lineTo(cx, cy + size);
    ctx.lineTo(cx - size, cy);
    ctx.closePath();
  } else {
    ctx.rect(cx - size, cy - size, size * 2, size * 2);
  }
}

const markerCache = new Map<string, string>();

export function markerCacheKey(
  incidentType: IncidentType,
  precision: LocationPrecision,
  severity: Severity,
): string {
  return `${incidentType}:${precision}:${severity}`;
}

export function markerDataUrl(
  incidentType: IncidentType,
  precision: LocationPrecision,
  severity: Severity,
): string {
  const key = markerCacheKey(incidentType, precision, severity);
  const cached = markerCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const cx = 32;
  const cy = 32;
  const size = 8.5 * severityScale(severity);
  const color = TYPE_COLORS[incidentType];

  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20);
  glow.addColorStop(0, color);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (precision !== "exact") {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.setLineDash([3, 2.5]);
    ctx.strokeStyle = "#F5F6F8";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawType(ctx, incidentType, cx, cy, size);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  const url = canvas.toDataURL();
  markerCache.set(key, url);
  return url;
}
