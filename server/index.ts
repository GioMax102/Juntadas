import 'dotenv/config';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { collectRoutes, rankPlaces, routeGeometry, validPoint, withinGeometry, type Geometry, type Place, type Point } from './core';

const key = process.env.GEOAPIFY_API_KEY;
const port = Number(process.env.PORT || 3001);
let lastCall = Promise.resolve();

class ApiError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

async function geo(path: string, params: Record<string, string>, body?: unknown, signal?: AbortSignal): Promise<any> {
  if (!key) throw new ApiError('Falta configurar GEOAPIFY_API_KEY en el servidor.', 503);
  // Serialize requests to stay below Geoapify Free's per-second limit.
  const turn = lastCall.then(() => new Promise<void>(resolve => setTimeout(resolve, 250)));
  lastCall = turn;
  await turn;
  signal?.throwIfAborted();
  const url = new URL(`https://api.geoapify.com${path}`);
  for (const [name, value] of Object.entries({ ...params, apiKey: key })) url.searchParams.set(name, value);
  let response: Response;
  try {
    response = await fetch(url, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) });
  } catch {
    signal?.throwIfAborted();
    throw new ApiError('No fue posible conectar con Geoapify. Intenta de nuevo.');
  }
  if (!response.ok) throw new ApiError(response.status === 429 ? 'Se alcanzó un límite de Geoapify. Intenta más tarde.' : 'Geoapify no pudo procesar la solicitud. Revisa la clave y la cuota.');
  try { return await response.json(); } catch { throw new ApiError('Geoapify devolvió una respuesta inválida.'); }
}

let boundaries: Geometry[] | undefined;
function within(point: Point): boolean {
  if (!boundaries) {
    try {
      const data = JSON.parse(readFileSync(new URL('../data/municipios.geojson', import.meta.url), 'utf8'));
      if (data.type !== 'FeatureCollection' || data.features?.length !== 11 || data.features.some((f: any) => !['Polygon', 'MultiPolygon'].includes(f.geometry?.type))) throw new Error();
      boundaries = data.features.map((f: any) => f.geometry);
    } catch {
      throw new ApiError('No fue posible cargar los límites municipales.', 503);
    }
  }
  return boundaries!.some(geometry => withinGeometry(point, geometry));
}

async function geocode(text: string) {
  const data = await geo('/v1/geocode/search', { text, format: 'json', filter: 'countrycode:mx', bias: 'proximity:-100.3161,25.6866', lang: 'es', limit: '5' });
  if (!Array.isArray(data.results)) throw new ApiError('Geoapify devolvió direcciones inválidas.');
  return { results: data.results.filter((p: any) => validPoint(p) && typeof p.formatted === 'string').map((p: any) => ({ label: p.formatted, lat: p.lat, lon: p.lon })) };
}

async function calculate(origins: Point[]) {
  for (const [i, origin] of origins.entries()) {
    if (!within(origin)) throw new ApiError(`La ubicación ${i + 1} está fuera de los municipios admitidos.`, 400);
  }
  const lat = origins.reduce((sum, p) => sum + p.lat, 0) / origins.length;
  const lon = origins.reduce((sum, p) => sum + p.lon, 0) / origins.length;
  const data = await geo('/v2/places', {
    categories: 'catering,entertainment,leisure.park,commercial.shopping_mall,adult.nightclub',
    filter: `circle:${lon},${lat},20000`, bias: `proximity:${lon},${lat}`, limit: '20', lang: 'es',
  });
  if (!Array.isArray(data.features)) throw new ApiError('Geoapify devolvió lugares inválidos.');
  const places: Place[] = [];
  const seen = new Set<string>();
  for (const f of data.features) {
    const p = f?.properties;
    if (!p || !validPoint(p) || typeof p.place_id !== 'string' || seen.has(p.place_id)) continue;
    const name = p.name || p.address_line1;
    if (typeof name !== 'string' || !name.trim()) continue;
    seen.add(p.place_id);
    if (within(p)) places.push({ id: p.place_id, name, lat: p.lat, lon: p.lon });
  }
  if (!places.length) return { places: [], incomplete: false };
  const matrix = await geo('/v1/routematrix', {}, {
    mode: 'drive', traffic: 'approximated',
    sources: origins.map(p => ({ location: [p.lon, p.lat] })),
    targets: places.map(p => ({ location: [p.lon, p.lat] })),
  });
  return rankPlaces(places, matrix.sources_to_targets, origins.length);
}

async function routes(origins: Point[], target: Point, signal: AbortSignal) {
  for (const [i, origin] of origins.entries()) {
    if (!within(origin)) throw new ApiError(`La ubicación ${i + 1} está fuera de los municipios admitidos.`, 400);
  }
  if (!within(target)) throw new ApiError('El destino está fuera de los municipios admitidos.', 400);
  const routes = await collectRoutes(origins, signal, async origin => {
    const data = await geo('/v1/routing', {
      waypoints: `${origin.lat},${origin.lon}|${target.lat},${target.lon}`,
      mode: 'drive', traffic: 'approximated',
    }, undefined, signal);
    try { return { geometry: routeGeometry(data) }; }
    catch { throw new ApiError('Geoapify no devolvió una ruta válida para cada participante.'); }
  });
  return { routes };
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(data));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 8192) throw new ApiError('Solicitud demasiado grande.', 413);
  }
  try { return JSON.parse(raw); } catch { throw new ApiError('El cuerpo de la solicitud no es JSON válido.', 400); }
}

createServer(async (req, res) => {
  const cancellation = new AbortController();
  res.on('close', () => { if (!res.writableFinished) cancellation.abort(); });
  try {
    if (req.headers['sec-fetch-site'] === 'cross-site') throw new ApiError('Origen no permitido.', 403);
    const url = new URL(req.url || '/', 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/api/geocode') {
      const text = url.searchParams.get('text')?.trim() || '';
      if (text.length < 3 || text.length > 200) throw new ApiError('Escribe una dirección de entre 3 y 200 caracteres.', 400);
      return send(res, 200, await geocode(text));
    }
    if (req.method === 'POST' && url.pathname === '/api/routes') {
      if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) throw new ApiError('Se requiere una solicitud JSON.', 415);
      const body = await readBody(req) as { origins?: unknown; target?: unknown };
      if (!body || !Array.isArray(body.origins) || body.origins.length < 2 || body.origins.length > 10 || !body.origins.every(validPoint) || !validPoint(body.target)) {
        throw new ApiError('Se requieren entre 2 y 10 ubicaciones y un destino con coordenadas válidas.', 400);
      }
      return send(res, 200, await routes(body.origins, body.target as Point, cancellation.signal));
    }
    if (req.method === 'POST' && url.pathname === '/api/calculate') {
      if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) throw new ApiError('Se requiere una solicitud JSON.', 415);
      const body = await readBody(req) as { origins?: unknown };
      if (!body || !Array.isArray(body.origins) || body.origins.length < 2 || body.origins.length > 10 || !body.origins.every(validPoint)) {
        throw new ApiError('Agrega entre 2 y 10 ubicaciones con coordenadas válidas.', 400);
      }
      return send(res, 200, await calculate(body.origins));
    }
    send(res, 404, { error: 'Ruta no encontrada.' });
  } catch (error) {
    if (res.destroyed) return;
    const err = error instanceof ApiError ? error : new ApiError(error instanceof Error && error.message.startsWith('Geoapify devolvió una matriz') ? error.message : 'No se pudo completar la solicitud.');
    send(res, err.status, { error: err.message });
  }
}).listen(port, '127.0.0.1', () => console.log(`API disponible en http://127.0.0.1:${port}`));
