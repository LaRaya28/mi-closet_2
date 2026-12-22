import * as L from './logica.js';
import * as D from './datos.js';
import { recortar, alAvanzar, mirarTela } from './recorte.js';
import * as K from './clima.js';
import * as M from './movimiento.js';
const { S } = D, { esc } = L, $ = id => document.getElementById(id);
const V = { vista: 'hoy', cat: '', q: '', orden: 'nuevas', oca: '', mes: '', clima: 'auto', ocasion: '', giro: 0 };
let A = { ids: [], cat: 'superior', id: null, dia: null, ocasion: '' }; // mesa de armar
let Q = []; // prendas por agregar
let porId = new Map(), U = new Map();
const hoy = () => L.iso(new Date());
const ic = (n, c = '') => `<svg class="${c}" aria-hidden="true"><use href="#${n}"/></svg>`;
const nombre = L.llamar;
const vivas = ids => (ids || []).map(id => porId.get(id)).filter(Boolean);
const dia = id => S.dias.find(d => d.id === id);
const fmt = (id, o) => L.fecha(id).toLocaleDateString('es-CR', o);
const largo = id => fmt(id, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''), corto = id => fmt(id, { weekday: 'short', day: 'numeric', month: 'short' });
const veces = n => n === 1 ? '1 vez' : n + ' veces';
const chip = (a, v, t, si, n) => `<button class="chip" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!si}">${esc(t)}${n != null ? `<small>${n}</small>` : ''}</button>`;
const img = p => p.img ? `<img src="${esc(D.foto(p))}" alt="" loading="lazy" decoding="async">` : '';
const flat = (ids, vacio = '') => { const ps = vivas(ids); return ps.length ? L.colocar(ps).map(b => `<img src="${esc(D.foto(porId.get(b.id)))}" alt="${esc(nombre(porId.get(b.id)))}" data-pieza="${esc(b.id)}" loading="lazy" decoding="async" style="left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%">`).join('') : `<p class="nada">${vacio}</p>`; };
const ficha = (p, a = 'prenda', mas = '') => `<button class="prenda" data-a="${a}" data-id="${esc(p.id)}" ${mas}><span class="foto">${img(p)}${p.sucia ? `<span class="sucia" title="Sucia">${ic('i-lavar')}</span>` : ''}</span><b>${esc(p.marca || L.UNO[p.cat])}</b><span class="n">${esc(nombre(p))}</span></button>`;
const linea = (p, sub, der = '') => `<button class="linea" data-a="prenda" data-id="${esc(p.id)}"><span class="foto">${img(p)}</span><span><b>${esc(nombre(p))}</b><small>${sub}</small></span><span>${der}</span></button>`;
const opts = (l, v, vacio) => (vacio != null ? `<option value="">${vacio}</option>` : '') + l.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x[0].toUpperCase() + x.slice(1)]; return `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`; }).join('');

// ---------- hora y clima
// 'auto' = el clima de afuera, como preferencia. Un chip tocado a mano sí es un filtro.
const afuera = () => L.climaDe(K.actual(), new Date().getHours());
const conClima = v => v === 'auto' ? { clima: afuera().clima, suave: true } : { clima: v, suave: false };
const tocar = (v, k) => conClima(v).clima === k ? '' : k;
const porque = (v, ids) => { const x = v === 'auto' ? afuera().porque : ''; return x && vivas(ids).some(p => p.cat === 'abrigo') ? x + ', va con abrigo' : x; };
let climaVisto = '';
const enHora = t => L.hora(new Date(t)).join(' ');
let diaVisto = hoy();
function pintarAhora() {
  const [t, m] = L.hora(new Date()), b = $('hoy-clima'), x = K.actual(); $('hoy-hora').innerHTML = `${t}<small>${m}</small>`;
  if (!D.local) return; // la página de Claude no puede consultar otros sitios
  const a = afuera().porque; if (a !== climaVisto) { climaVisto = a; if (V.clima === 'auto' && V.vista === 'hoy') pintar(); }
  const [cielo, icono] = x ? L.cielo(x.cod, x.dia) : ['', 'i-nubesol']; b.hidden = false;
  b.innerHTML = ic(icono) + `<span>${x ? `<b>${x.temp}°</b>${esc(cielo)}` : !K.C.lugar ? 'Poner clima' : K.C.pide ? 'Buscando…' : 'Sin clima'}</span>`;
  b.setAttribute('aria-label', x ? `Clima: ${x.temp} grados, ${cielo}` : 'Clima'); if ($('hoja').open && $('cl-hoja')) hojaClima();
}
function minuto() { // al cambiar el minuto; si además cambió el día, se repinta todo
  pintarAhora(); if (D.local) K.traer(); if (hoy() !== diaVisto) otroDia();
  setTimeout(minuto, 60050 - Date.now() % 6e4);
}
const otroDia = () => { diaVisto = hoy(); V.clima = 'auto'; pintar(); }; // lo escogido ayer no manda hoy
function hojaClima(mal = '') {
  const x = K.actual(), { lugar, pide, error } = K.C, [cielo, icono] = x ? L.cielo(x.cod, x.dia) : [], n = v => v != null, aviso = mal || error;
  const hoyDia = x ? [n(x.max) && n(x.min) && `Hoy entre ${x.min}° y ${x.max}°`, n(x.agua) && `${x.agua} % de probabilidad de lluvia`].filter(Boolean).join(', ') : '';
  hoja(`<h2 id="cl-hoja">Clima${lugar?.nombre ? ' en ' + esc(lugar.nombre) : ''}</h2>
  ${x ? `<div class="grado">${ic(icono)}<strong>${x.temp}°</strong><span>${esc(cielo)}${n(x.siente) ? `<br>Se siente como ${x.siente}°` : ''}</span></div><p class="nota">${hoyDia ? hoyDia + '. ' : ''}Actualizado a las ${enHora(x.cuando)}</p>` : pide ? '<p class="nota">Buscando…</p>' : ''}
  ${aviso ? `<p class="aviso" role="status" style="margin:0">${esc(aviso)}</p>` : ''}
  <div class="fila"><button class="btn" data-a="ubicar">Usar mi ubicación</button></div>
  <div class="mini" role="group" aria-label="Escoger ciudad">${K.CIUDADES.map(([c]) => chip('ciudad', c, c, lugar?.nombre === c)).join('')}</div>
  <p class="nota">Para el clima se manda su zona, redondeada a 1 km, a <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>. Sus fotos no.</p>`);
}

