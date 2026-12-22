// Funciones puras: sin DOM, sin red. Probadas en test/logica.test.mjs
export const CATS = [
  ['superior', 'Camisas'], ['abrigo', 'Abrigos'], ['inferior', 'Pantalones'], ['entero', 'Vestidos y enteros'],
  ['calzado', 'Zapatos'], ['gorra', 'Gorras'], ['accesorio', 'Accesorios'],
];
export const UNO = { superior: 'Camisa', abrigo: 'Abrigo', inferior: 'Pantalón', entero: 'Entero', calzado: 'Zapatos', gorra: 'Gorra', accesorio: 'Accesorio' };
export const OCASIONES = [['casual', 'Casual'], ['trabajo', 'Trabajo'], ['salir', 'Salir'], ['deporte', 'Deporte'], ['formal', 'Formal']];
export const CLIMAS = [['calor', 'Calor'], ['fresco', 'Fresco'], ['lluvia', 'Lluvia']];
export const COLORES = ['negro', 'blanco', 'gris', 'beige', 'café', 'azul marino', 'azul', 'celeste', 'verde', 'verde oliva', 'amarillo', 'naranja', 'rojo', 'vino', 'rosado', 'morado'];
const FEM = { negro: 'negra', blanco: 'blanca', amarillo: 'amarilla', rojo: 'roja', rosado: 'rosada', morado: 'morada' };
const PLU = { gris: 'grises', azul: 'azules', café: 'cafés', celeste: 'celestes', verde: 'verdes' };
// "Camisa roja", "Zapatos grises"
export function llamar(p) {
  const c = p.color || '', d = p.cat === 'superior' || p.cat === 'gorra' ? FEM[c] || c : p.cat === 'calzado' ? PLU[c] || (FEM[c] ? c + 's' : c) : c;
  return p.nombre || [UNO[p.cat], d].filter(Boolean).join(' ');
}
const NEUTROS = new Set(['negro', 'blanco', 'gris', 'beige', 'café', 'azul marino']);
const MAXIMO = { superior: 2, abrigo: 1, inferior: 1, entero: 1, calzado: 1, gorra: 1, accesorio: 4 };
const ORDEN = Object.fromEntries(CATS.map(([k], i) => [k, i]));
const claves = l => new Set(l.map(x => x[0]));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- fechas (siempre locales, texto AAAA-MM-DD)
const p2 = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const fecha = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
export const sumarDias = (s, n) => { const d = fecha(s); d.setDate(d.getDate() + n); return iso(d); };
export const diasEntre = (a, b) => Math.round((fecha(b) - fecha(a)) / 864e5);
/** Celdas del mes (lunes primero); null antes del día 1. `mes` = 'AAAA-MM' */
export function celdasMes(mes) {
  const [a, m] = mes.split('-').map(Number), n = new Date(a, m, 0).getDate();
  const hueco = (new Date(a, m - 1, 1).getDay() + 6) % 7;
  return [...Array(hueco).fill(null), ...Array.from({ length: n }, (_, i) => `${mes}-${p2(i + 1)}`)];
}
export const sumarMes = (mes, n) => { const [a, m] = mes.split('-').map(Number); return iso(new Date(a, m - 1 + n, 1, 12)).slice(0, 7); };

/** ['10:47', 'p. m.'] */
export const hora = d => [`${d.getHours() % 12 || 12}:${p2(d.getMinutes())}`, d.getHours() < 12 ? 'a. m.' : 'p. m.'];
/** Código WMO -> [texto, ícono] */
export function cielo(cod, dia = true) {
  if (cod <= 1) return [cod ? 'Casi despejado' : 'Despejado', dia ? 'i-hoy' : 'i-luna'];
  if (cod === 2) return ['Algo nublado', dia ? 'i-nubesol' : 'i-nube'];
  if (cod === 3) return ['Nublado', 'i-nube'];
  if (cod === 45 || cod === 48) return ['Neblina', 'i-neblina'];
  if (cod >= 51 && cod <= 57) return ['Llovizna', 'i-lluvia'];
  if (cod >= 61 && cod <= 67) return [{ 61: 'Lluvia ligera', 65: 'Lluvia fuerte' }[cod] || 'Lluvia', 'i-lluvia'];
  if (cod >= 80 && cod <= 82) return [cod === 82 ? 'Aguacero fuerte' : 'Aguaceros', 'i-lluvia'];
  if (cod >= 71 && cod <= 86) return ['Nieve', 'i-nube'];
  if (cod >= 95) return ['Tormenta', 'i-rayo'];
  return ['', 'i-nube'];
}

