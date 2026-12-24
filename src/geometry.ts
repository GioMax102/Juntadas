export type Point = { lat: number; lon: number };

// La envolvente solo agrupa resultados; no representa una isócrona.
export function resultArea(points: Point[]): GeoJSON.FeatureCollection {
  const coordinates = [...new Map(points.map(({ lon, lat }) => [`${lon},${lat}`, [lon, lat] as [number, number]])).values()]
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (coordinates.length < 2) return { type: 'FeatureCollection', features: [] };
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (items: [number, number][]) => {
    const result: [number, number][] = [];
    for (const p of items) {
      while (result.length >= 2 && cross(result[result.length - 2], result[result.length - 1], p) <= 0) result.pop();
      result.push(p);
    }
    return result;
  };
  const hull = [...half(coordinates).slice(0, -1), ...half([...coordinates].reverse()).slice(0, -1)];
  const geometry: GeoJSON.Geometry = hull.length < 3
    ? { type: 'LineString', coordinates: hull }
    : { type: 'Polygon', coordinates: [[...hull, hull[0]]] };
  return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry }] };
}
