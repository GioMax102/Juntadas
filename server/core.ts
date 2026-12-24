export type Point = { lat: number; lon: number };
export type Place = Point & { id: string; name: string };

export function validPoint(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const { lat, lon } = value as Point;
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

type Coordinate = [number, number];
type Ring = Coordinate[];
export type Geometry = { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] };

function inRing([x, y]: Coordinate, ring: Ring): 0 | 1 | 2 {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j], [bx, by] = ring[i];
    const cross = (x - ax) * (by - ay) - (y - ay) * (bx - ax);
    if (Math.abs(cross) < 1e-12 && x >= Math.min(ax, bx) - 1e-12 && x <= Math.max(ax, bx) + 1e-12 && y >= Math.min(ay, by) - 1e-12 && y <= Math.max(ay, by) + 1e-12) return 2;
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside ? 1 : 0;
}

export function withinGeometry(point: Point, geometry: Geometry): boolean {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some(polygon => {
    if (!polygon.length) return false;
    const outer = inRing([point.lon, point.lat], polygon[0]);
    if (!outer) return false;
    if (outer === 2) return true;
    for (const hole of polygon.slice(1)) {
      const result = inRing([point.lon, point.lat], hole);
      if (result === 2) return true;
      if (result === 1) return false;
    }
    return true;
  });
}

type Cell = { time?: number | null; source_index?: number; target_index?: number };
export function rankPlaces(places: Place[], matrix: unknown, originCount: number) {
  if (!Array.isArray(matrix) || matrix.length !== originCount || matrix.some(row => !Array.isArray(row) || row.length !== places.length)) {
    throw new Error('Geoapify devolvió una matriz incompleta. Intenta de nuevo.');
  }
  let incomplete = false;
  const ranked = places.flatMap((place, target) => {
    const cells: Cell[] = matrix.map((row: Cell[]) => row[target]);
    if (cells.some((cell, source) => !cell || (cell.source_index !== undefined && cell.source_index !== source) || (cell.target_index !== undefined && cell.target_index !== target))) {
      incomplete = true;
      return [];
    }
    if (cells.some(cell => cell.time !== null && (typeof cell.time !== 'number' || !Number.isFinite(cell.time) || cell.time < 0))) {
      incomplete = true;
      return [];
    }
    if (cells.some(cell => cell.time === null)) return [];
    const times = cells.map(cell => cell.time as number);
    return [{ ...place, times, total: times.reduce((sum, time) => sum + time, 0) }];
  });
  ranked.sort((a, b) => a.total - b.total || a.id.localeCompare(b.id));
  return { places: ranked.slice(0, 5), incomplete };
}

export function routeGeometry(data: unknown): { type: 'LineString'; coordinates: Coordinate[] } {
  const feature = (data as { features?: { geometry?: { type?: string; coordinates?: unknown } }[] })?.features?.[0];
  const geometry = feature?.geometry;
  if (geometry?.type !== 'MultiLineString' || !Array.isArray(geometry.coordinates) || geometry.coordinates.length !== 1) {
    throw new Error('Geoapify no devolvió una ruta válida.');
  }
  const line = geometry.coordinates[0];
  if (!Array.isArray(line) || line.length < 2 || line.some(point => !Array.isArray(point) || point.length < 2 || !validPoint({ lon: point[0], lat: point[1] }))) {
    throw new Error('Geoapify no devolvió una ruta válida.');
  }
  return { type: 'LineString', coordinates: line.map(point => [point[0], point[1]]) };
}

export async function collectRoutes<T>(origins: Point[], signal: AbortSignal, request: (origin: Point) => Promise<T>): Promise<T[]> {
  const routes: T[] = [];
  for (const origin of origins) {
    signal.throwIfAborted();
    routes.push(await request(origin));
  }
  signal.throwIfAborted();
  return routes;
}