// ---------- pantallas
function pintarHoy() {
  const h = hoy(), d = dia(h), ps = vivas(d?.prendas); let ideas = [];
  $('hoy-fecha').textContent = largo(h);
  $('hoy-chips').innerHTML = L.CLIMAS.map(([k, t]) => chip('clima', k, t, conClima(V.clima).clima === k)).join('') + '<span class="sep"></span>' + L.OCASIONES.map(([k, t]) => chip('ocasion', k, t, V.ocasion === k)).join('');
  $('hoy-chips').hidden = !S.prendas.length || !!d?.usado;
  if (S.listo && !(d?.usado && ps.length)) ideas = L.sugerir({ prendas: S.prendas, dias: S.dias, hoy: h, ...conClima(V.clima), ocasion: V.ocasion, semilla: V.giro, n: ps.length ? 2 : 3 });
  $('hoy-sub').textContent = !S.listo ? 'Abriendo el clóset…' : d?.usado && ps.length ? 'Listo por hoy' : ps.length ? 'Tiene plan para hoy' : S.prendas.length ? ideas.length && porque(V.clima, ideas[0]) || '¿Qué se pone?' : '';
  const guardados = new Set(S.outfits.map(o => L.clave(o.prendas))), cuelga = c => `<article class="colgado"><svg class="gancho" aria-hidden="true"><use href="#gancho"/></svg>${c}</article>`;
  const carta = (ids, plan) => { const v = esc(ids.join(' ')), g = guardados.has(L.clave(ids)); return cuelga(`<div class="flat">${flat(ids)}</div><p class="rotulo">${plan ? (d.usado ? 'Puesto hoy' : 'Plan de hoy') : esc(L.nombreOutfit(vivas(ids)))}</p><div class="fila">${plan && d.usado ? '<button class="btn" data-a="noPuesto">Cambiar</button>' : `<button class="btn" data-a="puesto" data-ids="${v}">Me lo puse</button>`}<button class="ico" data-a="retocar" data-ids="${v}" aria-label="Cambiar piezas">${ic('i-editar')}</button><button class="ico" data-a="guardarIdea" data-ids="${v}" aria-label="${g ? 'Ya está guardado' : 'Guardar outfit'}" ${g ? 'disabled' : ''}>${ic('i-corazon', g ? 'lleno' : '')}</button></div>`); };
  let html = '';
  if (!S.listo) html = cuelga(`<div class="hueco"><strong>${esc(S.error || 'Abriendo…')}</strong></div>`);
  else if (!S.prendas.length) html = cuelga('<div class="hueco"><strong>Cuelgue su primera prenda</strong><span>Tómele foto. El fondo se quita solo.</span><button class="btn" data-a="agregar">Agregar prendas</button></div>');
  else {
    const falta = L.faltante(S.prendas);
    if (ps.length) html += carta(ps.map(p => p.id), true);
    html += ideas.map(i => carta(i)).join('');
    if (!html) html = cuelga(`<div class="hueco"><strong>${falta ? `Falta ${falta} para dar ideas` : 'Nada nuevo con esos filtros'}</strong><span>${falta ? 'Solo cuenta la ropa limpia.' : 'Quite un filtro, lave algo o arme uno a mano.'}</span><button class="btn" data-a="${falta ? 'agregar' : 'armar'}">${falta ? 'Agregar prendas' : 'Armar outfit'}</button></div>`);
  }
  if ($('hoy-outfits').innerHTML0 !== html) { $('hoy-outfits').innerHTML = $('hoy-outfits').innerHTML0 = html; }
  $('hoy-pie').innerHTML = ideas.length ? '<button data-a="otras">Otras ideas</button>' : '';
  // abajo
  const pend = S.dias.filter(x => x.id < h && !x.usado && L.diasEntre(x.id, h) <= 7 && vivas(x.prendas).length).sort((a, b) => b.id < a.id ? -1 : 1)[0];
  const sucias = S.prendas.filter(p => p.sucia), olv = L.olvidadas(S.prendas.filter(p => !p.sucia), U, h).slice(0, 12);
  $('hoy-abajo').innerHTML = (S.listo && S.error ? `<p class="aviso">${esc(S.error)}</p>` : '')
    + (pend ? `<div class="bloque"><div class="cab"><h2>¿Se puso lo del ${esc(fmt(pend.id, { weekday: 'long' }))}?</h2><div class="fila"><button class="btn" data-a="confirmar" data-id="${pend.id}">Sí</button><button class="btn suave" data-a="quitarDia" data-id="${pend.id}">No</button></div></div><div class="tira scroll">${vivas(pend.prendas).map(p => ficha(p)).join('')}</div></div>` : '')
    + (D.local && S.prendas.length >= 8 && (!S.ajustes.respaldo || L.diasEntre(S.ajustes.respaldo, h) >= 30) ? '<div class="bloque"><div class="cab"><h2>Guarde un respaldo</h2><a class="btn suave" href="#datos">Ir a respaldo</a></div><p class="nota">Sus fotos están solo en este teléfono.</p></div>' : '')
    + (sucias.length ? `<div class="bloque"><div class="cab"><h2>Ropa sucia: ${sucias.length}</h2><button class="btn suave" data-a="lavar">${ic('i-lavar')}Ya lavé todo</button></div><div class="tira scroll">${sucias.map(p => ficha(p)).join('')}</div></div>` : '')
    + (olv.length ? `<div class="bloque"><div class="cab"><h2>Olvidadas</h2><p>60 días o más sin uso</p></div><div class="tira scroll">${olv.map(x => ficha(x.p)).join('')}</div></div>` : '');
}
function filtradas() {
  const q = V.q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(), n = p => U.get(p.id)?.n || 0;
  const l = S.prendas.filter(p => (V.cat === 'sucias' ? p.sucia : !V.cat || p.cat === V.cat) && (!q || [p.nombre, p.marca, p.color, L.UNO[p.cat]].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q)));
  const f = { nuevas: (a, b) => (b.orden || 0) - (a.orden || 0), mas: (a, b) => n(b) - n(a), menos: (a, b) => n(a) - n(b), color: (a, b) => L.COLORES.indexOf(a.color) - L.COLORES.indexOf(b.color) };
  return l.sort(f[V.orden]);
}
function pintarCloset() {
  const c = k => S.prendas.filter(p => p.cat === k).length, suc = S.prendas.filter(p => p.sucia).length;
  $('closet-cuenta').textContent = S.listo ? (S.prendas.length === 1 ? '1 prenda' : S.prendas.length + ' prendas') : '';
  $('closet-cats').innerHTML = chip('cat', '', 'Todo', !V.cat) + L.CATS.filter(([k]) => c(k)).map(([k, t]) => chip('cat', k, t, V.cat === k, c(k))).join('') + (suc || V.cat === 'sucias' ? chip('cat', 'sucias', 'Sucias', V.cat === 'sucias', suc) : '');
  const l = filtradas();
  $('rejilla').innerHTML = l.length ? l.map(p => ficha(p)).join('') : `<div class="vacio">${!S.listo ? esc(S.error || 'Abriendo…') : S.prendas.length ? 'Nada calza con esa búsqueda.' : '<strong>El clóset está vacío</strong>Empiece por lo que más usa: 5 camisas, 3 pantalones y 2 pares de zapatos ya dan ideas para semanas.<button class="btn" data-a="agregar">Agregar prendas</button>'}</div>`;
}
function pintarOutfits() {
  const hay = new Set(S.outfits.map(o => o.ocasion)), l = S.outfits.filter(o => !V.oca || (V.oca === 'fav' ? o.fav : o.ocasion === V.oca)).sort((a, b) => (b.orden || 0) - (a.orden || 0));
  $('outfits-chips').innerHTML = S.outfits.length ? chip('oca', '', 'Todos', !V.oca) + chip('oca', 'fav', 'Favoritos', V.oca === 'fav') + L.OCASIONES.filter(([k]) => hay.has(k)).map(([k, t]) => chip('oca', k, t, V.oca === k)).join('') : '';
  $('outfits-lista').innerHTML = l.length ? l.map(o => `<button class="tarjeta" data-a="outfit" data-id="${esc(o.id)}"><div class="flat">${flat(o.prendas, 'Sin prendas')}</div><b>${esc(o.nombre)}</b><span>${esc([o.fav && 'Favorito', L.OCASIONES.find(x => x[0] === o.ocasion)?.[1], vecesOutfit(o)].filter(Boolean).join(', '))}</span></button>`).join('')
    : `<div class="vacio">${S.outfits.length ? 'Ninguno con ese filtro.' : `<strong>Todavía no hay outfits</strong>${S.prendas.length ? 'Genere uno que combine o ármelo pieza por pieza.' : 'Primero agregue unas prendas.'}<button class="btn" data-a="${S.prendas.length ? 'generar' : 'agregar'}">${S.prendas.length ? 'Generar outfit' : 'Agregar prendas'}</button>`}</div>`;
}
const vecesOutfit = o => { const k = L.clave(o.prendas), n = S.dias.filter(d => d.usado && L.clave(d.prendas) === k).length; return n ? 'puesto ' + veces(n) : ''; };
function pintarMes() {
  V.mes ||= hoy().slice(0, 7); const h = hoy();
  const t = fmt(V.mes + '-01', { month: 'long', year: 'numeric' }).replace(' de ', ' '); $('mes-titulo').textContent = t[0].toUpperCase() + t.slice(1);
  $('mes').innerHTML = L.celdasMes(V.mes).map(id => { if (!id) return '<span></span>'; const d = dia(id), si = vivas(d?.prendas).length;
    return `<button class="dia ${id === h ? 'hoy' : ''} ${d?.usado ? 'puesto' : ''}" data-a="dia" data-id="${id}" aria-label="${esc(largo(id))}${si ? (d.usado ? ', puesto' : ', planeado') : ''}"><i>${+id.slice(8)}</i>${si ? `<div class="flat">${flat(d.prendas)}</div>` : ''}</button>`; }).join('');
  const pc = L.porcentajeUsado(S.prendas, S.dias, V.mes + '-01', V.mes + '-31');
  $('mes-resumen').innerHTML = `<strong>${pc} %</strong><span>del clóset usado en ${esc(fmt(V.mes + '-01', { month: 'long' }))}. Ver todos los datos</span>`;
}
let uso = null;
function pintarDatos() {
  const h = hoy(), P = S.prendas, n = p => U.get(p.id)?.n || 0, r = respaldoHtml();
  if ($('respaldo').html0 !== r) $('respaldo').innerHTML = $('respaldo').html0 = r;
  $('resp-bajar').hidden = !(D.puede.bajar && P.length); // los botones van fijos en index.html: repintar perdería el selector de archivo abierto
  if (!P.length) { $('datos').innerHTML = `<div class="vacio">Aquí salen sus más usadas, las olvidadas y el costo por uso, cuando tenga prendas.</div>`; return; }
  const valor = P.reduce((s, p) => s + (p.precio || 0), 0), top = [...P].filter(n).sort((a, b) => n(b) - n(a)).slice(0, 6), mx = n(top[0] || {}) || 1;
  const olv = L.olvidadas(P, U, h).slice(0, 6), costo = P.filter(p => p.precio && n(p)).map(p => [p, p.precio / n(p)]).sort((a, b) => a[1] - b[1]).slice(0, 6);
  const sinUso = P.filter(p => p.precio && !n(p)).sort((a, b) => b.precio - a.precio).slice(0, 4);
  const cats = L.CATS.map(([k, t]) => [t, P.filter(p => p.cat === k).length]).filter(x => x[1]), mc = Math.max(...cats.map(x => x[1]));
  $('datos').innerHTML = `<div class="cifras"><div><strong>${L.porcentajeUsado(P, S.dias, L.sumarDias(h, -29), h)} %</strong>usado en 30 días</div><div><strong>${P.length}</strong>prendas</div><div><strong>${S.outfits.length}</strong>outfits guardados</div>${valor ? `<div><strong>${L.colones(valor)}</strong>vale su clóset</div>` : ''}</div>
  <div class="dos"><div class="bloque"><div class="cab"><h2>Más usadas</h2></div>${top.length ? top.map(p => linea(p, 'último uso: ' + esc(corto(U.get(p.id).ultimo)), veces(n(p)))).join('') : '<p class="nota">Toque “Me lo puse” en un outfit y aquí empieza la cuenta.</p>'}</div>
  <div class="bloque"><div class="cab"><h2>Olvidadas</h2></div>${olv.length ? olv.map(x => linea(x.p, U.has(x.p.id) ? 'usada ' + veces(n(x.p)) : 'nunca puesta', x.dias + ' días')).join('') : '<p class="nota">Ninguna lleva 60 días sin uso.</p>'}</div>
  <div class="bloque"><div class="cab"><h2>Costo por uso</h2></div>${costo.length || sinUso.length ? costo.map(([p, c]) => linea(p, L.colones(p.precio) + ', ' + veces(n(p)), L.colones(c))).join('') + sinUso.map(p => linea(p, 'sin estrenar', L.colones(p.precio))).join('') : '<p class="nota">Póngale precio a una prenda para ver cuánto le sale cada puesta.</p>'}</div>
  <div class="bloque"><div class="cab"><h2>Qué hay en el clóset</h2></div>${cats.map(([t, k]) => `<div class="barra"><span>${t}</span><span><div style="width:${100 * k / mc}%"></div></span><span>${k}</span></div>`).join('')}</div></div>`;
}
const respaldoHtml = () => `<div class="cab"><h2>Respaldo y ajustes</h2></div><p class="nota">${D.local ? 'Todo queda solo en este teléfono. Si borra la app, se va: baje un respaldo seguido.' : 'Todo queda en su cuenta de Claude, privado.'} El respaldo es un archivo con prendas, fotos, outfits y calendario. Si lo restaura en otro aparato, pasan también sus cambios y lo que borró.${uso ? ` Fotos: ${(uso.bytes / 1e6).toFixed(1).replace('.', ',')} MB de ${Math.round(uso.maxBytes / 1e6)}.` : ''}</p>
  ${D.puede.etiquetar ? `<label class="marca"><input type="checkbox" id="aj-claude" ${S.ajustes.etiquetar === false ? '' : 'checked'}><span>Etiquetar prendas nuevas con Claude</span></label>` : ''}`;

