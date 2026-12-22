import test from 'node:test'; import a from 'node:assert/strict'; import * as L from '../app/js/logica.js';
const P = (id, cat, x = {}) => ({ id, cat, color: 'negro', creada: '2026-01-01', ...x });
const ropa = [P('s1', 'superior', { color: 'blanco' }), P('s2', 'superior', { color: 'rojo' }), P('s3', 'superior'), P('i1', 'inferior'), P('i2', 'inferior', { color: 'azul' }), P('i3', 'inferior', { color: 'beige' }), P('z1', 'calzado'), P('z2', 'calzado', { color: 'blanco' }), P('ab', 'abrigo'), P('g', 'gorra'), P('c1', 'accesorio'), P('c2', 'accesorio')];
const M = l => new Map(l.map(p => [p.id, p]));
test('fechas: cambio de año, bisiesto, lunes primero', () => {
  a.equal(L.sumarDias('2026-12-31', 1), '2027-01-01'); a.equal(L.sumarMes('2026-12', 1), '2027-01'); a.equal(L.sumarMes('2027-01', -1), '2026-12');
  a.equal(L.diasEntre('2026-12-22', '2027-01-05'), 14); a.equal(L.celdasMes('2028-02').filter(Boolean).length, 29);
  const d = L.celdasMes('2026-12'); a.equal(d.indexOf('2026-12-01'), 1); a.equal(d.filter(Boolean).length, 31);
});
test('usos: solo días marcados; repetida en un día cuenta una', () => {
  const u = L.usos([{ id: '2026-12-01', prendas: ['s1', 's1'], usado: true }, { id: '2026-12-05', prendas: ['s1'], usado: true }, { id: '2026-12-09', prendas: ['s1'] }]);
  a.deepEqual(u.get('s1'), { n: 2, ultimo: '2026-12-05' });
  a.equal(L.porcentajeUsado(ropa, [{ id: '2026-12-01', prendas: ['s1', 'i1', 'z1'], usado: true }], '2026-12-01', '2026-12-31'), 25);
  a.equal(L.porcentajeUsado([], [], 'a', 'b'), 0);
});
test('olvidadas usa creada si nunca se puso', () => {
  const o = L.olvidadas([P('x', 'superior', { creada: '2026-12-20' }), P('y', 'superior')], new Map(), '2026-12-22'); a.deepEqual(o.map(x => x.p.id), ['y']);
});
test('alternar: máximos, entero excluye camisa y pantalón', () => {
  const m = M([...ropa, P('e', 'entero')]), t = (s, id) => L.alternar(s, m.get(id), m);
  a.deepEqual(t(['i1'], 'i2'), ['i2']); a.deepEqual(t(['s1', 's2'], 's3'), ['s2', 's3']); a.deepEqual(t(['s1', 'i1', 'z1'], 'e'), ['z1', 'e']);
  a.deepEqual(t(['e'], 's1'), ['s1']); a.deepEqual(t(['s1'], 's1'), []); a.deepEqual(t(['borrada'], 's1'), ['s1']);
});
test('colocar: dentro del lienzo y sin traslapes, en toda combinación', () => {
  const todo = [P('s1', 'superior'), P('s2', 'superior'), P('ab', 'abrigo'), P('i', 'inferior'), P('e', 'entero'), P('z', 'calzado'), P('g', 'gorra'), ...[1, 2, 3, 4].map(n => P('c' + n, 'accesorio'))];
  for (let k = 1; k < 1 << todo.length; k++) {
    const ps = todo.filter((_, i) => k >> i & 1);
    if (ps.some(p => p.cat === 'entero') && ps.some(p => p.cat === 'inferior')) continue;
    const c = L.colocar(ps); a.equal(c.length, ps.length);
    for (const b of c) a.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 100 && b.y + b.h <= 100 && b.w > 8 && b.h > 5, JSON.stringify(b));
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const p = c[i], q = c[j]; a.ok(p.x + p.w <= q.x + .01 || q.x + q.w <= p.x + .01 || p.y + p.h <= q.y + .01 || q.y + q.h <= p.y + .01); }
  }
});
test('sugerir: 3 distintos, completos, sin ropa sucia', () => {
  for (let k = 0; k < 40; k++) {
    const pr = ropa.map(p => p.id === 's2' ? { ...p, sucia: true } : p), m = M(pr), s = L.sugerir({ prendas: pr, hoy: '2026-12-22', semilla: k });
    a.equal(s.length, 3); a.equal(new Set(s.map(L.clave)).size, 3);
    for (const o of s) { const c = o.map(id => m.get(id).cat); a.ok(c.includes('superior') && c.includes('inferior') && c.includes('calzado')); a.ok(!o.includes('s2')); a.ok(!c.includes('abrigo')); }
  }
});
test('sugerir: no repite en 14 días, sí a los 15', () => {
  const pr = [P('s', 'superior'), P('i', 'inferior'), P('z', 'calzado')], d = id => [{ id, prendas: ['s', 'i', 'z'], usado: true }];
  a.equal(L.sugerir({ prendas: pr, dias: d('2026-12-08'), hoy: '2026-12-22' }).length, 0);
  a.equal(L.sugerir({ prendas: pr, dias: d('2026-12-07'), hoy: '2026-12-22' }).length, 1);
});
test('sugerir: clima, ocasión, fijas, clóset vacío o corto', () => {
  const pr = ropa.map(p => p.id === 's1' ? { ...p, ocasiones: ['formal'] } : p.cat === 'superior' ? { ...p, ocasiones: ['casual'] } : p), m = M(pr);
  for (const o of L.sugerir({ prendas: pr, hoy: '2026-12-22', ocasion: 'formal' })) { a.ok(o.includes('s1')); a.ok(!o.includes('g')); }
  for (const o of L.sugerir({ prendas: pr, hoy: '2026-12-22', clima: 'lluvia' })) a.ok(o.includes('ab'));
  const f = L.sugerir({ prendas: pr, hoy: '2026-12-22', fijas: ['s2', 'z1'], n: 1 })[0]; a.ok(f.includes('s2') && f.includes('z1')); a.equal(f.filter(id => m.get(id).cat === 'superior').length, 1); a.ok(f.some(id => m.get(id).cat === 'inferior'));
  a.deepEqual(L.sugerir({ prendas: [], hoy: '2026-12-22' }), []); a.deepEqual(L.sugerir({ prendas: [P('s', 'superior')], hoy: '2026-12-22' }), []);
  a.equal(L.faltante([P('s', 'superior')]), 'un pantalón'); a.equal(L.faltante([P('s', 'superior'), P('i', 'inferior', { sucia: true })]), 'un pantalón'); a.equal(L.faltante(ropa), '');
});
test('sugerir: rápido con 400 prendas', () => {
  const pr = Array.from({ length: 400 }, (_, i) => P('p' + i, L.CATS[i % 7][0], { color: L.COLORES[i % 16] })), t = performance.now();
  a.equal(L.sugerir({ prendas: pr, hoy: '2026-12-22', clima: 'fresco' }).length, 3); a.ok(performance.now() - t < 400);
});
test('máscara: borra manchas sueltas, deja la prenda y su borde', () => {
  const w = 40, h = 40, m = new Uint8Array(w * h), pon = (x, y, v) => m[y * w + x] = v;
  for (let y = 8; y < 32; y++) for (let x = 8; x < 32; x++) pon(x, y, 250);
  for (let y = 0; y < 40; y++) pon(38, y, 200); for (let y = 8; y < 32; y++) pon(7, y, 90);
  const s = L.limpiarMascara(m, w, h); a.equal(s[20 * w + 38], 0); a.equal(s[20 * w + 20], 255); a.ok(s[20 * w + 7] > 0 && s[20 * w + 7] < 128);
  a.deepEqual(L.caja(s, w, h), { x: 7, y: 8, w: 25, h: 24 }); a.equal(L.caja(new Uint8Array(1600), w, h), null);
});
test('máscara: quita raya fina pegada, respeta una cadena', () => {
  const w = 100, m = new Uint8Array(w * w); for (let y = 10; y < 70; y++) for (let x = 20; x < 80; x++) m[y * w + x] = 250;
  for (let y = 70; y < 95; y++) m[y * w + 50] = m[y * w + 51] = 250; const s = L.limpiarMascara(m, w, w); a.equal(s[90 * w + 50], 0); a.equal(s[40 * w + 50], 255); a.equal(s[10 * w + 20], 255);
  const c = new Uint8Array(w * w); for (let x = 5; x < 95; x++) c[50 * w + x] = c[51 * w + x] = 250; a.equal(L.limpiarMascara(c, w, w)[50 * w + 30], 255);
});
test('colores', () => {
  for (const [c, n] of [[[15, 15, 18], 'negro'], [[250, 250, 248], 'blanco'], [[128, 128, 130], 'gris'], [[25, 35, 75], 'azul marino'], [[200, 30, 35], 'rojo'], [[90, 15, 35], 'vino'], [[225, 210, 180], 'beige'], [[100, 65, 40], 'café'], [[85, 90, 50], 'verde oliva'], [[245, 210, 40], 'amarillo'], [[160, 200, 235], 'celeste'], [[240, 130, 30], 'naranja'], [[240, 170, 190], 'rosado']]) a.equal(L.nombreColor(...c), n, c.join());
  a.equal(L.colorDominante(new Uint8Array(64)), '');
});
test('lo de afuera se valida', () => {
  a.deepEqual(L.etiquetas({ nombre: ' Camisa  <b> ', marca: 'Desconocida', cat: 'sombrero', color: 'rojo', ocasiones: ['casual', 'x', 'casual'], climas: 'calor' }), { nombre: 'Camisa <b>', marca: '', cat: '', color: 'rojo', ocasiones: ['casual'], climas: [] });
  a.equal(L.etiquetas(null).cat, ''); a.equal(L.precio('₡12 500'), 12500); a.equal(L.precio('abc'), 0); a.equal(L.colones(12500), '₡12 500'); a.equal(L.esc('<a "\'&'), '&lt;a &quot;&#39;&amp;');
});

