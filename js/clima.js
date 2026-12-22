// Clima actual (Open-Meteo, sin llave). Solo sale del teléfono la zona, redondeada a ~1 km.
const K = 'mi-closet-clima', MIN = 6e4;
export const CIUDADES = [['San José', 9.93, -84.08], ['Alajuela', 10.02, -84.21], ['Heredia', 10, -84.12], ['Cartago', 9.86, -83.92], ['Liberia', 10.63, -85.44], ['Puntarenas', 9.98, -84.83], ['Limón', 9.99, -83.04], ['Pérez Zeledón', 9.37, -83.7]];
export const C = { lugar: null, dato: null, pide: false, error: '' };
let avisar = () => {}, turno = 0, intento = 0;
const guardar = () => { try { localStorage.setItem(K, JSON.stringify({ lugar: C.lugar, dato: C.dato })); } catch {} };
export function iniciar(f) {
  avisar = f;
  try { const x = JSON.parse(localStorage.getItem(K)); if (Number.isFinite(x?.lugar?.lat) && Number.isFinite(x.lugar.lon)) { C.lugar = x.lugar; if (Number.isFinite(x.dato?.temp)) C.dato = x.dato; } } catch {}
  addEventListener('online', () => { intento = 0; traer(); });
  traer();
}
/** El dato, si todavía sirve como "actual" (menos de 2 horas). */
export const actual = () => C.dato && Math.abs(Date.now() - C.dato.cuando) < 120 * MIN ? C.dato : null;
export async function traer(ya) {
  if (!C.lugar || (!ya && (C.pide || Math.abs(Date.now() - intento) < 5 * MIN || C.dato && Math.abs(Date.now() - C.dato.cuando) < 15 * MIN))) return;
  const t = ++turno; intento = Date.now(); C.pide = true; C.error = ''; avisar();
  try {
    const q = new URLSearchParams({ latitude: C.lugar.lat, longitude: C.lugar.lon, current: 'temperature_2m,apparent_temperature,weather_code,is_day', daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max', timezone: 'auto', forecast_days: 1 });
    const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q, { signal: AbortSignal.timeout(12000), referrerPolicy: 'no-referrer', credentials: 'omit' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const { current: c, daily: d } = await r.json(), n = v => Number.isFinite(v) ? Math.round(v) : null;
    if (!Number.isFinite(c?.temperature_2m) || !Number.isFinite(c.weather_code)) throw new Error('respuesta rara');
    if (t !== turno) return; // escogieron otro lugar mientras tanto
    C.dato = { temp: n(c.temperature_2m), siente: n(c.apparent_temperature), cod: c.weather_code, dia: c.is_day !== 0, max: n(d?.temperature_2m_max?.[0]), min: n(d?.temperature_2m_min?.[0]), agua: n(d?.precipitation_probability_max?.[0]), cuando: Date.now() };
    guardar();
  } catch (e) { if (t !== turno) return; console.warn('clima', e); C.error = navigator.onLine === false ? 'Sin internet. Sale apenas vuelva.' : 'El clima no respondió. Pruebe en un rato.'; }
  C.pide = false; avisar();
}
export function poner(nombre, lat, lon) { C.lugar = { nombre, lat: +lat.toFixed(2), lon: +lon.toFixed(2) }; C.dato = null; guardar(); return traer(true); }
export async function ubicar() {
  if (!navigator.geolocation) throw new Error('Este teléfono no da la ubicación. Escoja una ciudad.');
  const p = await new Promise((si, no) => navigator.geolocation.getCurrentPosition(si, e => no(new Error(e.code === 1 ? 'Sin permiso de ubicación. Escoja una ciudad.' : 'No encontré su ubicación. Escoja una ciudad.')), { timeout: 15000, maximumAge: 6e5 }));
  return poner('', p.coords.latitude, p.coords.longitude);
}