const PINTA = { hoy: pintarHoy, closet: pintarCloset, outfits: pintarOutfits, calendario: pintarMes, datos: pintarDatos };
let marco = 0;
function pintar() {
  porId = new Map(S.prendas.map(p => [p.id, p])); U = L.usos(S.dias);
  cancelAnimationFrame(marco); marco = requestAnimationFrame(() => { PINTA[V.vista](); if ($('armar').open) pintarMesa(); $('ag-claude').hidden = !D.puede.etiquetar; });
}
let vistaAntes = '';
function ir() {
  const v = location.hash.slice(1); V.vista = PINTA[v] ? v : 'hoy';
  for (const k in PINTA) $('v-' + k).hidden = k !== V.vista;
  for (const a of document.querySelectorAll('#nav a')) a.hash === '#' + V.vista ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  $('resp-estado').textContent = ''; scrollTo(0, 0); pintar(); M.pestana(vistaAntes, V.vista); vistaAntes = V.vista;
  if (V.vista === 'datos') D.espacio().then(u => { uso = u; if (V.vista === 'datos') pintar(); });
}

// ---------- tostada y hoja
let tt;
function decir(t, accion, f) {
  const e = $('tostada'); clearTimeout(tt); if (e.matches(':popover-open')) e.hidePopover();
  e.innerHTML = `<span>${esc(t)}</span>${accion ? `<button>${esc(accion)}</button>` : ''}`;
  if (accion) e.querySelector('button').onclick = () => { e.hidePopover(); correr(f); };
  e.showPopover(); tt = setTimeout(() => e.matches(':popover-open') && e.hidePopover(), accion ? 7000 : 3500);
}
const hoja = html => { $('hoja-in').innerHTML = html; if (!$('hoja').open) $('hoja').showModal(); $('hoja').scrollTop = 0; };
const cerrarHoja = () => $('hoja').open && $('hoja').close();
const correr = async f => { try { await f(); } catch (e) { console.error(e); decir(e.message || 'Algo falló. Pruebe otra vez.'); } };