/** Dato de clima.js -> {clima: 'lluvia'|'calor'|'fresco'|'', porque}. `h`: hora local. */
export function climaDe(x, h) {
  if (!x) return { clima: '', porque: '' };
  if (x.cod >= 51 && x.cod <= 67 || x.cod >= 80 && x.cod <= 82 || x.cod >= 95) return { clima: 'lluvia', porque: 'Está lloviendo' };
  if (x.agua >= 60 && h < 18) return { clima: 'lluvia', porque: `Puede llover: ${x.agua} %` };
  const ya = x.siente ?? x.temp, t = h < 15 && x.max != null ? (ya + x.max) / 2 : ya; // temprano cuenta también lo que va a calentar
  return t >= 26 ? { clima: 'calor', porque: 'Hace calor' } : t < 20 ? { clima: 'fresco', porque: 'Hace fresco' } : { clima: '', porque: '' };
}

// ---------- usos
/** Map id -> {n, ultimo}. Solo cuentan los días marcados "me lo puse". */
export function usos(dias) {
  const r = new Map();
  for (const d of dias) if (d.usado) for (const id of new Set(d.prendas || [])) {
    const u = r.get(id) || { n: 0, ultimo: '' };
    u.n++; if (d.id > u.ultimo) u.ultimo = d.id;
    r.set(id, u);
  }
  return r;
}
export function porcentajeUsado(prendas, dias, desde, hasta) {
  if (!prendas.length) return 0;
  const u = usos(dias.filter(d => d.id >= desde && d.id <= hasta));
  return Math.round(100 * prendas.filter(p => u.has(p.id)).length / prendas.length);
}
/** Sin ponerse en `limite` días (desde el último uso o, si nunca, desde que se agregó). */
export function olvidadas(prendas, u, hoy, limite = 60) {
  return prendas.map(p => ({ p, dias: diasEntre(u.get(p.id)?.ultimo || p.creada || hoy, hoy) }))
    .filter(x => x.dias >= limite).sort((a, b) => b.dias - a.dias);
}

// ---------- outfits
export const clave = ids => [...new Set(ids)].sort().join('+');
/** Lo que hace que dos outfits sean "el mismo": todo menos gorra y accesorios. */
export const nucleo = (ids, porId) => clave(ids.filter(id => porId.has(id) && !['gorra', 'accesorio'].includes(porId.get(id).cat)));
export function alternar(sel, prenda, porId) {
  if (sel.includes(prenda.id)) return sel.filter(x => x !== prenda.id);
  const cat = id => porId.get(id)?.cat;
  let r = sel.filter(id => porId.has(id));
  if (prenda.cat === 'entero') r = r.filter(id => !['superior', 'inferior'].includes(cat(id)));
  if (['superior', 'inferior'].includes(prenda.cat)) r = r.filter(id => cat(id) !== 'entero');
  const iguales = r.filter(id => cat(id) === prenda.cat);
  if (iguales.length >= MAXIMO[prenda.cat]) r = r.filter(id => id !== iguales[0]);
  return [...r, prenda.id];
}
export const ordenar = ps => [...ps].sort((a, b) => ORDEN[a.cat] - ORDEN[b.cat]);
export function nombreOutfit(ps) {
  const n = ordenar(ps).filter(p => !['gorra', 'accesorio'].includes(p.cat)).slice(0, 2)
    .map(p => p.nombre || llamar(p).toLowerCase());
  const s = n.join(' y ') || 'Outfit';
  return (s[0].toUpperCase() + s.slice(1)).slice(0, 60);
}

