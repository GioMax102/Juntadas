import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import handler from './app';
import calculate from '../api/calculate';
import geocode from '../api/geocode';
import routes from '../api/routes';

test('las funciones y el servidor local comparten validaciones de la API', async () => {
  assert.equal(calculate, handler);
  assert.equal(geocode, handler);
  assert.equal(routes, handler);
  async function call(method: string, url: string, body = '') {
    const req = Object.assign(Readable.from(body ? [body] : []), { method, url, headers: { 'content-type': 'application/json' } }) as IncomingMessage;
    let status = 0, result = '';
    const res = Object.assign(new EventEmitter(), {
      writeHead: (value: number) => { status = value; },
      end: (value: string) => { result = value; },
    }) as unknown as ServerResponse;
    await handler(req, res);
    return { status, body: JSON.parse(result) };
  }
  assert.equal((await call('GET', '/api/geocode?text=ab')).status, 400);
  const outside = await call('POST', '/api/calculate', JSON.stringify({ origins: [{ lat: 19.4326, lon: -99.1332 }, { lat: 25.6866, lon: -100.3161 }] }));
  assert.equal(outside.status, 400);
  assert.match(outside.body.error, /fuera de los municipios/);
  assert.equal((await call('POST', '/api/routes', '{')).status, 400);
});