// ---------- campos de prenda (agregar y editar)
const campos = (f, id, rapido) => `<div class="campos" data-campos="${esc(id)}">
  <label class="todo">Nombre<input id="n-${esc(id)}" data-f="nombre" value="${esc(f.nombre)}" maxlength="60" autocomplete="off"></label>
  ${rapido ? `<div class="mini todo" role="group" aria-label="Categoría">${L.CATS.map(([k]) => `<button type="button" class="chip" data-a="escoger" data-v="${k}" aria-pressed="${f.cat === k}">${L.UNO[k]}</button>`).join('')}</div>` : `<label class="${f.cat ? '' : 'falta'}">Categoría<select id="c-${esc(id)}" data-f="cat">${opts(L.CATS, f.cat, 'Escoja…')}</select></label>`}
  <label class="${rapido ? 'todo' : ''}">Color<select id="k-${esc(id)}" data-f="color">${opts(L.COLORES, f.color, 'Sin color')}</select></label>
  <label class="marca todo"><input type="checkbox" id="e-${esc(id)}" data-f="estampado" ${f.estampado ? 'checked' : ''}><span>Con estampado: rayas, cuadros, flores…</span></label>
  <details ${f.abierto ? 'open' : ''}><summary>Marca, precio, ocasión y clima</summary><div class="campos">
  <label>Marca<input id="m-${esc(id)}" data-f="marca" value="${esc(f.marca)}" maxlength="40" autocomplete="off"></label>
  <label>Precio en colones<input id="p-${esc(id)}" data-f="precio" inputmode="numeric" value="${f.precio || ''}" autocomplete="off"></label>
  <div class="mini todo" role="group" aria-label="Ocasiones">${L.OCASIONES.map(([k, t]) => `<button type="button" class="chip" data-a="marcar" data-f="ocasiones" data-v="${k}" aria-pressed="${f.ocasiones.includes(k)}">${t}</button>`).join('')}</div>
  <div class="mini todo" role="group" aria-label="Clima">${L.CLIMAS.map(([k, t]) => `<button type="button" class="chip" data-a="marcar" data-f="climas" data-v="${k}" aria-pressed="${f.climas.includes(k)}">${t}</button>`).join('')}</div></div></details></div>`;
let E = null; // prenda en edición
const fuente = el => { const k = el.closest('[data-campos]')?.dataset.campos; return k === 'edita' ? E : Q.find(x => x.id === k); };
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.f, x = k && fuente(t);
  if (x) { x.f[k] = k === 'precio' ? L.precio(t.value) : k === 'estampado' ? t.checked : t.value; x.tocado?.add(k); if (k === 'cat') { telaPorCat(x); t.closest('label').classList.toggle('falta', !t.value); botonGuardar(); } }
  if (t.id === 'buscar') { V.q = t.value; pintarCloset(); }
  if (t.id === 'orden') { V.orden = t.value; pintarCloset(); }
  if (t.id === 'ar-ocasion') A.ocasion = t.value;
  if (t.id === 'ar-nombre') A.nombre = t.value;
});