/** Flat lay: cajas en % dentro del lienzo, sin traslapes. */
export function colocar(ps) {
  const o = ordenar(ps), de = c => o.filter(p => p.cat === c);
  const izq = [], der = [];
  const tops = de('superior'), abr = de('abrigo');
  if (de('entero').length) { izq.push([de('entero')[0], 90]); der.push(...abr.map(p => [p, 40]), ...tops.map(p => [p, 34])); }
  else {
    const arriba = [...abr, ...tops];
    if (arriba.length) izq.push([arriba[0], 44]);
    der.push(...arriba.slice(1).map(p => [p, 36]));
    izq.push(...de('inferior').map(p => [p, 52]));
  }
  der.push(...de('gorra').map(p => [p, 24]));
  const acc = de('accesorio');
  for (let i = 0; i < acc.length; i += 2) der.push([acc.slice(i, i + 2), 20]);
  der.push(...de('calzado').map(p => [p, 28]));
  const cajas = [];
  const pila = (lista, x, w, abajo) => {
    const total = lista.reduce((s, [, h]) => s + h, 0), k = Math.min(1, 96 / total), sep = lista.length > 1 ? Math.min(6, (96 - total * k) / (lista.length - 1)) : 0;
    const alto = total * k + sep * (lista.length - 1);
    let y = abajo ? 98 - alto : 50 - alto / 2; // los zapatos van abajo, a la altura del ruedo
    for (const [q, h0] of lista) {
      const h = h0 * k, fila = Array.isArray(q) ? q : [q], a = w / fila.length;
      fila.forEach((p, i) => cajas.push({ id: p.id, x: x + i * a + 1, y: y + 1, w: a - 2, h: h - 2 }));
      y += h + sep;
    }
  };
  if (izq.length && der.length) { pila(izq, 2, 56); pila(der, 59, 39, de('calzado').length > 0); }
  else pila(izq.length ? izq : der, 14, 72);
  return cajas;
}

