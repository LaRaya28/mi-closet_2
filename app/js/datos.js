// Datos en la cuenta (db), fotos (assets), etiquetas (sample) y respaldo.
import { etiquetas, CATS, OCASIONES, CLIMAS, COLORES, precio, horas, sellar, fundir, estaBorrado, juntarBorrados } from './logica.js';
import { miniatura } from './recorte.js';
export const S = { prendas: [], outfits: [], dias: [], ajustes: {}, listo: false, error: '' };
let db, assets, sample, downloads;
const usar = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
export const local = !!window.miClosetLocal; // versión instalable: todo vive en el teléfono
export const foto = p => p?.img ? (local ? '_foto/' : '/_blob/') + encodeURIComponent(p.img) : '';
export const puede = { etiquetar: false, bajar: false };

export async function abrir(cambio) {
  const reloj = setTimeout(() => { S.error = 'Sin respuesta todavía. Revise su conexión.'; cambio(); }, 10000);
  usar('assets').then(a => { assets = a; });
  usar('downloads').then(d => { downloads = d; puede.bajar = !!d; cambio(); });
  usar('sample').then(async s => { if (s && (await s.limits().catch(() => null))?.images) { sample = s; puede.etiquetar = true; cambio(); } });
  db = await usar('db');
  if (!db) { clearTimeout(reloj); S.error = local ? 'El teléfono no dejó abrir los datos. Si está en navegación privada, salga de ahí.' : 'No pude abrir sus datos. Abra la página con su sesión de Claude.'; return cambio(); }
  const visto = new Set();
  const llego = (k, snap) => {
    if (snap.metadata.fromCache) return;
    visto.add(k); if (visto.size === 4) { clearTimeout(reloj); S.listo = true; S.error = ''; }
  };
  const roto = e => { clearTimeout(reloj); S.error = 'Se cortó la conexión con sus datos. Vuelva a abrir la página.'; console.error(e.code, e.message); cambio(); };
  for (const k of ['prendas', 'outfits', 'dias'])
    db.collection(k).limit(1000).onSnapshot(s => { S[k] = s.docs.map(d => ({ ...d.data(), id: d.id })); llego(k, s); cambio(k); }, roto);
  db.doc('ajustes/yo').onSnapshot(s => { S.ajustes = s.exists ? { ...s.data() } : {}; llego('ajustes', s); cambio('ajustes'); }, roto);
}
const mensaje = e => ({ quota_exceeded: 'Ya no hay espacio para más datos.', quota_or_state: 'Ya no hay espacio para más fotos.', rate_limited: 'Muy rápido. Espere un momento y pruebe otra vez.', too_large: 'La foto pesa demasiado.' }[e?.code] || 'No se guardó. Pruebe otra vez.');
async function firme(f) { // un solo reintento, y solo para fallas pasajeras
  try { return await f(); } catch (e) {
    if (!['unavailable', 'store_unavailable'].includes(e?.code)) throw Object.assign(new Error(mensaje(e)), { code: e?.code });
    await new Promise(r => setTimeout(r, 500 + Math.random() * 700));
    try { return await f(); } catch (e2) { throw Object.assign(new Error(mensaje(e2)), { code: e2?.code }); }
  }
}
const col = k => { if (!db) throw new Error('Sin conexión a sus datos.'); return db.collection(k); };
export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const escribir = (k, id, d) => { const { id: _, ...x } = d; return firme(() => col(k).doc(id).set(x)); };
const tengo = (k, id) => S[k].find(x => x.id === id), borradoEl = (k, id) => S.ajustes.borrados?.[k]?.[id];
// Todo lo que toca la persona queda con hora, para que el respaldo sepa qué es lo último. Un día se anota entero, por eso nace de nuevo.
export const poner = (k, id, d) => escribir(k, id, { ...d, m: sellar(k === 'dias' ? null : tengo(k, id), d, Math.max(Date.now(), (borradoEl(k, id) || 0) + 1)) });
export const cambiar = (k, id, d) => completar(k, id, { ...d, m: sellar(tengo(k, id), d, Date.now()) });
/** Cambio que hace la app sola: sin hora, para no ganarle a una edición. */
export const completar = (k, id, d) => firme(() => col(k).doc(id).update(d));
const sacar = (k, id) => firme(() => col(k).doc(id).delete());
export async function quitar(k, id) {
  await ajustar({ borrados: juntarBorrados(S.ajustes.borrados, { [k]: { [id]: Date.now() } }) }); // primero la nota: sin ella, volvería con el próximo respaldo
  await sacar(k, id);
}
export const ajustar = d => escribir('ajustes', 'yo', S.ajustes = { ...S.ajustes, ...d });
export async function subir(blob) {
  assets ??= await usar('assets');
  if (!assets) throw new Error('Aquí no se pueden subir fotos.');
  return (await firme(() => assets.upload(blob))).id;
}
export async function borrarPrenda(p) {
  for (const o of S.outfits.filter(o => o.prendas.includes(p.id))) {
    const r = o.prendas.filter(x => x !== p.id);
    await (r.length ? cambiar('outfits', o.id, { prendas: r }) : quitar('outfits', o.id));
  }
  await quitar('prendas', p.id);
  if (p.img) await assets?.delete(p.img).catch(() => {});
}
export const espacio = async () => (await assets?.list().catch(() => null))?.usage || null;