// ---------- agregar: cortar en fila, etiquetar en grupos
const vacioF = () => ({ nombre: '', marca: '', cat: '', color: '', ocasiones: [], climas: [], precio: 0 });
// Zapatos, gorras y accesorios no se adivinan: suelas y cordones parecen dibujo.
const DE_TELA = new Set(['superior', 'inferior', 'entero', 'abrigo']);
function telaPorCat(x) {
  if (!x.tocado || x.tocado.has('estampado')) return;
  x.f.estampado = DE_TELA.has(x.f.cat) ? x.tela ?? undefined : x.f.cat ? false : undefined;
  const e = nodo(x)?.querySelector('[data-f=estampado]'); if (e) e.checked = !!x.f.estampado;
}
const ESTADO = { cola: 'En fila', corta: 'Quitando fondo…', etiqueta: 'Etiquetando…', lista: '', subiendo: 'Guardando…' };
const nodo = x => $('cola').querySelector(`[data-item="${x.id}"]`);
const foto1 = x => `<div class="foto ${x.url ? '' : 'espera'}">${x.url ? `<img src="${x.url}" alt="">` : ''}</div><p class="estado ${x.mal ? 'mal' : ''}">${esc(x.mal || ESTADO[x.estado])}</p>`;
const lado1 = x => `${foto1(x)}${x.png && x.png !== x.original ? `<button class="enlace" data-a="verOriginal" data-id="${x.id}">${x.usarOriginal ? 'Usar recorte' : 'Usar foto entera'}</button>` : ''}<button class="enlace" data-a="descartar" data-id="${x.id}">Quitar</button>`;
function pintarItem(x, conCampos) {
  let n = nodo(x);
  if (!n) { $('cola').insertAdjacentHTML('beforeend', `<div class="nueva" data-item="${x.id}"><div></div><div></div></div>`); n = nodo(x); conCampos = true; }
  n.children[0].innerHTML = lado1(x);
  if (conCampos && !n.children[1].contains(document.activeElement)) { x.f.abierto = n.querySelector('details')?.open; n.children[1].innerHTML = campos(x.f, x.id, !D.puede.etiquetar); }
  else if (conCampos) for (const k of ['nombre', 'marca', 'cat', 'color']) { const e = n.querySelector(`[data-f="${k}"]`); if (e && e !== document.activeElement && !x.tocado.has(k)) { e.value = x.f[k]; if (k === 'cat') e.closest('label').classList.toggle('falta', !x.f.cat); } }
}
const lista = x => ['lista', 'etiqueta'].includes(x.estado) && x.f.cat; // no hay que esperar a Claude
function botonGuardar() {
  const n = Q.filter(lista).length, b = $('ag-guardar'); b.hidden = !Q.length; b.disabled = !n || guardando; b.textContent = guardando ? 'Guardando…' : n ? `Guardar ${n}` : 'Guardar';
}
const avisar = t => { $('ag-aviso').textContent = t; $('ag-aviso').hidden = !t; };
const conClaude = () => D.puede.etiquetar && $('con-claude').checked;
const verImg = x => { if (x.url) URL.revokeObjectURL(x.url); x.url = URL.createObjectURL(x.usarOriginal ? x.original : x.png); };
let cortando = false, etiquetando = false, guardando = false;
function meter(archivos) {
  const buenas = [...archivos].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name || ''));
  if (!buenas.length) return avisar('Eso no es una foto.'); avisar('');
  for (const a of buenas) { const x = { id: D.nuevoId(), archivo: a, estado: 'cola', f: vacioF(), tocado: new Set() }; Q.push(x); pintarItem(x); }
  botonGuardar(); cortar();
}
alAvanzar(p => avisar(p < 1 ? `Bajando el recortador, solo esta vez: ${Math.round(p * 100)} %` : ''));
async function cortar() {
  if (cortando) return; cortando = true;
  for (let x; (x = Q.find(y => y.estado === 'cola'));) {
    x.estado = 'corta'; pintarItem(x);
    try {
      const r = await recortar(x.archivo); x.archivo = null; Object.assign(x, { png: r.png, original: r.original });
      if (!x.tocado.has('color')) x.f.color = r.color;
      x.tela = r.estampado; telaPorCat(x);
      if (r.aviso) x.mal = 'Quedó con fondo: ' + r.aviso.toLowerCase();
      verImg(x); x.estado = conClaude() ? 'etiqueta' : 'lista';
    } catch (e) { x.mal = e.message; x.estado = 'rota'; }
    if (Q.includes(x)) { pintarItem(x, true); botonGuardar(); }
    if (Q.filter(y => y.estado === 'etiqueta').length >= 6) etiquetar();
  }
  cortando = false; etiquetar();
}
async function etiquetar() {
  if (etiquetando) return; etiquetando = true;
  for (let g; (g = Q.filter(y => y.estado === 'etiqueta').slice(0, 6)).length;) {
    let r = [];
    try { r = await D.etiquetar(g.map(x => x.png)); }
    catch (e) {
      console.error(e.code, e.message);
      const no = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'images_unavailable'].includes(e.code);
      if (no) D.puede.etiquetar = false;
      avisar(no ? 'Claude no está disponible aquí. Escoja la categoría a mano.' : e.code === 'rate_limited' ? 'Claude llegó a su límite por ahora. Escoja la categoría a mano.' : 'Claude no pudo etiquetar estas. Escoja la categoría a mano.');
      g = Q.filter(y => y.estado === 'etiqueta');
    }
    g.forEach((x, i) => { if (x.estado !== 'etiqueta') return; const t = r[i]; if (t) for (const k in t) if (!x.tocado.has(k) && (Array.isArray(t[k]) ? t[k].length : t[k])) x.f[k] = t[k]; if (typeof t?.estampado === 'boolean') x.tela = t.estampado; telaPorCat(x); x.estado = 'lista'; if (Q.includes(x)) pintarItem(x, true); });
    botonGuardar();
  }
  etiquetando = false;
}
async function guardarTodas() {
  if (guardando) return; guardando = true; botonGuardar(); let n = 0, mal = '';
  for (const x of Q.filter(lista)) {
    x.estado = 'subiendo'; x.mal = ''; pintarItem(x);
    try {
      x.img ??= await D.subir(x.usarOriginal ? x.original : x.png); // si algo falla luego, no se sube dos veces
      const { abierto, estampado, ...f } = x.f; if (typeof estampado === 'boolean') f.estampado = estampado;
      await D.poner('prendas', x.id, { ...f, nombre: f.nombre.trim(), marca: f.marca.trim(), img: x.img, sucia: false, creada: hoy(), orden: Date.now() });
      n++; URL.revokeObjectURL(x.url); nodo(x)?.remove(); Q = Q.filter(y => y !== x);
    } catch (e) { x.estado = 'lista'; x.mal = mal = e.message; pintarItem(x); }
  }
  guardando = false; botonGuardar();
  const t = n === 1 ? '1 prenda colgada' : n + ' prendas colgadas';
  if (!Q.length) { $('agregar').close(); location.hash = 'closet'; decir(t); } else avisar(mal || (n ? t + '. ' : '') + 'Falta la categoría en las que quedan.');
}

// ---------- mesa de armar
function abrirMesa(x) {
  A = { ids: [], cat: 'superior', id: null, dia: null, ocasion: '', nombre: '', ...x }; A.ids = vivas(A.ids).map(p => p.id);
  if (!S.prendas.some(p => p.cat === A.cat)) A.cat = L.CATS.find(([k]) => S.prendas.some(p => p.cat === k))?.[0] || 'superior';
  $('ar-nombre').hidden = !!A.dia; $('ar-dia').hidden = !A.dia; $('ar-ocasion').hidden = !!A.dia;
  $('ar-dia').textContent = A.dia ? 'Para ' + corto(A.dia) : ''; $('ar-nombre').value = A.nombre;
  $('ar-ocasion').innerHTML = opts(L.OCASIONES, A.ocasion, 'Ocasión');
  cerrarHoja(); if (!$('armar').open) $('armar').showModal(); pintarMesa();
}
function pintarMesa() {
  const c = k => S.prendas.filter(p => p.cat === k).length, l = S.prendas.filter(p => p.cat === A.cat).sort((a, b) => !!a.sucia - !!b.sucia || (b.orden || 0) - (a.orden || 0));
  $('ar-lienzo').innerHTML = flat(A.ids, 'Toque prendas para ponerlas aquí');
  $('ar-nombre').placeholder = A.ids.length ? L.nombreOutfit(vivas(A.ids)) : 'Nombre del outfit';
  $('ar-guardar').disabled = !A.ids.length;
  $('ar-cats').innerHTML = L.CATS.filter(([k]) => c(k)).map(([k, t]) => chip('catMesa', k, t, A.cat === k)).join('');
  const y = $('ar-prendas').scrollTop;
  $('ar-prendas').innerHTML = l.map(p => ficha(p, 'poner', `aria-pressed="${A.ids.includes(p.id)}"`)).join('') || '<div class="vacio">No hay prendas todavía.</div>';
  $('ar-prendas').scrollTop = y;
}