export function azar(semilla) {
  let h = 1779033703;
  for (const c of String(semilla)) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = h << 13 | h >>> 19;
  return () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// ---------- qué combina
const par = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const pares = t => new Set(t.split(',').map(x => par(...x.trim().split('+'))));
const VAN = pares('azul+celeste, azul+amarillo, azul+naranja, azul+rosado, azul+vino, azul+verde oliva, celeste+rosado, celeste+amarillo, celeste+naranja, celeste+vino, celeste+verde oliva, celeste+morado, verde+rosado, verde oliva+naranja, verde oliva+vino, verde oliva+amarillo, verde oliva+rosado, amarillo+morado, rosado+vino, rosado+morado, rosado+rojo');
const CHOCAN = pares('rojo+verde, rojo+verde oliva, rojo+naranja, rojo+amarillo, rojo+morado, rojo+vino, naranja+rosado, naranja+morado, naranja+verde, naranja+vino, verde+morado, verde+vino, verde+verde oliva, morado+vino');
const FLOJOS = pares('negro+azul marino, negro+café, gris+café, gris+beige');
const LUZ = { negro: 0, 'azul marino': 1, vino: 1, café: 1, 'verde oliva': 2, gris: 2, azul: 2, morado: 2, rojo: 2, verde: 2, naranja: 3, rosado: 3, celeste: 3, beige: 3, amarillo: 3, blanco: 4 };
const PESO = Object.fromEntries([['superior', 'inferior', 3], ['entero', 'calzado', 3], ['abrigo', 'superior', 2], ['abrigo', 'inferior', 2], ['abrigo', 'entero', 2], ['calzado', 'inferior', 2]].map(([a, b, n]) => [par(a, b), n]));
const NO_JUNTAS = pares('deporte+trabajo, deporte+formal, deporte+salir, casual+formal');
// La mezclilla (pantalón azul o celeste) se porta como neutro.
const neutro = p => NEUTROS.has(p.color) || p.cat === 'inferior' && ['azul', 'celeste'].includes(p.color);
function estilo(p) {
  if (p.ocasiones?.length) return p.ocasiones;
  const n = (p.nombre || '').toLowerCase();
  return /deport|licra|gimnasio|jogger/.test(n) ? ['deporte'] : /corbata|\bsaco\b|\btraje\b|blazer|de vestir|tac[oó]n/.test(n) ? ['formal', 'trabajo', 'salir'] : [];
}
function pegan(a, b) {
  const x = estilo(a), y = estilo(b), seria = l => l.length && l.every(o => o === 'formal' || o === 'trabajo');
  if (a.cat === 'gorra' && seria(y) || b.cat === 'gorra' && seria(x)) return false;
  return !x.length || !y.length || x.some(o => y.some(q => !NO_JUNTAS.has(par(o, q))));
}
const dibujo = p => p.estampado === true && p.cat !== 'accesorio';
/** {ok, nota 0-1, choque: [a, b, 'color'|'uso'|'estampado']}. Sin color no se castiga ni se premia. */
export function juntar(ps) {
  let suma = 0, peso = 0;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j], k = par(a.color || '', b.color || ''), na = neutro(a), nb = neutro(b);
    if (!pegan(a, b)) return { ok: false, nota: 0, choque: [a, b, 'uso'] };
    if (dibujo(a) && dibujo(b)) return { ok: false, nota: 0, choque: [a, b, 'estampado'] };
    if (!na && !nb && CHOCAN.has(k)) return { ok: false, nota: 0, choque: [a, b, 'color'] };
    const v = !a.color || !b.color ? 0.6 : a.color === b.color ? (na && nb ? 0.8 : 0.7) : na && nb ? (FLOJOS.has(k) ? 0.5 : 0.9) : na || nb ? 1 : VAN.has(k) ? 0.95 : 0.5;
    const w = a.cat === 'accesorio' || b.cat === 'accesorio' ? 0.5 : PESO[par(a.cat, b.cat)] || 1;
    suma += v * w; peso += w;
  }
  let nota = peso ? suma / peso : 0.6;
  const de = c => ps.find(p => p.cat === c), s = de('superior'), i = de('inferior'), vivos = new Set(ps.filter(p => p.color && !neutro(p)).map(p => p.color)).size;
  if (vivos > 3) return { ok: false, nota: 0, choque: null };
  if (vivos === 3) nota -= 0.25;
  if (s?.color && i?.color) { const d = Math.abs(LUZ[s.color] - LUZ[i.color]); nota += d >= 2 ? 0.05 : d === 0 && s.color !== i.color ? -0.08 : 0; }
  if (repite(ps)) nota += 0.05;
  if (s?.climas?.length && i?.climas?.length && !s.climas.some(c => i.climas.includes(c))) nota -= 0.2;
  return { ok: true, nota: Math.max(0, Math.min(1, nota)), choque: null };
}
const repite = ps => { const s = ps.find(p => p.cat === 'superior' || p.cat === 'entero'), i = ps.find(p => p.cat === 'inferior'); return s?.color && s.color !== i?.color && ps.find(p => ['calzado', 'gorra'].includes(p.cat) && p.color === s.color); };
const enlista = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1);
const mayus = t => t && t[0].toUpperCase() + t.slice(1);
/** Lo mismo que `juntar`, en palabras: {ok, nota, nivel, porque} */
export function combina(ps) {
  ps = ordenar(ps); const r = juntar(ps), sin = ps.filter(p => !p.color && ['superior', 'inferior', 'entero', 'calzado'].includes(p.cat));
  if (!r.ok) return { ...r, nivel: 'No combina', porque: !r.choque ? 'Demasiados colores fuertes juntos.' : r.choque[2] === 'uso' ? `${llamar(r.choque[0])} y ${llamar(r.choque[1])} no son para la misma ocasión.` : r.choque[2] === 'estampado' ? `${llamar(r.choque[0])} y ${llamar(r.choque[1])} tienen estampado. Mejor solo uno.` : `${mayus(r.choque[0].color)} y ${r.choque[1].color} chocan.` };
  if (sin.length) return { ...r, nivel: 'Falta saber un color', porque: `Póngale color a: ${enlista(sin.map(p => llamar(p).toLowerCase()))}.` };
  const unicos = f => [...new Set(ps.filter(p => p.color && f(p)).map(p => p.color))], v = unicos(p => !neutro(p)), n = unicos(neutro).filter(c => !v.includes(c)), el = enlista(n.map(c => 'el ' + c)), s = n.length > 1;
  const flojo = !v.length && n.length === 2 && FLOJOS.has(par(...n));
  let t = !v.length ? (flojo ? `${mayus(enlista(n))} se parecen mucho: falta contraste.` : s ? `${mayus(enlista(n))}: neutros, van bien juntos.` : `Todo en ${n[0]}.`)
    : v.length === 1 ? (n.length ? `El ${v[0]} se luce y ${el} lo acompaña${s ? 'n' : ''}.` : `Todo en ${v[0]}.`)
    : v.length === 2 ? (VAN.has(par(...v)) ? `${mayus(v[0])} y ${v[1]} se llevan bien${n.length ? `; ${el} equilibra${s ? 'n' : ''}` : ''}.` : `${mayus(v[0])} y ${v[1]} pasan, sin lucirse.`)
    : `${mayus(enlista(v))}: atrevido, pero no chocan.`;
  const eco = repite(ps), arriba = ps.find(p => p.cat === 'superior' || p.cat === 'entero');
  if (eco) t += ` ${eco.cat === 'calzado' ? 'Los zapatos repiten' : 'La gorra repite'} el color de ${arriba.cat === 'superior' ? 'la camisa' : 'el entero'}.`.replace('de el ', 'del ');
  const con = ps.filter(p => p.ocasiones?.length), oca = con.length > 1 && OCASIONES.find(([k]) => con.every(p => p.ocasiones.includes(k)));
  if (oca) t += ` Todo sirve para ${{ casual: 'andar casual', trabajo: 'el trabajo', salir: 'salir', deporte: 'hacer deporte', formal: 'algo formal' }[oca[0]]}.`;
  return { ...r, nivel: r.nota >= 0.85 ? 'Combina muy bien' : r.nota >= 0.68 ? 'Combina bien' : 'Pasa, sin lucirse', porque: t };
}
/**
 * Hasta `n` outfits. Nunca usa ropa sucia ni repite un núcleo usado o planeado
 * entre hoy-14 y hoy+7. `fijas`: ids que deben quedar (botón Completar).
 * `estricto`: solo lo que combina. `evitar`: núcleos ya vistos.
 * `suave`: el clima se prefiere, no se exige (cuando lo puso la app y no la persona).
 */
