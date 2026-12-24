import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { resultArea, type Point } from './geometry';
import { rankPlaces, score, type Criterion, type Place } from './ranking';

type Origin = Point & { label: string };
type SearchResult = Point & { label: string };
type Route = { geometry: GeoJSON.LineString };
type Theme = 'night' | 'light';
const colors = ['#d4382a', '#245bb0', '#24765c', '#ac3f76', '#a96700', '#7c55a4', '#126d83', '#9c572f', '#628335', '#9a4560'];
const mapKey = import.meta.env.VITE_GEOAPIFY_API_KEY as string | undefined;
const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;
const criteria: { value: Criterion; title: string; description: string; metric: string }[] = [
  { value: 'total', title: 'Menor tiempo total', description: 'Minimiza la suma de los trayectos.', metric: 'tiempo total' },
  { value: 'maximum', title: 'Menor tiempo máximo', description: 'Minimiza el trayecto más largo.', metric: 'trayecto más largo' },
  { value: 'difference', title: 'Tiempos más parecidos', description: 'Minimiza la diferencia entre el trayecto más largo y el más corto.', metric: 'diferencia' },
];

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'No se pudo completar la solicitud.');
  return body as T;
}

function MapView({ origins, places, routes, selected, theme, onAdd, onSelect }: {
  origins: Origin[]; places: Place[]; selected: string | null;
  routes: Route[]; theme: Theme;
  onAdd: (point: Point) => void; onSelect: (id: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const mapTheme = useRef<Theme>(theme);
  const onAddRef = useRef(onAdd);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  onAddRef.current = onAdd;

  useEffect(() => {
    if (!container.current || !mapKey) return;
    const instance = new maplibregl.Map({
      container: container.current,
      style: `https://maps.geoapify.com/v1/styles/${mapTheme.current === 'light' ? 'osm-bright' : 'dark-matter'}/style.json?apiKey=${encodeURIComponent(mapKey)}`,
      center: [-100.31, 25.69], zoom: 9.4,
    });
    map.current = instance;
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    instance.on('click', (event) => onAddRef.current({ lat: event.lngLat.lat, lon: event.lngLat.lng }));
    instance.on('error', () => setMapError(true));
    instance.on('style.load', () => {
      instance.addSource('result-area', { type: 'geojson', data: resultArea([]) });
      instance.addLayer({ id: 'area-fill', type: 'fill', source: 'result-area', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#d4382a', 'fill-opacity': 0.13 } });
      instance.addLayer({ id: 'area-line', type: 'line', source: 'result-area', paint: { 'line-color': '#d4382a', 'line-opacity': 0.85, 'line-width': 2, 'line-dasharray': [2, 2] } });
      instance.addSource('routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      instance.addLayer({ id: 'routes-outline', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fffdf5', 'line-width': 7, 'line-opacity': 0.85 } });
      instance.addLayer({ id: 'routes', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-opacity': 0.9 } });
      setReady(true);
    });
    return () => { instance.remove(); map.current = null; setReady(false); };
  }, []);

  useEffect(() => {
    if (!map.current || !mapKey || mapTheme.current === theme) return;
    mapTheme.current = theme;
    setReady(false);
    setMapError(false);
    const style = theme === 'light' ? 'osm-bright' : 'dark-matter';
    map.current.setStyle(`https://maps.geoapify.com/v1/styles/${style}/style.json?apiKey=${encodeURIComponent(mapKey)}`, { diff: false });
  }, [theme]);

  useEffect(() => {
    if (!map.current || !ready) return;
    const instance = map.current;
    (instance.getSource('result-area') as maplibregl.GeoJSONSource).setData(resultArea(places));
    const markers: maplibregl.Marker[] = [];
    origins.forEach((origin, index) => {
      const el = document.createElement('div');
      el.className = 'origin-marker';
      el.style.setProperty('--marker-color', colors[index % colors.length]);
      el.textContent = String(index + 1);
      el.setAttribute('aria-label', `Origen ${index + 1}: ${origin.label}`);
      el.addEventListener('click', (event) => event.stopPropagation());
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([origin.lon, origin.lat]).addTo(instance));
    });
    places.forEach((place, index) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `place-marker${selected === place.id ? ' is-selected' : ''}`;
      el.textContent = String(index + 1);
      el.setAttribute('aria-label', `Ver opción ${index + 1}: ${place.name}`);
      el.addEventListener('click', (event) => { event.stopPropagation(); onSelect(place.id); });
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([place.lon, place.lat]).addTo(instance));
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [origins, places, selected, onSelect, ready]);

  useEffect(() => {
    if (!map.current || !ready) return;
    (map.current.getSource('routes') as maplibregl.GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: routes.map((route, index) => ({ type: 'Feature', properties: { color: colors[index % colors.length] }, geometry: route.geometry })),
    });
  }, [routes, ready]);

  useEffect(() => {
    if (!map.current || !ready || places.length === 0) return;
    const bounds = new maplibregl.LngLatBounds();
    [...origins, ...places].forEach((point) => bounds.extend([point.lon, point.lat]));
    map.current.fitBounds(bounds, { padding: 65, maxZoom: 13, duration: 0 });
  }, [places, ready]);

  return <div className="map-wrap">
    <div className="map" ref={container} aria-label="Mapa de ubicaciones y resultados" />
    {!mapKey && <div className="map-error">Configura la clave de mapa de Geoapify para visualizar el mapa.</div>}
    {mapKey && mapError && <div className="map-notice">No se pudieron cargar algunos datos del mapa. Revisa la conexión o la clave.</div>}
    <div className="map-hint"><span>✳</span> Haz clic en el mapa para agregar un origen</div>
    <div className="map-caption">Área visual de resultados · No es una isócrona</div>
  </div>;
}

export default function App() {
  const [theme, setTheme] = useState<Theme>('light');
  const [origins, setOrigins] = useState<Origin[]>([]);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [candidates, setCandidates] = useState<Place[]>([]);
  const [criterion, setCriterion] = useState<Criterion>('total');
  const places = useMemo(() => rankPlaces(candidates, criterion), [candidates, criterion]);
  const selectedCriterion = criteria.find((item) => item.value === criterion)!;
  const [selected, setSelected] = useState<string | null>(null);
  const [incomplete, setIncomplete] = useState(false);
  const [error, setError] = useState('');
  const [searchMessage, setSearchMessage] = useState('');
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [routeError, setRouteError] = useState('');
  const revision = useRef(0);
  const searchRevision = useRef(0);
  const routeRevision = useRef(0);
  const routeRequest = useRef<AbortController | null>(null);

  const clearRoutes = useCallback(() => {
    routeRevision.current += 1;
    routeRequest.current?.abort();
    routeRequest.current = null;
    setRoutes([]); setLoadingRoutes(false); setRouteError('');
  }, []);
  useEffect(() => () => { routeRevision.current += 1; routeRequest.current?.abort(); }, []);

  const changeOrigins = (update: (current: Origin[]) => Origin[]) => {
    revision.current += 1;
    clearRoutes();
    setOrigins(update);
    setCandidates([]); setSelected(null); setIncomplete(false); setError(''); setCalculating(false);
  };
  const addPoint = useCallback((point: Point) => {
    if (origins.length >= 10) { setError('Puedes agregar hasta 10 orígenes.'); return; }
    changeOrigins((current) => [...current, { ...point, label: `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}` }]);
  }, [origins.length]);
  const selectPlace = useCallback((id: string) => {
    if (id !== selected) { clearRoutes(); setSelected(id); }
  }, [clearRoutes, selected]);

  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    const currentSearch = ++searchRevision.current;
    setSearching(true); setMatches([]); setSearchMessage('');
    try {
      const response = await request<{ results: SearchResult[] }>(`/api/geocode?text=${encodeURIComponent(query.trim())}`);
      if (searchRevision.current !== currentSearch) return;
      setMatches(response.results);
      if (!response.results.length) setSearchMessage('No encontramos direcciones. Intenta con más detalles.');
    } catch (err) { if (searchRevision.current === currentSearch) setSearchMessage(err instanceof Error ? err.message : 'No se pudo buscar la dirección.'); }
    finally { setSearching(false); }
  }

  async function calculate() {
    if (origins.length < 2) return;
    const currentRevision = ++revision.current;
    clearRoutes();
    setCalculating(true); setError(''); setCandidates([]); setSelected(null); setIncomplete(false);
    try {
      const response = await request<{ places: Place[]; incomplete: boolean }>('/api/calculate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origins: origins.map(({ lat, lon }) => ({ lat, lon })) }),
      });
      if (revision.current !== currentRevision) return;
      setCandidates(response.places); setIncomplete(response.incomplete); setSelected(rankPlaces(response.places, criterion)[0]?.id ?? null);
      if (!response.places.length) setError('No encontramos lugares disponibles para todas las ubicaciones.');
    } catch (err) {
      if (revision.current === currentRevision) setError(err instanceof Error ? err.message : 'No se pudo calcular el encuentro.');
    } finally { if (revision.current === currentRevision) setCalculating(false); }
  }

  function changeCriterion(value: Criterion) {
    clearRoutes();
    setCriterion(value);
    setSelected(rankPlaces(candidates, value)[0]?.id ?? null);
  }

  async function showRoutes() {
    const place = places.find((item) => item.id === selected);
    if (!place) return;
    routeRequest.current?.abort();
    const controller = new AbortController();
    routeRequest.current = controller;
    const currentRevision = ++routeRevision.current;
    setLoadingRoutes(true); setRouteError(''); setRoutes([]);
    try {
      const response = await request<{ routes: Route[] }>('/api/routes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ origins: origins.map(({ lat, lon }) => ({ lat, lon })), target: { lat: place.lat, lon: place.lon } }),
      });
      if (routeRevision.current === currentRevision) setRoutes(response.routes);
    } catch (err) {
      if (routeRevision.current === currentRevision) setRouteError(err instanceof Error ? err.message : 'No se pudieron mostrar las rutas.');
    } finally {
      if (routeRevision.current === currentRevision) { setLoadingRoutes(false); routeRequest.current = null; }
    }
  }

  return <div className="app-shell" data-theme={theme}>
    <header className="topbar">
      <div className="brand"><span className="brand-icon" aria-hidden="true">✳</span><span>juntadas<span className="brand-dot">.</span></span></div>
      <div className="top-actions">
        <div className="top-label"><span className="status-dot" /> Área metropolitana de Monterrey</div>
        <button className="theme-toggle" type="button" onClick={() => setTheme(theme === 'night' ? 'light' : 'night')} aria-label={theme === 'night' ? 'Cambiar a modo claro' : 'Cambiar a modo nocturno'}>
          <span aria-hidden="true">{theme === 'night' ? '☀' : '☾'}</span> {theme === 'night' ? 'Modo claro' : 'Modo nocturno'}
        </button>
      </div>
    </header>
    <main className="layout">
      <section className="panel" aria-labelledby="title">
        <div className="intro"><div className="eyebrow"><span /> MENOS TRAYECTO, MÁS ENCUENTRO</div><h1 id="title">Un buen punto<br /><em>para todos.</em></h1><p>Encuentra lugares para reunirse, tomando en cuenta el camino de cada quien.</p><span className="intro-stamp" aria-hidden="true">✳</span></div>
        <div className="section-heading"><div><span className="step">01</span><h2>¿De dónde salen?</h2></div><span className="count">{origins.length} {origins.length === 1 ? 'origen' : 'orígenes'}</span></div>
        <p className="helper">Agrega de dos a diez ubicaciones en el mapa o busca una dirección.</p>
        <form className="search-form" onSubmit={search}>
          <label className="sr-only" htmlFor="address">Buscar dirección</label><span aria-hidden="true" className="search-icon">⌕</span>
          <input id="address" value={query} onChange={(event) => { searchRevision.current += 1; setQuery(event.target.value); setMatches([]); setSearchMessage(''); }} placeholder="Busca una dirección" />
          <button type="submit" disabled={searching || !query.trim()}>{searching ? 'Buscando…' : 'Buscar'}</button>
        </form>
        {searchMessage && <p className="inline-message" role="status">{searchMessage}</p>}
        {matches.length > 0 && <ul className="matches" aria-label="Direcciones encontradas">{matches.map((match, index) => <li key={`${match.lat}-${match.lon}-${index}`}><button type="button" disabled={origins.length >= 10} onClick={() => { changeOrigins((current) => [...current, match]); setMatches([]); setQuery(''); }}>{match.label}<span>Agregar +</span></button></li>)}</ul>}
        <ol className="origin-list">{origins.map((origin, index) => <li key={`${origin.lat}-${origin.lon}-${index}`}><span className="origin-number" style={{ '--marker-color': colors[index % colors.length] } as React.CSSProperties}>{index + 1}</span><div><strong>Origen {index + 1}</strong><span>{origin.label}</span></div><button className="remove" aria-label={`Quitar origen ${index + 1}`} onClick={() => changeOrigins((current) => current.filter((_, i) => i !== index))}>×</button></li>)}</ol>
        {origins.length === 0 && <div className="empty-origins"><span>＋</span> Tus ubicaciones aparecerán aquí</div>}
        <button className="primary" onClick={calculate} disabled={origins.length < 2 || calculating}>{calculating ? 'Buscando lugares…' : 'Encontrar punto de encuentro'} <span aria-hidden="true">↗</span></button>
        <p className="estimate-note"><span>ⓘ</span> En automóvil · Tiempos aproximados, sin tráfico en vivo.</p>
        {error && <p className="error" role="alert">{error}</p>}
        {(places.length > 0 || incomplete) && <section className="results" aria-labelledby="results-title">
          <div className="section-heading"><div><span className="step">02</span><h2 id="results-title">Opciones para reunirse</h2></div></div>
          <fieldset className="criteria"><legend>¿Cómo elegimos el punto?</legend>
            {criteria.map((item) => <label key={item.value} className={criterion === item.value ? 'active' : ''}>
              <input type="radio" name="criterion" value={item.value} checked={criterion === item.value} onChange={() => changeCriterion(item.value)} />
              <span><strong>{item.title}</strong><small>{item.description}</small></span>
            </label>)}
          </fieldset>
          <p className="helper">{selectedCriterion.description} Los resultados dependen de los lugares encontrados; cambiar el criterio no consume consultas adicionales.</p>
          {incomplete && <p className="warning" role="status">El cálculo está incompleto. Estas opciones son provisionales.</p>}
          <ol className="result-list">{places.map((place, index) => <li key={place.id} className={selected === place.id ? 'active' : ''}>
            <button className="result-select" onClick={() => selectPlace(place.id)} aria-pressed={selected === place.id}><span className="result-number">{index + 1}</span><span className="result-name"><strong>{place.name}</strong><small>{index === 0 ? 'MEJOR OPCIÓN' : 'OPCIÓN DE ENCUENTRO'}</small></span><span className="total">{minutes(score(place, criterion))}<small>{selectedCriterion.metric}</small></span></button>
            <div className="result-details"><div>{place.times.map((time, i) => <span key={i}><i style={{ background: colors[i % colors.length] }} />Origen {i + 1}: {minutes(time)}</span>)}</div><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.lat},${place.lon}`)}`} target="_blank" rel="noopener noreferrer">Abrir en Google Maps ↗</a></div>
          </li>)}</ol>
          <button className="routes-button" type="button" onClick={showRoutes} disabled={loadingRoutes || !selected || !mapKey}>{loadingRoutes ? 'Cargando rutas…' : routes.length ? 'Actualizar rutas' : 'Mostrar rutas en el mapa'}</button>
          {routeError && <p className="warning" role="status">No se pudieron mostrar las rutas. {routeError}</p>}
          {routes.length > 0 && <p className="area-note">Rutas en automóvil hacia la opción seleccionada. Cada color corresponde al número de origen.</p>}
          <p className="area-note">El área marcada agrupa las opciones mostradas; no representa una zona óptima ni una isócrona.</p>
        </section>}
        <footer>Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Geoapify</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></footer>
      </section>
      <MapView origins={origins} places={places} routes={routes} selected={selected} theme={theme} onAdd={addPoint} onSelect={selectPlace} />
    </main>
  </div>;
}