// ---------- generar: un outfit que combina, con el porqué
let G = null;
const TONO = { negro: '#17151a', blanco: '#fff', gris: '#8d8d92', beige: '#dccbab', café: '#6b4629', 'azul marino': '#1c2a52', azul: '#2f62b8', celeste: '#9cc8ec', verde: '#2f8a4e', 'verde oliva': '#6a6d38', amarillo: '#f3cd35', naranja: '#ee8128', rojo: '#cc2630', vino: '#6d1730', rosado: '#f0a6bd', morado: '#76459c' };
function generar() {
  const base = { prendas: S.prendas, dias: S.dias, hoy: hoy(), ...conClima(G.clima), ocasion: G.ocasion, semilla: 'g' + ++V.giro, n: 1, estricto: true };
  const antes = G.ids && L.nucleo(G.ids, porId); let ids = L.sugerir({ ...base, evitar: G.vistos })[0], aviso = '';
  if (!ids && G.vistos.length) { G.vistos = []; ids = L.sugerir(base)[0]; if (ids) aviso = L.nucleo(ids, porId) === antes ? 'Es la única que combina con lo limpio.' : 'Ya vio todas las que combinan. Van otra vez.'; }
  G.ids = ids || null; if (ids) G.vistos.push(L.nucleo(ids, porId));
  const otra = $('hoja').open; pintarGen(); if (otra) M.aparecer($('hoja-in').querySelector('.gen'), { escala: 0.96 }); if (aviso) decir(aviso);
}
function pintarGen() {
  const x = $('hoja-in').querySelector('.chips')?.scrollLeft || 0, ps = vivas(G.ids), falta = L.faltante(S.prendas), filtro = G.clima && G.clima !== 'auto' || G.ocasion;
  const chips = `<div class="chips scroll">${L.OCASIONES.map(([k, t]) => chip('genOcasion', k, t, G.ocasion === k)).join('')}<span class="sep"></span>${L.CLIMAS.map(([k, t]) => chip('genClima', k, t, conClima(G.clima).clima === k)).join('')}</div>`;
  if (!ps.length) return hoja(`<h2>Generar outfit</h2>${falta ? '' : chips}<div class="vacio"><strong>${falta ? `Falta ${falta}` : 'Nada limpio combina bien'}</strong>${falta ? 'Solo cuenta la ropa limpia.' : filtro ? 'Quite un filtro o lave algo.' : 'Un pantalón negro, beige o de mezclilla combina con casi todo.'}<button class="btn" data-a="${falta ? 'agregar' : 'armar'}">${falta ? 'Agregar prendas' : 'Armar a mano'}</button></div>`);
  const c = L.combina(ps), ya = S.outfits.some(o => L.clave(o.prendas) === L.clave(G.ids)), v = esc(G.ids.join(' '));
  const tiempo = porque(G.clima, G.ids);
  hoja(`<h2>Outfit generado</h2>${chips}<div class="flat gen">${flat(G.ids)}</div>
  <div class="veredicto"><b>${esc(c.nivel)}</b><p class="nota">${esc(c.porque)}${tiempo ? ` ${esc(tiempo)}.` : ''}</p><div class="tonos">${ps.filter(p => p.color).map(p => `<span><i style="background:${TONO[p.color]}"></i>${esc(L.UNO[p.cat])}</span>`).join('')}</div></div>
  <div class="fila mandos"><button class="btn" data-a="otroGen" aria-label="Generar otro">${ic('i-azar')}Otro</button><button class="btn suave" data-a="puesto" data-ids="${v}">Me lo puse</button><button class="ico" data-a="retocar" data-ids="${v}" aria-label="Cambiar piezas">${ic('i-editar')}</button><button class="ico" data-a="guardarGen" aria-label="${ya ? 'Ya está guardado' : 'Guardar outfit'}" ${ya ? 'disabled' : ''}>${ic('i-corazon', ya ? 'lleno' : '')}</button></div>`);
  $('hoja-in').querySelector('.chips').scrollLeft = x;
}

// ---------- hojas
function hojaPrenda(id) {
  const p = porId.get(id); if (!p) return cerrarHoja();
  E = { id, f: { ...vacioF(), ...p, ocasiones: [...p.ocasiones || []], climas: [...p.climas || []] } }; const u = U.get(id);
  hoja(`<h2>${esc(nombre(p))}</h2><div class="grande">${img(p).replace('alt=""', `alt="${esc(nombre(p))}"`)}</div>
  <p class="nota">${u ? `Puesta ${veces(u.n)}. Última: ${esc(corto(u.ultimo))}.` : 'Todavía sin estrenar en la app.'}${p.precio ? ` ${L.colones(p.precio / (u?.n || 1))} por uso.` : ''}</p>
  <div class="fila"><button class="btn" data-a="armarCon" data-id="${esc(id)}">Armar con esto</button><button class="btn suave" data-a="sucia" data-id="${esc(id)}">${ic('i-lavar')}${p.sucia ? 'Ya está limpia' : 'Está sucia'}</button></div>
  ${campos(E.f, 'edita')}<div class="fila"><button class="btn" data-a="guardarPrenda">Guardar cambios</button><button class="btn mal" data-a="borrarPrenda" data-id="${esc(id)}">Borrar</button></div>`);
}
function hojaOutfit(id) {
  const o = S.outfits.find(x => x.id === id); if (!o) return cerrarHoja();
  hoja(`<h2>${esc(o.nombre)}</h2><div class="flat">${flat(o.prendas, 'Sin prendas')}</div>
  <div class="fila"><button class="btn" data-a="puesto" data-ids="${esc(o.prendas.join(' '))}">Me lo puse hoy</button><button class="btn suave" data-a="editarOutfit" data-id="${esc(id)}">Editar</button><button class="btn suave" data-a="fav" data-id="${esc(id)}">${o.fav ? 'Quitar de favoritos' : 'Favorito'}</button></div>
  <div class="fila" style="flex-wrap:nowrap"><input type="date" id="plan-fecha" aria-label="Fecha" min="${hoy()}" value="${L.sumarDias(hoy(), 1)}"><button class="btn suave" data-a="planear" data-ids="${esc(o.prendas.join(' '))}">Planear</button></div>
  <button class="btn mal" data-a="borrarOutfit" data-id="${esc(id)}">Borrar outfit</button>`);
}
function hojaDia(id) {
  const d = dia(id), si = vivas(d?.prendas).length, h = hoy(), t = largo(id);
  if (si) return hoja(`<h2>${esc(t[0].toUpperCase() + t.slice(1))}</h2><div class="flat">${flat(d.prendas)}</div><div class="fila">${id <= h ? `<button class="btn" data-a="alternarDia" data-id="${id}">${d.usado ? 'No me lo puse' : 'Me lo puse'}</button>` : ''}<button class="btn suave" data-a="armarDia" data-id="${id}">Cambiar piezas</button><button class="btn mal" data-a="quitarDia" data-id="${id}">Quitar</button></div>`);
  hoja(`<h2>${esc(t[0].toUpperCase() + t.slice(1))}</h2><div class="fila"><button class="btn" data-a="armarDia" data-id="${id}">Armar uno</button>${L.faltante(S.prendas) ? '' : `<button class="btn suave" data-a="ideaDia" data-id="${id}">Deme una idea</button>`}</div>
  ${S.outfits.length ? `<p class="nota">O escoja uno guardado:</p><div class="opciones">${[...S.outfits].sort((a, b) => !!b.fav - !!a.fav || (b.orden || 0) - (a.orden || 0)).map(o => `<button class="tarjeta" data-a="ponerDia" data-id="${id}" data-ids="${esc(o.prendas.join(' '))}"><div class="flat">${flat(o.prendas)}</div><b>${esc(o.nombre)}</b></button>`).join('')}</div>` : ''}`);
}
const ponerDia = (id, ids, usado) => D.poner('dias', id, { prendas: ids, usado });
const seguro = (b, t) => { if (b.dataset.seguro) return true; b.dataset.seguro = 1; b.textContent = t; setTimeout(() => { if (b.isConnected) { delete b.dataset.seguro; b.textContent = 'Borrar'; } }, 4000); return false; };
async function marcarPuesto(id, ids) {
  await ponerDia(id, ids, true); cerrarHoja();
  const lavables = vivas(ids).filter(p => ['superior', 'inferior', 'entero'].includes(p.cat) && !p.sucia);
  decir(id === hoy() ? 'Anotado para hoy' : 'Anotado', lavables.length ? 'Mandar a lavar' : '', async () => { for (const p of lavables) await D.cambiar('prendas', p.id, { sucia: true }); decir('Van para la ropa sucia'); });
}

