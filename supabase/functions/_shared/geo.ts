export function parsePoint(location: unknown): { lat: number; lon: number } | null {
  if (!location) return null;
  if (typeof location === "object" && location !== null && "coordinates" in location) {
    const coords = (location as { coordinates: number[] }).coordinates;
    if (coords?.length >= 2) return { lon: coords[0]!, lat: coords[1]! };
  }
  if (typeof location === "string") {
    // PostgREST returns PostGIS geography/geometry as hexadecimal EWKB.
    if (/^[0-9a-f]+$/i.test(location) && location.length % 2 === 0 && location.length >= 42) {
      const bytes = new Uint8Array(location.length / 2);
      for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(location.slice(i * 2, i * 2 + 2), 16);
      const view = new DataView(bytes.buffer);
      const little = bytes[0] === 1;
      const type = view.getUint32(1, little);
      if ((type & 0xff) !== 1) return null;
      let offset = 5;
      if (type & 0x20000000) offset += 4;
      if (bytes.length < offset + 16) return null;
      const lon = view.getFloat64(offset, little);
      const lat = view.getFloat64(offset + 8, little);
      return Number.isFinite(lon) && Number.isFinite(lat) ? { lon, lat } : null;
    }
    const match = location.match(/POINT\(([-\d.]+) ([-\d.]+)\)/);
    if (match) return { lon: Number(match[1]), lat: Number(match[2]) };
  }
  return null;
}