/** Etiquetas para varias fotos, en orden. Tira error con `code` si Claude no está. */
export async function etiquetar(blobs) {
  if (!sample) throw new Error('Claude no está disponible');
  const tope = Math.max(1, Math.min(6, (await sample.limits()).images?.maxCount || 1)), salida = [];
  const k = l => l.map(x => x[0]).join(' | ');
  for (let i = 0; i < blobs.length; i += tope) {
    const grupo = await Promise.all(blobs.slice(i, i + tope).map(miniatura));
    const r = await sample.json(`Son ${grupo.length} foto(s), cada una de una prenda de ropa o accesorio. Responda SOLO un arreglo JSON con ${grupo.length} objeto(s), en el mismo orden de las fotos:
[{"nombre":"Camisa de lino celeste","marca":"","cat":"superior","color":"celeste","ocasiones":["casual"],"climas":["calor"],"estampado":false}]
nombre: español de Costa Rica, 2 a 5 palabras, tipo y rasgo principal, sin marca.
marca: solo si se lee o el logo es inconfundible; si no, "".
cat: ${k(CATS)}. superior = camisa, camiseta, blusa o suéter delgado; abrigo = jacket, sudadera, saco; inferior = pantalón, short o enagua; entero = vestido o enterizo; gorra = gorra, gorro o sombrero; accesorio = reloj, anteojos, cadena, faja, bolso, medias.
color: el principal, uno de ${COLORES.join(' | ')}.
ocasiones: una o varias de ${k(OCASIONES)}.
climas: una o varias de ${k(CLIMAS)}; las tres si sirve siempre.
estampado: true si tiene rayas, cuadros, flores, puntos u otro dibujo en casi toda la prenda; false si es lisa o solo tiene un logo.`, { images: grupo, modelTier: 'quick' });
    for (let j = 0; j < grupo.length; j++) salida.push(etiquetas(Array.isArray(r) ? r[j] : grupo.length === 1 ? r : null));
  }
  return salida;
}