// ---------- acciones
const X = {
  verClima: () => { hojaClima(); K.traer(); },
  ubicar: async (d, b) => { b.disabled = true; b.textContent = 'Buscando…'; try { await K.ubicar(); } catch (e) { return hojaClima(e.message); } if (K.actual()) cerrarHoja(); },
  ciudad: async d => { await K.poner(...K.CIUDADES.find(c => c[0] === d.v)); if (K.actual()) cerrarHoja(); },
  cerrar: (d, b) => M.salir(b.closest('dialog')),
  agregar: () => { cerrarHoja(); $('con-claude').checked = S.ajustes.etiquetar !== false; $('ag-claude').hidden = !D.puede.etiquetar; if (!$('agregar').open) $('agregar').showModal(); botonGuardar(); },
  clima: d => { V.clima = tocar(V.clima, d.v); mecer(); }, ocasion: d => { V.ocasion = V.ocasion === d.v ? '' : d.v; mecer(); }, otras: () => { V.giro++; mecer(); },
  cat: d => { V.cat = d.v; pintarCloset(); M.aparecer($('rejilla'), { y: 8 }); }, oca: d => { V.oca = d.v; pintarOutfits(); M.aparecer($('outfits-lista'), { y: 8 }); }, mes: d => { V.mes = L.sumarMes(V.mes, +d.n); pintarMes(); M.aparecer($('mes'), { x: 22 * d.n }); },
  puesto: d => marcarPuesto(hoy(), d.ids.split(' ')), confirmar: d => marcarPuesto(d.id, dia(d.id).prendas), noPuesto: () => D.cambiar('dias', hoy(), { usado: false }),
  alternarDia: async d => { const x = dia(d.id); if (!x.usado) return marcarPuesto(d.id, x.prendas); await D.cambiar('dias', d.id, { usado: false }); cerrarHoja(); },
  quitarDia: async d => { const x = dia(d.id); await D.quitar('dias', d.id); cerrarHoja(); decir('Quitado', 'Deshacer', () => D.poner('dias', d.id, x)); },
  dia: d => hojaDia(d.id), armarDia: d => abrirMesa({ dia: d.id, ids: dia(d.id)?.prendas || [] }), ponerDia: async d => { await ponerDia(d.id, d.ids.split(' '), false); cerrarHoja(); decir('Planeado para ' + corto(d.id)); },
  ideaDia: d => { const i = L.sugerir({ prendas: S.prendas, dias: S.dias, hoy: d.id, ...(d.id === hoy() ? conClima('auto') : {}), semilla: ++V.giro, n: 1 })[0]; i ? abrirMesa({ dia: d.id, ids: i }) : decir('No hay combinación nueva para ese día.'); },
  planear: async d => { const f = $('plan-fecha').value; if (!/^\d{4}-\d\d-\d\d$/.test(f)) return decir('Escoja una fecha.'); await ponerDia(f, d.ids.split(' '), false); cerrarHoja(); decir('Planeado para ' + corto(f)); },
  prenda: d => hojaPrenda(d.id), outfit: d => hojaOutfit(d.id),
  retocar: d => abrirMesa({ ids: d.ids.split(' ') }), armar: () => abrirMesa({}), armarCon: d => abrirMesa({ ids: [d.id], cat: porId.get(d.id).cat === 'superior' ? 'inferior' : 'superior' }),
  editarOutfit: d => { const o = S.outfits.find(x => x.id === d.id); abrirMesa({ id: o.id, ids: o.prendas, nombre: o.nombre, ocasion: o.ocasion }); },
  catMesa: d => { A.cat = d.v; pintarMesa(); $('ar-prendas').scrollTop = 0; M.aparecer($('ar-prendas'), { y: 8 }); }, poner: d => { A.ids = L.alternar(A.ids, porId.get(d.id), porId); pintarMesa(); M.aparecer($('ar-lienzo').querySelector(`[data-pieza="${CSS.escape(d.id)}"]`), { escala: 0.86, desde: 0 }); }, vaciar: () => { A.ids = []; pintarMesa(); },
  completar: () => { const base = A.base && L.clave(A.sale || []) === L.clave(A.ids) ? A.base : [...A.ids]; const r = L.sugerir({ prendas: S.prendas, dias: S.dias, hoy: A.dia || hoy(), ...(!A.dia || A.dia === hoy() ? conClima('auto') : {}), ocasion: A.ocasion, semilla: ++V.giro, n: 1, fijas: base })[0]; if (!r) return decir('No encontré con qué completar. Pruebe sin ocasión o agregue prendas.'); A.base = base; A.sale = A.ids = r; pintarMesa(); M.aparecer($('ar-lienzo'), { escala: 0.96 }); },
  guardarOutfit: async () => {
    if (!A.ids.length) return;
    if (A.dia) { await ponerDia(A.dia, A.ids, !!dia(A.dia)?.usado); $('armar').close(); return decir('Planeado para ' + corto(A.dia)); }
    const v = S.outfits.find(o => o.id === A.id), ids = [...A.ids];
    await D.poner('outfits', A.id || (A.id = D.nuevoId()), { nombre: A.nombre.trim() || L.nombreOutfit(vivas(ids)), prendas: ids, ocasion: A.ocasion, fav: !!v?.fav, orden: v?.orden || Date.now() });
    $('armar').close(); location.hash = 'outfits'; const man = L.sumarDias(hoy(), 1);
    decir('Outfit guardado', dia(man) ? '' : 'Ponerlo mañana', async () => { await ponerDia(man, ids, false); decir('Planeado para ' + corto(man)); });
  },
  generar: () => { G = { ids: null, vistos: [], clima: 'auto', ocasion: '' }; generar(); }, otroGen: generar,
  genOcasion: d => { G.ocasion = G.ocasion === d.v ? '' : d.v; G.vistos = []; generar(); }, genClima: d => { G.clima = tocar(G.clima, d.v); G.vistos = []; generar(); },
  guardarGen: async () => { const ids = [...G.ids]; await D.poner('outfits', D.nuevoId(), { nombre: L.nombreOutfit(vivas(ids)), prendas: ids, ocasion: G.ocasion, fav: false, orden: Date.now() }); pintarGen(); decir('Outfit guardado'); },
  guardarIdea: async d => { const ids = d.ids.split(' '); await D.poner('outfits', D.nuevoId(), { nombre: L.nombreOutfit(vivas(ids)), prendas: ids, ocasion: V.ocasion, fav: false, orden: Date.now() }); decir('Outfit guardado'); },
  fav: async d => { await D.cambiar('outfits', d.id, { fav: !S.outfits.find(o => o.id === d.id).fav }); cerrarHoja(); },
  borrarOutfit: async (d, b) => { if (!seguro(b, 'Toque otra vez para borrar')) return; await D.quitar('outfits', d.id); cerrarHoja(); decir('Outfit borrado'); },
  sucia: async d => { await D.cambiar('prendas', d.id, { sucia: !porId.get(d.id).sucia }); cerrarHoja(); },
  lavar: async () => { for (const p of S.prendas.filter(p => p.sucia)) await D.cambiar('prendas', p.id, { sucia: false }); decir('Todo limpio'); },
  marcar: (d, b) => { const x = fuente(b), l = x.f[d.f], i = l.indexOf(d.v); i < 0 ? l.push(d.v) : l.splice(i, 1); x.tocado?.add(d.f); b.setAttribute('aria-pressed', i < 0); },
  escoger: (d, b) => { const x = fuente(b); x.f.cat = d.v; x.tocado?.add('cat'); telaPorCat(x); for (const c of b.parentNode.children) c.setAttribute('aria-pressed', c === b); botonGuardar(); },
  guardarPrenda: async () => { if (!E.f.cat) return decir('Escoja la categoría.'); const { nombre: n, marca, cat, color, ocasiones, climas, precio, estampado } = E.f; await D.cambiar('prendas', E.id, { nombre: n.trim(), marca: marca.trim(), cat, color, ocasiones, climas, precio, ...(typeof estampado === 'boolean' && { estampado }) }); cerrarHoja(); decir('Guardado'); },
  borrarPrenda: async (d, b) => { const n = S.outfits.filter(o => o.prendas.includes(d.id)).length; if (!seguro(b, n ? `Sale también de ${n} outfit${n > 1 ? 's' : ''}. Toque para borrar` : 'Toque otra vez para borrar')) return; await D.borrarPrenda(porId.get(d.id)); cerrarHoja(); decir('Prenda borrada'); },
  guardarTodas, descartar: d => { const x = Q.find(y => y.id === d.id); if (!x || x.estado === 'subiendo') return; if (x.url) URL.revokeObjectURL(x.url); if (x.img) decir('Quitada'); Q = Q.filter(y => y !== x); document.querySelector(`[data-item="${x.id}"]`)?.remove(); if (!Q.length) avisar(''); botonGuardar(); },
  verOriginal: d => { const x = Q.find(y => y.id === d.id); if (!x) return; x.usarOriginal = !x.usarOriginal; x.img = undefined; verImg(x); pintarItem(x); },
  respaldar: async () => { const e = $('resp-estado'); try { const m = await D.respaldar((i, n) => { e.textContent = `Juntando fotos: ${i + 1} de ${n}`; }, hoy()); $('resp-estado').textContent = m ? `Respaldo listo. ${m} foto(s) no se pudieron leer.` : 'Respaldo listo.'; } catch (x) { console.error(x); $('resp-estado').textContent = 'No se bajó el respaldo.'; } },
};
async function restaurar(f, traer) {
  const e = $('resp-estado');
  try {
    const n = await D.restaurar(f, (i, m) => { ($('resp-estado') || e).textContent = `Restaurando ${i + 1} de ${m}`; }, traer), { prendas: k, outfits, dias } = n.noVolvieron, t = L.resumenRestaurar(n);
    if (!k && !outfits && !dias) return decir(t);
    const falta = k ? `${k} prenda${k > 1 ? 's' : ''} que borró aquí no ${k > 1 ? 'volvieron' : 'volvió'}` : 'Lo que borró aquí no volvió';
    decir(t === 'Ya estaba al día' ? falta : `${t}. ${falta}`, 'Traer', () => restaurar(f, true));
  } finally { if ($('resp-estado')) $('resp-estado').textContent = ''; }
}
function mecer() { const c = $('hoy-outfits'); pintarHoy(); c.classList.remove('nuevo'); void c.offsetWidth; c.classList.add('nuevo'); c.scrollTo({ left: 0 }); }
document.addEventListener('click', e => {
  const z = e.target.closest('#ar-lienzo [data-pieza]'); if (z) { A.ids = A.ids.filter(x => x !== z.dataset.pieza); return pintarMesa(); }
  if (e.target === $('hoja')) return M.salir($('hoja'));
  const b = e.target.closest('[data-a]'); if (!b || b.ocupado) return;
  b.ocupado = true; correr(() => X[b.dataset.a](b.dataset, b)).finally(() => { b.ocupado = false; });
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fotos') { const f = [...t.files]; t.value = ''; meter(f); }
  if (t.id === 'aj-claude' || t.id === 'con-claude') correr(() => D.ajustar({ etiquetar: t.checked }));
  if (t.id === 'restaurar' && t.files[0]) { const f = t.files[0]; t.value = ''; correr(() => restaurar(f)); }
});
document.addEventListener('paste', e => { const f = [...e.clipboardData?.files || []]; if (f.length) { e.preventDefault(); X.agregar(); meter(f); } });
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length) { X.agregar(); meter(e.dataTransfer.files); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) return; hoy() === diaVisto ? pintar() : otroDia(); pintarAhora(); if (D.local) K.traer(); }); // por si cambió el día
addEventListener('hashchange', ir);
addEventListener('claude:export', e => e.detail.setRows('#rejilla', S.prendas.map(p => ({ Prenda: nombre(p), Marca: p.marca || '', Categoría: L.UNO[p.cat] || '', Color: p.color || '', Precio: p.precio ? L.colones(p.precio) : '', Usos: String(U.get(p.id)?.n || 0), Sucia: p.sucia ? 'sí' : 'no' }))));