export function sugerir({ prendas, dias = [], hoy, clima = '', ocasion = '', semilla = '', n = 3, fijas = [], estricto = false, evitar = [], suave = false }) {
  const porId = new Map(prendas.map(p => [p.id, p])), r = azar(hoy + semilla), u = usos(dias);
  const vale = (lista, v) => !v || !lista?.length || lista.includes(v);
  const fijo = fijas.map(id => porId.get(id)).filter(Boolean), hay = c => fijo.filter(p => p.cat === c);
  const libres = prendas.filter(p => !p.sucia && !fijas.includes(p.id) && vale(p.ocasiones, ocasion) && (suave || vale(p.climas, clima)));
  const nota = new Map(prendas.map(p => {
    const ult = u.get(p.id)?.ultimo, d = ult ? Math.max(0, diasEntre(ult, hoy)) : 45;
    return [p.id, Math.min(d, 45) / 45 + (ocasion && p.ocasiones?.includes(ocasion) ? 0.4 : 0) + (clima && p.climas?.includes(clima) ? 0.3 : 0) - (vale(p.climas, clima) ? 0 : 5) + r() * 0.9];
  }));
  const top = (c, k) => hay(c).length ? [null] : libres.filter(p => p.cat === c).sort((a, b) => nota.get(b.id) - nota.get(a.id)).slice(0, k);
  const o1 = l => l.length ? l : [null];
  const usados = new Set(dias.filter(d => { const x = diasEntre(d.id, hoy); return x <= 14 && x >= -7; }).map(d => nucleo(d.prendas || [], porId)).concat(evitar));
  const bases = [];
  if (!hay('entero').length) for (const s of top('superior', 12)) for (const i of top('inferior', 12)) bases.push([s, i]);
  if (!hay('superior').length && !hay('inferior').length) for (const e of top('entero', 6)) bases.push([e]);
  const zap = o1(top('calzado', 8)), abr = clima && clima !== 'calor' ? o1(top('abrigo', 5)) : [null];
  const gor = top('gorra', 4), acc = top('accesorio', 6);
  let cand = [];
  for (const b of bases) for (const z of zap) for (const a of suave && !abr.includes(null) && !abr.some(a => juntar([...fijo, ...b, z, a].filter(Boolean)).ok) ? [null] : abr) {
    const ps = [...fijo, ...[...b, z, a].filter(Boolean)];
    if (usados.has(nucleo(ps.map(p => p.id), porId))) continue;
    const j = juntar(ps); if (estricto && !j.ok) continue;
    cand.push({ ps, doble: j.choque?.[2] === 'estampado', nota: ps.reduce((s, p) => s + nota.get(p.id), 0) / ps.length + (j.ok ? j.nota * (estricto ? 4 : 2.5) : -3) });
  }
  if (cand.some(c => !c.doble)) cand = cand.filter(c => !c.doble); // dos estampados, solo si no hay de otra
  const salida = [], gasto = new Map();
  while (salida.length < n && cand.length) {
    let mejor = null, mx = -Infinity;
    for (const c of cand) {
      const v = c.nota - c.ps.reduce((s, p) => s + (fijas.includes(p.id) ? 0 : (gasto.get(p.id) || 0) * (['calzado', 'abrigo'].includes(p.cat) ? 0.35 : 0.9)), 0);
      if (v > mx) mx = v, mejor = c;
    }
    const ps = [...mejor.ps];
    // extras: se rifan para que no salga siempre lo mismo
    const extra = l => { const e = l.filter(p => p && !ps.includes(p)).sort((a, b) => (gasto.get(a.id) || 0) - (gasto.get(b.id) || 0) || nota.get(b.id) - nota.get(a.id))[0]; if (!e) return; const j = juntar([...ps, e]); if (j.ok && j.nota >= juntar(ps).nota - 0.08) ps.push(e); };
    if (ocasion !== 'formal' && r() < 0.5) extra(gor);
    if (r() < 0.7) extra(acc);
    for (const p of ps) gasto.set(p.id, (gasto.get(p.id) || 0) + 1);
    salida.push(ordenar(ps).map(p => p.id));
    const k = clave(mejor.ps.map(p => p.id));
    cand = cand.filter(c => clave(c.ps.map(p => p.id)) !== k);
  }
  return salida;
}
/** Qué falta (limpio) para poder sugerir; '' si alcanza. */
export function faltante(prendas) {
  const l = c => prendas.some(p => p.cat === c && !p.sucia);
  if (l('entero') || (l('superior') && l('inferior'))) return '';
  return !l('superior') && !l('inferior') ? 'una camisa y un pantalón' : l('superior') ? 'un pantalón' : 'una camisa';
}

