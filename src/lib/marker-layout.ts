export type LonLat = {
  id: string;
  lon: number;
  lat: number;
};

export type ScreenPoint = {
  x: number;
  y: number;
};

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function overlapKey(lon: number, lat: number, precision = 3): string {
  return `${lon.toFixed(precision)},${lat.toFixed(precision)}`;
}

export function groupByOverlap<T extends LonLat>(items: T[], precision = 3): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = overlapKey(item.lon, item.lat, precision);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.values()].map((group) => [...group].sort((a, b) => a.id.localeCompare(b.id)));
}

export function fanSpacingPx(cameraHeightMeters: number): number {
  if (cameraHeightMeters < 160_000) return 0;
  if (cameraHeightMeters < 700_000) return 11;
  if (cameraHeightMeters < 3_000_000) return 13;
  return 15;
}

export function spiralOffset(index: number, count: number, spacingPx: number): ScreenPoint {
  if (count <= 1 || spacingPx <= 0) return { x: 0, y: 0 };
  const radius = spacingPx * Math.sqrt(index + 0.55);
  const angle = index * GOLDEN_ANGLE;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
  };
}

export function nearestMarkerId(
  point: ScreenPoint,
  markers: Array<{ id: string; x: number; y: number; visible: boolean }>,
  radiusPx: number,
): string | null {
  let bestId: string | null = null;
  let bestDist = radiusPx;
  for (const marker of markers) {
    if (!marker.visible) continue;
    const dist = Math.hypot(marker.x - point.x, marker.y - point.y);
    if (dist <= bestDist) {
      bestDist = dist;
      bestId = marker.id;
    }
  }
  return bestId;
}
