// node test/pasar.cjs <capturas>: dos aparatos se pasan ediciones y borrados con el respaldo, en las dos direcciones
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const SAL = process.argv[2], WEB = path.join(__dirname, '../web'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(WEB, q.url.split('?')[0].replace(/^\/mi-closet\//, '') || 'index.html'); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/mi-closet/`, b = await chromium.launch(), errs = [];
  const nuevo = async d => { const c = await b.newContext({ ...devices[d], locale: 'es-CR' }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.stack)); await c.route('https://api.open-meteo.com/**', r => r.abort()); await p.goto(url); await p.getByText('Cuelgue su primera prenda').waitFor(); await p.evaluate(() => { navigator.canShare = () => false; }); return p; };
  const base = p => p.evaluate(() => new Promise(si => { const r = indexedDB.open('mi-closet', 1); r.onsuccess = () => { const q = {}; r.result.transaction('docs').objectStore('docs').openCursor().onsuccess = e => { const k = e.target.result; if (!k) return si(q); q[k.key] = k.value; k.continue(); }; }; }));
  const fotos = p => p.evaluate(async () => (await (await caches.open('mi-closet-fotos')).keys()).length);
  const baja = async (p, n) => { await p.goto(url + '#datos'); await p.click('[data-a=respaldar]'); const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Guardar archivo' }).click()]); await d.saveAs(`${SAL}/${n}.json`); await p.getByText('Respaldo listo.').waitFor(); };
  const sube = async (p, n, dice) => { await p.goto(url + '#datos'); await p.setInputFiles('#restaurar', `${SAL}/${n}.json`); await p.locator('#tostada').getByText(dice, { exact: true }).waitFor(); };
  const abre = async (p, id) => { await p.goto(url + '#closet'); await p.locator(`.prenda[data-id=${id}]`).click(); await p.locator('#hoja[open]').waitFor(); await p.waitForTimeout(400); };
  const borra = async (p, id) => { await abre(p, id); await p.click('[data-a=borrarPrenda]'); await p.waitForTimeout(300); await p.click('[data-a=borrarPrenda]'); await p.getByText('Prenda borrada').waitFor(); };
  const nombra = async (p, id, n) => { await abre(p, id); await p.locator('#hoja input[data-f=nombre]').fill(n); await p.click('[data-a=guardarPrenda]'); await p.getByText('Guardado', { exact: true }).waitFor(); };

  // respaldo de la versión vieja, sin horas: los dos arrancan de ahí
  const tel = await nuevo('iPhone 11 Pro Max'), tab = await nuevo('iPad (gen 7)');
  fs.writeFileSync(SAL + '/p0.json', await tel.evaluate(() => {
    const k = document.createElement('canvas'); k.width = 200; k.height = 240; k.getContext('2d').fillRect(20, 20, 160, 200); const foto = k.toDataURL('image/png');
    const P = (id, cat) => ({ id, cat, color: 'negro', nombre: id, marca: '', ocasiones: [], climas: [], creada: '2026-12-01', orden: 1, sucia: false, foto });
    return JSON.stringify({ app: 'mi-closet', version: 1, prendas: [P('camisa', 'superior'), P('blusa', 'superior'), P('jeans', 'inferior'), P('gorra', 'gorra')], outfits: [{ id: 'o1', nombre: 'Uno', prendas: ['camisa', 'jeans'], ocasion: '', fav: false, orden: 1 }, { id: 'o2', nombre: 'Solo gorra', prendas: ['gorra'], ocasion: '', fav: false, orden: 2 }], dias: [{ id: '2026-12-10', prendas: ['camisa', 'jeans'], usado: true }] });
  }));
  for (const p of [tel, tab]) { await sube(p, 'p0', 'Volvieron 4 prendas, 2 outfits, 1 día'); await sube(p, 'p0', 'Ya estaba al día'); }
  const listas = p => p.waitForFunction(() => new Promise(si => { const r = indexedDB.open('mi-closet', 1); r.onsuccess = () => { r.result.transaction('docs').objectStore('docs').getAll().onsuccess = e => si(e.target.result.filter(x => 'estampado' in x).length >= 3); }; })); await listas(tel); await listas(tab);

  // teléfono: edita camisa, borra gorra (y su outfit). iPad: ensucia la misma camisa, borra blusa
  await nombra(tel, 'camisa', 'Camisa buena'); await borra(tel, 'gorra'); await abre(tab, 'camisa'); await tab.click('[data-a=sucia]'); await tab.waitForTimeout(300); await borra(tab, 'blusa');
  await baja(tel, 'p1'); await sube(tab, 'p1', 'Pasaron 1 cambio, 2 borrados. 1 prenda que borró aquí no volvió'); await tab.screenshot({ path: SAL + '/p1.png' });
  await baja(tab, 'p2'); await sube(tel, 'p2', 'Pasaron 1 cambio, 1 borrado');
  for (const p of [tel, tab]) { const d = await base(p); assert.deepEqual(Object.keys(d).filter(k => !k.startsWith('ajustes')).sort(), ['dias/2026-12-10', 'outfits/o1', 'prendas/camisa', 'prendas/jeans']); assert.equal(d['prendas/camisa'].nombre, 'Camisa buena'); assert.equal(d['prendas/camisa'].sucia, true); assert.equal(await fotos(p), 2); }
  await sube(tab, 'p1', '1 prenda que borró aquí no volvió'); await sube(tel, 'p2', 'Ya estaba al día'); // repetir no cambia nada

  // un respaldo viejo no revive ni pisa; con “Traer” sí vuelve, y pasa al otro
  await sube(tel, 'p0', '2 prendas que borró aquí no volvieron'); assert.equal((await base(tel))['prendas/camisa'].nombre, 'Camisa buena');
  await tel.locator('#tostada').getByRole('button', { name: 'Traer' }).click(); await tel.getByText('Volvieron 2 prendas, 1 outfit', { exact: true }).waitFor(); assert.equal(await fotos(tel), 4);
  await baja(tel, 'p3'); await sube(tab, 'p3', 'Volvieron 2 prendas, 1 outfit'); assert.equal((await base(tab))['prendas/camisa'].nombre, 'Camisa buena');

  // borrar un día y una prenda de un outfit
  await tab.goto(url + '#calendario'); await tab.locator('#v-calendario [data-id="2026-12-10"], #v-calendario [data-d="2026-12-10"]').first().click(); await tab.locator('[data-a=quitarDia]').click(); await tab.getByText('Quitado').waitFor(); await borra(tab, 'jeans');
  await baja(tab, 'p4'); await sube(tel, 'p4', 'Pasaron 1 cambio, 2 borrados'); const f = await base(tel); assert.ok(!f['dias/2026-12-10'] && !f['prendas/jeans']); assert.deepEqual(f['outfits/o1'].prendas, ['camisa']);
  console.log('errores:', errs.length ? errs : 'ninguno'); assert.equal(errs.length, 0); console.log('PASAR PASA'); await b.close(); srv.close(); process.exit(0);
})().catch(e => { console.error(String(e.stack).slice(0, 1500)); process.exit(1); });