// ---------- ropa guardada antes de que existiera el estampado (o vuelta de un respaldo viejo): se mira la foto una vez
const miradas = new Set(); let mirando = false;
async function mirarGuardadas() {
  if (mirando || !S.listo) return; mirando = true;
  const faltan = () => S.prendas.filter(x => x.img && typeof x.estampado !== 'boolean' && DE_TELA.has(x.cat) && !miradas.has(x.id)).slice(0, 20);
  for (let g; (g = faltan()).length;) {
    const vistas = []; // se guardan de a 20 para no repintar la pantalla con cada una
    for (const p of g) {
      miradas.add(p.id);
      try { vistas.push([p.id, await mirarTela(D.foto(p))]); } catch (x) { console.warn('estampado', p.id, x); }
      await new Promise(r => setTimeout(r, 40)); // que no se trabe el teléfono
    }
    for (const [id, e] of vistas) {
      const ya = S.prendas.find(x => x.id === id); // pudo borrarse o editarse mientras tanto
      if (e != null && ya && typeof ya.estampado !== 'boolean') await D.completar('prendas', id, { estampado: e }).catch(x => console.warn('estampado', id, x));
    }
  }
  mirando = false;
}

M.botones();
if (D.local) K.iniciar(pintarAhora);
minuto();
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ V, A: $('armar').open ? A : null }));
const arrancar = d => { if (d?.V) Object.assign(V, d.V); ir(); D.abrir(k => { pintar(); mirarGuardadas(); if (S.listo && d?.A) { const a = d.A; d = null; pintar(); setTimeout(() => abrirMesa(a)); } }); };
hot?.ready ? hot.ready(arrancar) : arrancar(hot?.data);
