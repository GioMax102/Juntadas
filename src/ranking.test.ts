import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankPlaces, score, type Place } from './ranking';

const place = (id: string, times: number[]): Place => ({ id, name: id, lat: 25, lon: -100, times, total: times.reduce((a, b) => a + b, 0) });

test('ordena por cada criterio usando todos los candidatos sin modificar la respuesta', () => {
  const candidates = [place('a', [10, 30]), place('b', [22, 22]), place('c', [1, 60]), place('d', [1, 61]), place('e', [1, 62]), place('f', [1, 63]), place('g', [40, 40])];
  assert.equal(rankPlaces(candidates, 'total')[0].id, 'a');
  assert.equal(rankPlaces(candidates, 'maximum')[0].id, 'b');
  assert.equal(rankPlaces(candidates, 'difference')[0].id, 'b');
  assert.equal(rankPlaces(candidates, 'difference')[1].id, 'g');
  assert.equal(score(candidates[0], 'difference'), 20);
  assert.equal(rankPlaces(candidates, 'total').length, 5);
  assert.equal(candidates.length, 7);
  assert.deepEqual(candidates.map(p => p.id), ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
});

test('resuelve empates por suma y luego por identificador', () => {
  const candidates = [place('b', [10, 10]), place('a', [10, 10]), place('c', [15, 15])];
  assert.deepEqual(rankPlaces(candidates, 'difference').map(p => p.id), ['a', 'b', 'c']);
});
