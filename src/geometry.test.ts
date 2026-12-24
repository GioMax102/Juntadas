import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultArea } from './geometry';

test('la envolvente visual trata resultados repetidos, alineados y polígonos', () => {
  const p = { lon: 0, lat: 0 };
  assert.equal(resultArea([p, p]).features.length, 0);
  const line = resultArea([p, { lon: 1, lat: 1 }, { lon: 2, lat: 2 }]).features[0].geometry;
  assert.deepEqual(line, { type: 'LineString', coordinates: [[0, 0], [2, 2]] });
  const polygon = resultArea([p, { lon: 0, lat: 2 }, { lon: 2, lat: 0 }, { lon: 0.5, lat: 0.5 }]).features[0].geometry;
  assert.deepEqual(polygon, { type: 'Polygon', coordinates: [[[0, 0], [2, 0], [0, 2], [0, 0]]] });
});