test('el nombre automático concuerda con la prenda', () => {
  const casos = [['superior', 'rojo', 'Camisa roja'], ['superior', 'gris', 'Camisa gris'], ['gorra', 'negro', 'Gorra negra'], ['inferior', 'negro', 'Pantalón negro'], ['calzado', 'gris', 'Zapatos grises'], ['calzado', 'blanco', 'Zapatos blancos'], ['calzado', 'verde oliva', 'Zapatos verde oliva'], ['superior', '', 'Camisa']];
  for (const [cat, color, sale] of casos) a.equal(L.llamar({ cat, color }), sale);
  a.equal(L.llamar({ nombre: 'La favorita', cat: 'superior', color: 'rojo' }), 'La favorita');
});

test('combina: qué choca, qué va y por qué', () => {
  const o = (s, i, z, x = {}) => [P('s', 'superior', { color: s, ...x.s }), P('i', 'inferior', { color: i, ...x.i }), P('z', 'calzado', { color: z, ...x.z })];
  for (const [s, i, z] of [['rojo', 'verde', 'blanco'], ['naranja', 'morado', 'negro'], ['blanco', 'verde', 'rojo']]) { const c = L.combina(o(s, i, z)); a.equal(c.ok, false); a.match(c.porque, /chocan/); }
  const bien = L.combina(o('rojo', 'negro', 'blanco')); a.equal(bien.nivel, 'Combina muy bien'); a.equal(bien.porque, 'El rojo se luce y el negro y el blanco lo acompañan.');
  a.match(L.combina(o('blanco', 'azul marino', 'café')).porque, /neutros/); a.ok(L.combina(o('rosado', 'verde oliva', 'blanco')).porque.startsWith('Rosado y verde oliva se llevan bien; el blanco equilibra'));
  a.ok(L.combina(o('rojo', 'azul', 'blanco')).nota > L.combina(o('morado', 'rojo', 'blanco')).nota); // mezclilla = neutro
  a.ok(L.juntar(o('blanco', 'negro', 'blanco')).nota > L.juntar(o('negro', 'azul marino', 'negro')).nota); a.match(L.combina(o('blanco', 'negro', 'blanco')).porque, /zapatos repiten el color de la camisa/);
  const uso = L.combina(o('blanco', 'negro', 'negro', { s: { ocasiones: ['formal'] }, z: { ocasiones: ['deporte'] } })); a.equal(uso.ok, false); a.match(uso.porque, /misma ocasión/);
  a.equal(L.combina(o('blanco', 'negro', 'negro', { s: { ocasiones: ['trabajo'] }, z: { ocasiones: ['casual'] } })).ok, true);
  a.equal(L.combina(o('blanco', 'negro', 'negro', { i: { nombre: 'Jogger gris' }, z: { nombre: 'Tacones negros' } })).ok, false);
  a.equal(L.combina([...o('blanco', 'negro', 'negro', { s: { ocasiones: ['formal'] } }), P('g', 'gorra')]).ok, false);
  a.match(L.combina(o('', 'negro', 'negro')).porque, /Póngale color a: camisa/); a.match(L.combina(o('blanco', 'negro', 'negro', { s: { ocasiones: ['trabajo'] }, i: { ocasiones: ['trabajo', 'salir'] } })).porque, /para el trabajo/);
  for (const x of L.COLORES) for (const y of L.COLORES) for (const z of L.COLORES) { const c = L.combina(o(x, y, z)); a.ok(c.nota >= 0 && c.nota <= 1 && c.nivel && c.porque && !/undefined|null/.test(c.porque), [x, y, z, c.porque].join()); }
  a.equal(L.combina(o('rojo', 'negro', 'verde')).ok, false); a.match(L.combina(o('negro', 'azul marino', 'negro')).porque, /falta contraste/);
});
test('generar: nunca choca, no repite hasta agotar, vacío si nada combina', () => {
  const pr = L.COLORES.flatMap((c, i) => [P('s' + i, 'superior', { color: c }), P('i' + i, 'inferior', { color: c }), P('z' + i, 'calzado', { color: c }), P('g' + i, 'gorra', { color: c }), P('c' + i, 'accesorio', { color: c })]), m = M(pr);
  for (let k = 0; k < 60; k++) { const [x] = L.sugerir({ prendas: pr, hoy: '2026-12-22', semilla: 'g' + k, n: 1, estricto: true }); a.ok(L.combina(x.map(id => m.get(id))).ok); a.ok(L.combina(x.map(id => m.get(id))).nota >= 0.68, x.join()); }
  const chico = [P('s1', 'superior', { color: 'rojo' }), P('s2', 'superior', { color: 'blanco' }), P('i1', 'inferior', { color: 'verde' }), P('i2', 'inferior')], mc = M(chico), v = [];
  for (let x; (x = L.sugerir({ prendas: chico, hoy: '2026-12-22', semilla: v.length, n: 1, estricto: true, evitar: v })[0]);) v.push(L.nucleo(x, mc));
  a.deepEqual(v.sort(), ['i1+s2', 'i2+s1', 'i2+s2']);
  const mal = [chico[0], chico[2]]; a.deepEqual(L.sugerir({ prendas: mal, hoy: '2026-12-22', estricto: true }), []); a.equal(L.sugerir({ prendas: mal, hoy: '2026-12-22' }).length, 1);
});