// ---------- respaldo: un JSON con todo, fotos incluidas
const aTexto = b => new Promise((si, no) => { const f = new FileReader(); f.onload = () => si(f.result); f.onerror = () => no(f.error); f.readAsDataURL(b); });
export async function respaldar(avance, hoy) {
  const partes = [`{"app":"mi-closet","version":2,"borrados":${JSON.stringify(juntarBorrados(S.ajustes.borrados))},"outfits":${JSON.stringify(S.outfits)},"dias":${JSON.stringify(S.dias)},"prendas":[`]; let sinFoto = 0;
  for (const [i, p] of S.prendas.entries()) {
    avance(i, S.prendas.length); let f = '';
    if (p.img) { const r = await fetch(foto(p)).catch(() => null); if (r?.ok) f = await aTexto(await r.blob()); else sinFoto++; }
    partes.push((i ? ',' : '') + JSON.stringify({ ...p, foto: f }));
  }
  partes.push(']}');
  ajustar({ respaldo: hoy }).catch(() => {});
  await downloads.save({ filename: `mi-closet-${new Date().toLocaleDateString('sv')}.json`, data: new Blob(partes, { type: 'application/json' }) });
  return sinFoto;
}
const idOk = x => typeof x === 'string' && /^[\w-]{1,60}$/.test(x), idsOk = l => Array.isArray(l) ? l.filter(idOk).slice(0, 14) : [];
const fecha = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
const LIMPIO = { // lo que se acepta de cada cosa del archivo, o null
  prendas: p => { const e = etiquetas(p); return idOk(p?.id) && e.cat ? { ...e, precio: precio(p.precio), sucia: !!p.sucia, creada: fecha(p.creada) ? p.creada : '', orden: Number(p.orden) || 0 } : null; },
  outfits: o => idOk(o?.id) && idsOk(o.prendas).length ? { nombre: String(o.nombre || 'Outfit').slice(0, 60), prendas: idsOk(o.prendas), ocasion: String(o.ocasion || '').slice(0, 20), fav: !!o.fav, orden: Number(o.orden) || 0 } : null,
  dias: d => fecha(d?.id) && idsOk(d.prendas).length ? { prendas: idsOk(d.prendas), usado: !!d.usado } : null,
};
async function subirTexto(t) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(t || '');
  return m ? subir(new Blob([Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))], { type: m[1] })) : '';
}
/** Pone este aparato al día con el archivo: agrega, edita y borra. Con `traer`, vuelve también lo que se borró aquí. */
export async function restaurar(archivo, avance, traer = false) {
  let r; try { r = JSON.parse(await archivo.text()); } catch { throw new Error('Ese archivo no es un respaldo.'); }
  if (r?.app !== 'mi-closet' || !Array.isArray(r.prendas)) throw new Error('Ese archivo no es un respaldo de Mi clóset.');
  for (let i = 0; !S.listo && i < 100; i++) await new Promise(r => setTimeout(r, 100)); // sin saber qué hay, se podría pisar
  if (!S.listo) throw new Error(S.error || 'El clóset no ha abierto. Pruebe otra vez.');
  const n = { prendas: 0, outfits: 0, dias: 0, cambios: 0, borrados: 0, noVolvieron: { prendas: 0, outfits: 0, dias: 0 } }, borrados = juntarBorrados(S.ajustes.borrados, r.borrados), hay = {};
  if (r.borrados) await ajustar({ borrados });
  for (const k of ['prendas', 'outfits', 'dias']) { // primero se borra: deja campo para las fotos nuevas
    hay[k] = new Map(S[k].map(x => [x.id, x]));
    for (const x of [...hay[k].values()]) if (estaBorrado(x, borrados[k][x.id])) { await sacar(k, x.id); hay[k].delete(x.id); if (x.img) await assets?.delete(x.img).catch(() => {}); n.borrados++; }
  }
  const viva = id => hay.prendas.has(id) || !(id in borrados.prendas);
  for (const k of ['prendas', 'outfits', 'dias']) for (const [i, x] of (Array.isArray(r[k]) ? r[k] : []).entries()) {
    if (k === 'prendas') avance(i, r.prendas.length);
    const d = LIMPIO[k](x); if (!d) continue;
    d.m = horas(x.m); const mio = hay[k].get(x.id), t = borrados[k][x.id];
    if (mio) {
      const c = fundir(mio, d) || {}; if (Object.keys(c).some(f => f !== 'm')) n.cambios++;
      if (k === 'prendas' && !mio.img && x.foto) c.img = await subirTexto(x.foto);
      if (Object.keys(c).length) { await completar(k, x.id, c); hay[k].set(x.id, { ...mio, ...c }); }
      continue;
    }
    if (estaBorrado(d, t)) { if (!traer) { n.noVolvieron[k]++; continue; } d.m._ = Math.max(Date.now(), t + 1); }
    if (k === 'outfits' && !(d.prendas = d.prendas.filter(viva)).length) continue;
    if (k === 'prendas') d.img = await subirTexto(x.foto);
    await escribir(k, x.id, d); hay[k].set(x.id, d); n[k]++;
  }
  // un outfit de aquí puede tener una prenda que se borró en el otro aparato
  for (const [id, o] of hay.outfits) { const q = o.prendas.filter(viva); if (q.length < o.prendas.length) await (q.length ? completar('outfits', id, { prendas: q }) : sacar('outfits', id)); }
  return n;
}
