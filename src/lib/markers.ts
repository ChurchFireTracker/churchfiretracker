import type { Cause, LocationPrecision } from "./types";

const CAUSE_COLORS: Record<Cause, string> = {
  confirmed_criminal: "#9b1c1c",
  suspected_criminal: "#9a4d00",
  accidental: "#0f4c81",
  undetermined: "#3f4a56",
};

function drawShape(
  ctx: CanvasRenderingContext2D,
  cause: Cause,
  cx: number,
  cy: number,
  size: number,
) {
  ctx.beginPath();
  if (cause === "confirmed_criminal") {
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx + size, cy);
    ctx.lineTo(cx, cy + size);
    ctx.lineTo(cx - size, cy);
    ctx.closePath();
  } else if (cause === "suspected_criminal") {
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx + size, cy + size);
    ctx.lineTo(cx - size, cy + size);
    ctx.closePath();
  } else if (cause === "accidental") {
    ctx.arc(cx, cy, size, 0, Math.PI * 2);
  } else {
    ctx.rect(cx - size, cy - size, size * 2, size * 2);
  }
}

export function markerDataUrl(cause: Cause, precision: LocationPrecision): string {
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return "";
  }

  const cx = 24;
  const cy = 24;
  if (precision !== "exact") {
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = "#1b1a17";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawShape(ctx, cause, cx, cy, 12);
  ctx.fillStyle = CAUSE_COLORS[cause];
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();

  return canvas.toDataURL();
}

export function clusterDataUrl(count: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return "";
  }
  ctx.beginPath();
  ctx.arc(24, 24, 18, 0, Math.PI * 2);
  ctx.fillStyle = "#1b1a17";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#f4f1ea";
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(count), 24, 25);
  return canvas.toDataURL();
}
