import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { collectRoutes, rankPlaces, routeGeometry, validPoint, withinGeometry } from './core';

const places = [
  { id: 'a', name: 'A', lat: 25.7, lon: -100.3 },
  { id: 'b', name: 'B', lat: 25.8, lon: -100.2 },
];
test('valida coordenadas y geometrías, incluidos huecos y fronteras', () => {
  assert.equal(validPoint({ lat: 25.7, lon: -100.3 }), true);
  assert.equal(validPoint({ lat: NaN, lon: 10 }), false);
  assert.equal(validPoint({ lat: 91, lon: 10 }), false);
  const polygon = { type: 'Polygon' as const, coordinates: [
    [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
    [[2, 2], [4, 2], [4, 4], [2, 4], [2, 2]],
  ] as [number, number][][] };
  assert.equal(withinGeometry({ lon: 1, lat: 1 }, polygon), true);
  assert.equal(withinGeometry({ lon: 3, lat: 3 }, polygon), false);
  assert.equal(withinGeometry({ lon: 2, lat: 3 }, polygon), true);
  assert.equal(withinGeometry({ lon: 0, lat: 3 }, polygon), true);
  assert.equal(withinGeometry({ lon: 11, lat: 3 }, polygon), false);
  assert.equal(withinGeometry({ lon: 1, lat: 1 }, { type: 'MultiPolygon', coordinates: [polygon.coordinates] }), true);
});

test('ordena por suma y conserva tiempos de cada origen', () => {
  const result = rankPlaces(places, [[{ time: 10 }, { time: 22 }], [{ time: 30 }, { time: 22 }]], 2);
  assert.deepEqual(result.places.map(p => [p.id, p.times, p.total]), [['a', [10, 30], 40], ['b', [22, 22], 44]]);
  assert.equal(result.incomplete, false);
});

test('conserva todos los candidatos válidos para comparar los tres criterios', () => {
  const many = Array.from({ length: 7 }, (_, i) => ({ id: String(i), name: String(i), lat: 25.7, lon: -100.3 }));
  const result = rankPlaces(many, [many.map((_, i) => ({ time: i + 1 })), many.map((_, i) => ({ time: 10 - i }))], 2);
  assert.equal(result.places.length, 7);
});

test('distingue rutas inexistentes, celdas inválidas y matriz truncada', () => {
  assert.deepEqual(rankPlaces(places, [[{ time: null }, { time: 2 }], [{ time: 1 }, { time: 3 }]], 2).places.map(p => p.id), ['b']);
  assert.equal(rankPlaces(places, [[{ time: null }, { time: 2 }], [{}, { time: 3 }]], 2).incomplete, true);
  assert.throws(() => rankPlaces(places, [[{ time: 2 }]], 2), /matriz incompleta/);
});

test('aplica los límites municipales incluidos', () => {
  const data = JSON.parse(readFileSync(new URL('../data/municipios.geojson', import.meta.url), 'utf8'));
  const contains = (point: { lat: number; lon: number }) => data.features.some((f: any) => withinGeometry(point, f.geometry));
  assert.equal(data.features.length, 11);
  assert.equal(contains({ lat: 25.6866, lon: -100.3161 }), true);
  assert.equal(contains({ lat: 19.4326, lon: -99.1332 }), false);
});

test('extrae una única ruta de Geoapify sin fabricar segmentos', () => {
  const feature = (coordinates: unknown) => ({ features: [{ geometry: { type: 'MultiLineString', coordinates } }] });
  assert.deepEqual(routeGeometry(feature([[[-100.3, 25.7], [-100.2, 25.8]]])), { type: 'LineString', coordinates: [[-100.3, 25.7], [-100.2, 25.8]] });
  assert.throws(() => routeGeometry(feature([])), /ruta válida/);
  assert.throws(() => routeGeometry(feature([[[-100.3, 25.7]], [[-100.2, 25.8]]])), /ruta válida/);
  assert.throws(() => routeGeometry(feature([[[-100.3, 25.7], [-100.2, null]]])), /ruta válida/);
  assert.throws(() => routeGeometry({ features: [] }), /ruta válida/);
});

test('cancelar rutas impide solicitar los orígenes restantes', async () => {
  const controller = new AbortController();
  const called: number[] = [];
  await assert.rejects(collectRoutes(places, controller.signal, async point => {
    called.push(point.lat);
    controller.abort();
    return point;
  }), { name: 'AbortError' });
  assert.deepEqual(called, [places[0].lat]);
});