test('hora de 12 y cielo para todos los códigos', () => {
  for (const [h, m, s] of [[0, 5, '12:05 a. m.'], [9, 0, '9:00 a. m.'], [12, 0, '12:00 p. m.'], [22, 47, '10:47 p. m.']]) a.equal(L.hora(new Date(2026, 11, 22, h, m)).join(' '), s);
  for (const c of [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99]) for (const d of [true, false]) { const [t, i] = L.cielo(c, d); a.ok(t && t.length <= 15, c + t); a.match(i, /^i-/); }
  a.deepEqual(L.cielo(0, false), ['Despejado', 'i-luna']); a.equal(L.cielo(81)[0], 'Aguaceros'); a.equal(L.cielo(75)[0], 'Nieve'); a.equal(L.cielo(63)[0], 'Lluvia');
});

// tela de mentira: 256 x 256, sin fondo por fuera del cuadro
const tela = (f, borde = 24) => { const n = 256, d = new Uint8ClampedArray(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (x >= borde && y >= borde && x < n - borde && y < n - borde) d.set([...f(x, y), 255], (y * n + x) * 4); return d; };
test('estampado: rayas, cuadros y puntos sí; liso, arrugas y logo no', () => {
  const v = f => L.verEstampado(tela(f), 256, 256), W = [235, 235, 230], N = [30, 40, 80], pliegue = (x, y) => 12 * Math.sin((x + y / 3) / 22);
  a.equal(v((x, y) => y % 24 < 12 ? W : N), true); a.equal(v((x, y) => (x % 20 < 10) ^ (y % 20 < 10) ? W : [170, 30, 40]), true); a.equal(v((x, y) => Math.hypot(x % 18 - 9, y % 18 - 9) < 4 ? W : N), true);
  a.equal(v(() => [120, 60, 60]), false); a.equal(v((x, y) => [120, 60, 60].map(c => c + pliegue(x, y))), false); a.equal(v((x, y) => x > 105 && x < 150 && y > 70 && y < 100 && x % 8 < 4 ? W : N), false);
});
test('estampado: foto con fondo o casi vacía no se adivina', () => {
  a.equal(L.verEstampado(tela(() => [9, 9, 9], 0), 256, 256), null); a.equal(L.verEstampado(new Uint8ClampedArray(256 * 256 * 4), 256, 256), null);
});
test('estampado: dos no van juntos, uno sí, y los accesorios no cuentan', () => {
  const s = P('s', 'superior', { color: 'blanco', estampado: true }), i = P('i', 'inferior', { estampado: true }), z = P('z', 'calzado');
  const c = L.combina([s, i, z]); a.equal(c.ok, false); a.equal(c.porque, 'Camisa blanca y Pantalón negro tienen estampado. Mejor solo uno.');
  a.equal(L.combina([s, { ...i, estampado: false }, z]).ok, true); a.equal(L.combina([s, P('i', 'inferior'), z]).ok, true); a.equal(L.combina([s, P('i', 'inferior'), P('c', 'accesorio', { estampado: true })]).ok, true);
});
test('sugerir: con opciones lisas nunca junta dos estampados', () => {
  const pr = ropa.map(p => ({ ...p, estampado: ['s1', 's2', 'i1', 'i2', 'ab', 'g'].includes(p.id) })), m = M(pr);
  for (let k = 0; k < 40; k++) for (const clima of ['', 'lluvia']) for (const o of L.sugerir({ prendas: pr, hoy: '2026-12-22', semilla: k, clima })) a.ok(o.filter(id => m.get(id).estampado).length < 2, o.join());
});
test('estampado pasa en respaldo y etiquetas solo si es sí o no', () => {
  a.equal(L.etiquetas({ cat: 'superior', estampado: true }).estampado, true); a.equal(L.etiquetas({ cat: 'superior', estampado: false }).estampado, false); a.ok(!('estampado' in L.etiquetas({ cat: 'superior', estampado: 'si' })));
});

const dato = x => ({ temp: 22, siente: 22, cod: 2, dia: true, max: 25, min: 17, agua: 10, ...x });
test('clima de hoy: lluvia, calor, fresco o nada', () => {
  const c = (x, h = 9) => L.climaDe(dato(x), h).clima;
  a.equal(c({ cod: 61 }), 'lluvia'); a.equal(c({ cod: 95 }), 'lluvia'); a.equal(c({ cod: 53 }), 'lluvia'); a.equal(c({ agua: 70 }), 'lluvia'); a.equal(c({ agua: 70 }, 20), ''); // de noche, la lluvia del día ya pasó
  a.equal(c({ siente: 30, max: 31 }), 'calor'); a.equal(c({ siente: 16, max: 19 }), 'fresco'); a.equal(c({ siente: 17, max: 27 }, 7), ''); // amanece frío y luego calienta
  a.equal(c({ siente: 17, max: 27 }, 21), 'fresco'); a.equal(c({}), ''); a.equal(c({ siente: null, max: null, agua: null, temp: 29 }), 'calor');
  a.deepEqual(L.climaDe(null, 9), { clima: '', porque: '' });
  a.equal(L.climaDe(dato({ cod: 61 }), 9).porque, 'Está lloviendo'); a.equal(L.climaDe(dato({ agua: 70 }), 9).porque, 'Puede llover: 70 %'); a.equal(L.climaDe(dato({ temp: 18, siente: 16, max: 19 }), 9).porque, 'Hace fresco'); a.equal(L.climaDe(dato({ temp: 29, siente: 30, max: 31 }), 9).porque, 'Hace calor');
});
test('clima suave: prefiere, pero nunca deja sin ideas', () => {
  const base = { hoy: '2026-12-22', clima: 'lluvia', suave: true }, pr = ropa.map(p => p.id === 's1' ? { ...p, climas: ['lluvia'] } : p.cat === 'superior' ? { ...p, climas: ['calor'] } : p);
  for (let k = 0; k < 20; k++) { const [o] = L.sugerir({ ...base, prendas: pr, semilla: k }); a.ok(o.includes('s1') && o.includes('ab'), o.join()); }
  const calor = ropa.map(p => ({ ...p, climas: ['calor'] })); a.equal(L.sugerir({ ...base, prendas: calor }).length, 3); a.equal(L.sugerir({ ...base, suave: false, prendas: calor }).length, 0);
});
test('clima suave: si ningún abrigo combina, va sin abrigo', () => {
  const pr = [P('s', 'superior', { color: 'rojo' }), P('i', 'inferior'), P('ab', 'abrigo', { color: 'verde' })], q = { prendas: pr, hoy: '2026-12-22', clima: 'lluvia', estricto: true };
  a.deepEqual(L.sugerir({ ...q, suave: true }), [['s', 'i']]); a.deepEqual(L.sugerir(q), []);
  a.deepEqual(L.sugerir({ ...q, suave: true, prendas: [pr[0], pr[1], P('ab', 'abrigo')] }), [['ab', 's', 'i'].sort((x, y) => ['s', 'ab', 'i'].indexOf(x) - ['s', 'ab', 'i'].indexOf(y))]);
});
test('clima suave: con calor no saca abrigo', () => {
  for (let k = 0; k < 20; k++) for (const o of L.sugerir({ prendas: ropa, hoy: '2026-12-22', clima: 'calor', suave: true, semilla: k })) a.ok(!o.includes('ab'));
});

// ---------- pasar cambios entre aparatos
const cam = { id: 'a', nombre: 'Camisa', color: 'rojo', sucia: false };
test('sellar: lo nuevo nace con hora; al editar solo se marca lo que cambió', () => {
  a.deepEqual(L.sellar(undefined, cam, 100), { _: 100 });
  a.deepEqual(L.sellar({ ...cam, m: { _: 100 } }, { nombre: 'Blusa', color: 'rojo' }, 200), { _: 100, nombre: 200 });
  a.deepEqual(L.sellar({ ...cam, m: { _: 100, nombre: 500 } }, { nombre: 'Blusa' }, 200), { _: 100, nombre: 501 }); // reloj atrasado: la última edición igual gana
});
test('fundir: gana lo último de cada campo y no se pierde lo del otro', () => {
  const tel = { ...cam, nombre: 'Blusa', m: { nombre: 200 } }, tab = { ...cam, sucia: true, m: { sucia: 300 } };
  const x = L.fundir(tab, tel), y = L.fundir(tel, tab);
  a.equal(x.nombre, 'Blusa'); a.ok(!('sucia' in x)); a.equal(y.sucia, true); a.ok(!('nombre' in y));
  a.equal(L.fundir({ ...tab, ...x }, tel), null); // repetir el mismo archivo no hace nada
});
test('fundir: un respaldo viejo o sin horas no pisa nada', () => {
  a.equal(L.fundir({ ...cam, nombre: 'Blusa', m: { nombre: 200 } }, cam), null); a.equal(L.fundir({ ...cam, nombre: 'Blusa' }, cam), null);
  a.equal(L.fundir({ ...cam, nombre: 'Blusa', m: { nombre: 200 } }, { ...cam, m: { nombre: 150 } }), null);
});
test('fundir: completa un dato que faltaba y nunca toca id ni foto', () => {
  a.equal(L.fundir(cam, { ...cam, estampado: true }).estampado, true);
  const x = L.fundir({ ...cam, img: 'mia' }, { ...cam, id: 'b', img: 'suya', nombre: 'Z', m: { nombre: 5 } }); a.equal(x.nombre, 'Z'); a.ok(!('img' in x) && !('id' in x));
});
test('borrado: gana sobre ediciones, pero no sobre algo creado después', () => {
  a.equal(L.estaBorrado(cam, undefined), false); a.equal(L.estaBorrado(cam, 100), true);
  a.equal(L.estaBorrado({ ...cam, m: { _: 50, sucia: 900 } }, 100), true); a.equal(L.estaBorrado({ ...cam, m: { _: 101 } }, 100), false);
});
test('juntarBorrados: la hora más nueva; lo raro se bota', () => {
  a.deepEqual(L.juntarBorrados({ prendas: { x: 5, y: 9 } }, { prendas: { x: 7, y: 2, '../z': 4, w: 'hoy' }, dias: { '2026-12-01': 3 }, otra: { q: 1 } }), { prendas: { x: 7, y: 9 }, outfits: {}, dias: { '2026-12-01': 3 } });
  a.deepEqual(L.juntarBorrados(undefined, null), { prendas: {}, outfits: {}, dias: {} });
  a.deepEqual(L.horas({ _: 5, nombre: 'x', color: -1, sucia: 8 }), { _: 5, sucia: 8 });
});
test('resumen de lo restaurado', () => {
  const r = x => L.resumenRestaurar({ prendas: 0, outfits: 0, dias: 0, cambios: 0, borrados: 0, ...x });
  a.equal(r(), 'Ya estaba al día'); a.equal(r({ prendas: 1 }), 'Volvió 1 prenda'); a.equal(r({ prendas: 5, outfits: 1, dias: 2 }), 'Volvieron 5 prendas, 1 outfit, 2 días');
  a.equal(r({ cambios: 2, borrados: 1 }), 'Pasaron 2 cambios, 1 borrado'); a.equal(r({ cambios: 1 }), 'Pasó 1 cambio');
});
