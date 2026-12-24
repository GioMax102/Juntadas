import type { Point } from './geometry';

export type Place = Point & { id: string; name: string; times: number[]; total: number };
export type Criterion = 'total' | 'maximum' | 'difference';

export function score(place: Place, criterion: Criterion): number {
  if (criterion === 'maximum') return Math.max(...place.times);
  if (criterion === 'difference') return Math.max(...place.times) - Math.min(...place.times);
  return place.total;
}

export function rankPlaces(places: Place[], criterion: Criterion): Place[] {
  return [...places].sort((a, b) => score(a, criterion) - score(b, criterion) || a.total - b.total || a.id.localeCompare(b.id)).slice(0, 5);
}