// ---------- imagen
/** Máscara 0-255: sube contraste y borra manchas sueltas (rayas del piso, etiquetas). Devuelve copia. */
export function limpiarMascara(m, w, h) {
  const s = Uint8ClampedArray.from(m, v => (v - 38) * 255 / 180), marca = new Int32Array(w * h), pila = [], areas = [0];
  for (let i = 0; i < s.length; i++) {
    if (s[i] < 128 || marca[i]) continue;
    const k = areas.length; let a = 0; pila.push(i); marca[i] = k;
    while (pila.length) {
      const j = pila.pop(), x = j % w; a++;
      for (const q of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w])
        if (q >= 0 && q < s.length && s[q] >= 128 && !marca[q]) marca[q] = k, pila.push(q);
    }
    areas.push(a);
  }
  const mayor = Math.max(...areas), vive = areas.map(a => a > 0 && a >= mayor * 0.08);
  // un píxel suave (borde) vive solo si toca, a 2 px, una mancha que vive
  for (let i = 0; i < s.length; i++) {
    if (!s[i]) continue;
    if (marca[i]) { if (!vive[marca[i]]) s[i] = 0; continue; }
    const x = i % w, y = i / w | 0; let ok = false;
    for (let dy = -2; dy <= 2 && !ok; dy++) for (let dx = -2; dx <= 2; dx++) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && X < w && Y >= 0 && Y < h && vive[marca[Y * w + X]]) { ok = true; break; }
    }
    if (!ok) s[i] = 0;
  }
  // rayas finas pegadas a la prenda (juntas del piso): se van solo si son poca cosa; una cadena, que es toda fina, queda
  const nucleo = new Uint8Array(w * h), cerca = new Uint8Array(w * h); let total = 0, fino = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    let ok = true; for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (s[(y + dy) * w + x + dx] < 128) { ok = false; break; }
    if (ok) nucleo[y * w + x] = 1;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (nucleo[y * w + x])
    for (let Y = Math.max(0, y - 3); Y <= Math.min(h - 1, y + 3); Y++) for (let X = Math.max(0, x - 3); X <= Math.min(w - 1, x + 3); X++) cerca[Y * w + X] = 1;
  for (let i = 0; i < s.length; i++) if (s[i] >= 128) { total++; if (!cerca[i]) fino++; }
  if (fino && fino < total * 0.03) for (let i = 0; i < s.length; i++) if (!cerca[i]) s[i] = 0;
  return s;
}
/** Caja que contiene lo visible, o null si casi no hay nada (<1,5 %). `paso`/`desfase`: 1/0 máscara, 4/3 RGBA */
export function caja(d, w, h, paso = 1, desfase = 0) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
  for (let y = 0, i = desfase; y < h; y++) for (let x = 0; x < w; x++, i += paso) if (d[i] > 40) {
    n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return n < w * h * 0.015 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
export function nombreColor(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  let h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  if (l < 0.13 || (l < 0.2 && s < 0.25)) return 'negro';
  if (l > 0.9 || (l > 0.82 && s < 0.18)) return 'blanco';
  if (s < 0.12) return l < 0.24 ? 'negro' : 'gris';
  if (h >= 200 && h < 255) return l < 0.3 ? 'azul marino' : l > 0.66 ? 'celeste' : s < 0.18 ? 'gris' : 'azul';
  if (h >= 170 && h < 200) return l > 0.6 ? 'celeste' : 'azul';
  if (h >= 75 && h < 170) return l < 0.45 && h < 110 && s < 0.5 ? 'verde oliva' : 'verde';
  if (h >= 255 && h < 300) return 'morado';
  if (h >= 300 && h < 345) return l < 0.32 ? 'vino' : 'rosado';
  if (h >= 345 || h < 14) return l < 0.32 ? 'vino' : l > 0.68 ? 'rosado' : 'rojo';
  if (l > 0.68 && s < 0.6) return 'beige';
  if (h < 45 && (l < 0.42 || s < 0.45)) return l > 0.58 ? 'beige' : 'café';
  if (h < 42) return 'naranja';
  if (l < 0.42) return 'verde oliva';
  return s < 0.35 ? 'beige' : 'amarillo';
}
// Estampado: cuánto cambia la tela, por tamaño de detalle, en cuadritos de 20 px. Las arrugas cambian suave y solo en luz;
// el estampado cambia también en color y en casi toda la prenda (percentil 30: un logo solo no alcanza).
// Pesos: regresión logística con fotos reales recortadas por la app. Ver test/estampado.md
const RADIOS = [1, 3, 8, 20], CUADRO = 20;
export const TELA = 256;
const PESOS = [1.214, 1.838, 0.268, 0.097, 0.539, 1.166, -0.002, 0.384, -8.213];
function promedio(a, w, h, r) { // suma en ventana de 2r+1, por filas y luego por columnas
  const t = new Float32Array(a.length), s = new Float32Array(a.length);
  for (let y = 0; y < h; y++) { let v = 0; for (let x = -r; x < w; x++) { if (x + r < w) v += a[y * w + x + r]; if (x > r) v -= a[y * w + x - r - 1]; if (x >= 0) t[y * w + x] = v; } }
  for (let x = 0; x < w; x++) { let v = 0; for (let y = -r; y < h; y++) { if (y + r < h) v += t[(y + r) * w + x]; if (y > r) v -= t[(y - r - 1) * w + x]; if (y >= 0) s[y * w + x] = v; } }
  return s;
}
/** 8 rasgos (luz y color, de fino a grueso), o null si la foto trae fondo o no alcanza la tela. Lado mayor: TELA px. */
export function rasgosTela(rgba, w, h) {
  const n = w * h, lleno = new Float32Array(n); let vacio = 0;
  for (let i = 0; i < n; i++) if (rgba[i * 4 + 3] > 250) lleno[i] = 1; else vacio++;
  if (vacio < n * 0.03) return null;
  const m = promedio(lleno, w, h, 5).map(v => v > 120.5 ? 1 : 0), pesos = RADIOS.map(r => promedio(m, w, h, r)), E = Array.from({ length: 8 }, () => new Float32Array(n));
  for (let k = 0; k < 3; k++) {
    let antes = new Float32Array(n);
    for (let i = 0; i < n; i++) if (m[i]) { const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2], y = 0.3 * r + 0.59 * g + 0.11 * b; antes[i] = k === 0 ? y : k === 1 ? r - y : b - y; }
    const c = antes;
    RADIOS.forEach((r, j) => { const s = promedio(c, w, h, r), e = E[j + (k ? 4 : 0)]; for (let i = 0; i < n; i++) if (m[i]) { s[i] /= pesos[j][i]; e[i] += (antes[i] - s[i]) ** 2; } else s[i] = 0; antes = s; });
  }
  const q = E.map(() => []);
  for (let y = 0; y < h; y += CUADRO) for (let x = 0; x < w; x += CUADRO) {
    let k = 0; const s = new Float64Array(8);
    for (let Y = y; Y < Math.min(h, y + CUADRO); Y++) for (let X = x; X < Math.min(w, x + CUADRO); X++) { const i = Y * w + X; if (m[i]) { k++; for (let j = 0; j < 8; j++) s[j] += E[j][i]; } }
    if (k >= CUADRO * CUADRO / 2) q.forEach((l, j) => l.push(Math.sqrt(s[j] / k)));
  }
  return q[0].length < 8 ? null : q.map(l => Math.log(l.sort((a, b) => a - b)[Math.floor(l.length * 0.3)] + 0.5));
}
/** true, false, o null si no se puede saber */
export function verEstampado(rgba, w, h) {
  const r = rasgosTela(rgba, w, h); return r && r.reduce((s, v, i) => s + v * PESOS[i], PESOS[8]) > 0;
}
export function colorDominante(rgba) {
  const c = {};
  for (let i = 0; i < rgba.length; i += 16) if (rgba[i + 3] > 200) { const k = nombreColor(rgba[i], rgba[i + 1], rgba[i + 2]); c[k] = (c[k] || 0) + 1; }
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

// ---------- entrada de afuera (Claude, respaldo): solo pasa lo conocido
const texto = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '';
const lista = (v, ok) => Array.isArray(v) ? [...new Set(v.filter(x => ok.has(x)))] : [];
export function etiquetas(x) {
  x = x && typeof x === 'object' ? x : {};
  const marca = texto(x.marca, 40);
  return {
    nombre: texto(x.nombre, 60), marca: /^(desconocid|sin marca|ningun|unknown|n\/a|null)/i.test(marca) ? '' : marca,
    cat: claves(CATS).has(x.cat) ? x.cat : '', color: COLORES.includes(x.color) ? x.color : '',
    ocasiones: lista(x.ocasiones, claves(OCASIONES)), climas: lista(x.climas, claves(CLIMAS)), ...(typeof x.estampado === 'boolean' && { estampado: x.estampado }),
  };
}
export const precio = v => { const n = Number(String(v ?? '').replace(/[^\d]/g, '')); return n > 0 && n < 1e9 ? n : 0; };
export const colones = n => '₡' + Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ' ');

