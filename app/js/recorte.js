// Foto -> PNG recortado sin fondo. Si el recorte falla devuelve la foto original con `aviso`.
import { limpiarMascara, caja, colorDominante, verEstampado, TELA } from './logica.js';
const LADO = 900, SALIDA = 640;
let obrero, cuenta = 0, oir = () => {};
const espera = new Map();
export const alAvanzar = f => { oir = f; };
function mascara(rgba) {
  if (!obrero) {
    obrero = new Worker(new URL('./recorte-worker.js', import.meta.url), { type: 'module' });
    obrero.onmessage = ({ data }) => {
      if (data.avance != null) return oir(data.avance);
      const e = espera.get(data.n); espera.delete(data.n);
      if (e) data.error ? e[1](new Error(data.error)) : e[0](data.m);
    };
    obrero.onerror = e => { for (const [, no] of espera.values()) no(new Error(e.message || 'No arrancó el recorte')); espera.clear(); obrero.terminate(); obrero = null; };
  }
  return new Promise((si, no) => { const n = ++cuenta; espera.set(n, [si, no]); obrero.postMessage({ n, rgba }, [rgba.buffer]); });
}
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const ctx = c => { const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; return x; };
const aBlob = (c, t = 'image/png', q) => new Promise((si, no) => c.toBlob(b => b ? si(b) : no(new Error('No se pudo guardar la imagen')), t, q));
async function abrirFoto(archivo) {
  const u = URL.createObjectURL(archivo);
  try {
    const im = new Image(); im.src = u;
    await im.decode().catch(() => { throw new Error('No pude abrir esta foto'); });
    const k = Math.min(1, LADO / Math.max(im.naturalWidth, im.naturalHeight)), c = lienzo(im.naturalWidth * k, im.naturalHeight * k);
    ctx(c).drawImage(im, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(u); }
}
function ajustar(c, b) {
  const k = Math.min(1, SALIDA / Math.max(b.w, b.h)), s = lienzo(b.w * k, b.h * k);
  ctx(s).drawImage(c, b.x, b.y, b.w, b.h, 0, 0, s.width, s.height);
  return s;
}
function tela(f, w, h) {
  const k = Math.min(1, TELA / Math.max(w, h)), c = lienzo(w * k, h * k), x = ctx(c); x.drawImage(f, 0, 0, c.width, c.height);
  return verEstampado(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
}
/** Lo mismo para una foto ya guardada: true, false, o null si trae fondo */
export async function mirarTela(url) { const im = new Image(); im.src = url; await im.decode(); return tela(im, im.naturalWidth, im.naturalHeight); }
/** {png, original, color, estampado, aviso} — `png` puede ser igual a `original` si no hubo recorte */
export async function recortar(archivo) {
  const c = await abrirFoto(archivo), w = c.width, h = c.height, x = ctx(c), todo = { x: 0, y: 0, w, h };
  const original = await aBlob(ajustar(c, todo), 'image/jpeg', 0.86);
  const datos = x.getImageData(0, 0, w, h);
  let claros = 0; for (let i = 3; i < datos.data.length; i += 4) if (datos.data[i] < 250) claros++;
  let aviso = '';
  if (claros < w * h * 0.03) { // si ya viene sin fondo (p. ej. "copiar sujeto" del iPhone) no se toca
    try {
      const p = lienzo(320, 320); ctx(p).drawImage(c, 0, 0, 320, 320);
      const m = limpiarMascara(await mascara(ctx(p).getImageData(0, 0, 320, 320).data), 320, 320);
      if (!caja(m, 320, 320)) throw new Error('No encontré la prenda');
      const im = new ImageData(320, 320); for (let i = 0; i < m.length; i++) im.data[i * 4 + 3] = m[i];
      ctx(p).clearRect(0, 0, 320, 320); ctx(p).putImageData(im, 0, 0);
      x.globalCompositeOperation = 'destination-in'; x.drawImage(p, 0, 0, w, h); x.globalCompositeOperation = 'source-over';
    } catch (e) { aviso = e.message; }
  }
  if (aviso) return { png: original, original, color: '', aviso };
  const d = x.getImageData(0, 0, w, h).data, b = caja(d, w, h, 4, 3);
  if (!b) return { png: original, original, color: '', aviso: 'No encontré la prenda' };
  const s = ajustar(c, b);
  return { png: await aBlob(s), original, color: colorDominante(d), estampado: tela(s, s.width, s.height), aviso: '' };
}
/** JPEG chico sobre gris claro, para que Claude ponga las etiquetas */
export async function miniatura(blob) {
  const u = URL.createObjectURL(blob);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const k = Math.min(1, 512 / Math.max(im.naturalWidth, im.naturalHeight)), c = lienzo(im.naturalWidth * k, im.naturalHeight * k), x = ctx(c);
    x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    return await aBlob(c, 'image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(u); }
}