// ---------- pasar cambios entre aparatos: cada dato lleva `m`, la hora (ms) en que se tocó cada campo; `_` es cuándo nació.
// Lo guardado antes de que existiera `m` cuenta como hora 0: nunca le gana a nada.
const GRUPOS = ['prendas', 'outfits', 'dias'], PROPIO = new Set(['id', 'img', 'm']), igual = (x, y) => JSON.stringify(x) === JSON.stringify(y);
const horaDe = (x, k) => x.m?.[k] ?? x.m?._ ?? 0;
export const horas = m => Object.fromEntries(Object.entries(m && typeof m === 'object' ? m : {}).filter(([k, t]) => /^\w{1,20}$/.test(k) && Number.isFinite(t) && t > 0));
export function sellar(antes, cambio, ahora) {
  if (!antes) return { _: ahora };
  const m = { ...antes.m };
  for (const k in cambio) if (!PROPIO.has(k) && !igual(antes[k], cambio[k])) m[k] = Math.max(ahora, horaDe(antes, k) + 1);
  return m;
}
/** Lo que hay que cambiarle a `mio` para ponerlo al día con `suyo`, o null. */
export function fundir(mio, suyo) {
  const r = {}, m = { ...mio.m }; let algo = false;
  for (const k in suyo) {
    if (PROPIO.has(k)) continue;
    const a = horaDe(mio, k), b = horaDe(suyo, k), t = Math.max(a, b);
    if (b > a || (mio[k] === undefined && suyo[k] !== undefined)) { algo = true; if (!igual(mio[k], suyo[k])) r[k] = suyo[k]; }
    if (t) m[k] = t;
  }
  if ((suyo.m?._ ?? 0) > (mio.m?._ ?? 0)) { m._ = suyo.m._; algo = true; }
  return algo ? { ...r, m } : null;
}
/** Borrar gana sobre editar; solo se salva lo que nació (o se trajo de vuelta) después del borrado. */
export const estaBorrado = (x, t) => t !== undefined && (x.m?._ ?? 0) <= t;
export function juntarBorrados(a, b) {
  return Object.fromEntries(GRUPOS.map(g => {
    const r = {};
    for (const l of [a?.[g], b?.[g]]) for (const [id, t] of Object.entries(l && typeof l === 'object' ? l : {})) if (/^[\w-]{1,60}$/.test(id) && Number.isFinite(t) && t > 0) r[id] = Math.max(r[id] || 0, t);
    return [g, r];
  }));
}
export function resumenRestaurar({ prendas, outfits, dias, cambios, borrados }) {
  const l = [[prendas, 'prenda', 'prendas'], [outfits, 'outfit', 'outfits'], [dias, 'día', 'días'], [cambios, 'cambio', 'cambios'], [borrados, 'borrado', 'borrados']].filter(x => x[0]);
  if (!l.length) return 'Ya estaba al día';
  return (prendas ? (prendas === 1 ? 'Volvió ' : 'Volvieron ') : l.length === 1 && l[0][0] === 1 ? 'Pasó ' : 'Pasaron ') + l.map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`).join(', ');
}
