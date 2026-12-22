// node test/e2e.cjs <carpeta de fotos> <carpeta de capturas>
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const [, , FOTOS, SAL] = process.argv, APP = path.join(__dirname, '../app');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' };
const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' blob:";
const blobs = new Map();
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  if (u.startsWith('/_blob/')) { if (q.method === 'PUT') { const b = []; q.on('data', x => b.push(x)).on('end', () => { blobs.set(u, [Buffer.concat(b), q.headers['content-type']]); r.end(); }); return; } const b = blobs.get(u); if (!b) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', b[1]); return r.end(b[0]); }
  const f = path.join(APP, u === '/' ? 'index.html' : u); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); r.setHeader('content-security-policy', CSP); r.end(fs.readFileSync(f));
});
const mock = ({ claude, semilla }) => {
  const d = new Map(Object.entries(semilla || {})), oy = new Set(), congela = x => Object.freeze(structuredClone(x)), meta = { fromCache: false, hasPendingWrites: false };
  const snap = p => ({ id: p.split('/').pop(), exists: d.has(p), data: () => d.has(p) ? congela(d.get(p)) : undefined, metadata: meta });
  const avisa = () => oy.forEach(f => setTimeout(f)); window.__db = d; window.__llamadas = [];
  const doc = p => { if (p.split('/').length % 2) throw new TypeError('par'); return { id: p.split('/').pop(), get: async () => snap(p), set: async x => { if (window.__falla) { window.__falla--; throw { code: 'unavailable', message: 'x' }; } if (x === undefined || JSON.stringify(x) === undefined) throw { code: 'invalid_argument' }; await new Promise(r => setTimeout(r, 30)); d.set(p, JSON.parse(JSON.stringify(x))); avisa(); }, update: async x => { if (!d.has(p)) throw { code: 'invalid_argument', message: p }; d.set(p, { ...d.get(p), ...JSON.parse(JSON.stringify(x)) }); avisa(); }, delete: async () => { d.delete(p); avisa(); }, onSnapshot: f => { const g = () => f(snap(p)); oy.add(g); setTimeout(g, 50); return () => oy.delete(g); } }; };
  const col = c => ({ doc: id => doc(c + '/' + id), limit() { return this; }, onSnapshot: f => { const g = () => f({ docs: [...d.keys()].filter(k => k.startsWith(c + '/')).sort().map(snap), metadata: meta }); oy.add(g); setTimeout(g, 50); return () => oy.delete(g); } });
  let n = 0; const sample = () => {}; sample.limits = async () => ({ maxPromptBytes: 1, images: { maxCount: 5 } });
  sample.json = async (p, o) => { window.__llamadas.push([p, o.images.length]); if (claude === 'no') throw { code: 'not_granted', message: 'no' }; await new Promise(r => setTimeout(r, 200)); return o.images.map(() => window.__etq[n++]); };
  const caps = { db: { doc, collection: col }, sample: claude === 'nada' ? null : sample, assets: { upload: async b => { const id = 'a' + Math.random().toString(16).slice(2); await fetch('/_blob/' + id, { method: 'PUT', body: b, headers: { 'content-type': b.type } }); return { id, url: '/_blob/' + id, sizeBytes: b.size, contentType: b.type }; }, delete: async () => ({ deleted: true }), list: async () => ({ assets: [], usage: { files: 1, bytes: 4200000, maxFiles: 9, maxBytes: 1e9 } }) }, downloads: { save: async x => { window.__bajado = await x.data.text(); } } };
  window.claude = { use: async k => caps[k] ?? null };
};
const E = (nombre, cat, color, marca = '', ocasiones = ['casual'], climas = ['calor', 'fresco', 'lluvia']) => ({ nombre, cat, color, marca, ocasiones, climas });
const ROPA = [['shirt', 0, E('Camisa floreada', 'superior', 'blanco', 'Zara')], ['shirt', 3, E('Camisa gris oscuro', 'superior', 'gris', '', ['trabajo', 'casual'])], ['t-shirt', 0, E('Camiseta terracota', 'superior', 'naranja')], ['pants', 0, E('Pantalón estampado', 'inferior', 'negro')], ['pants', 3, E('Buzo gris', 'inferior', 'gris', 'Adidas')], ['shorts', 0, E('Short beige', 'inferior', 'beige', "Levi's")], ['shorts', 3, E('Pantaloneta azul', 'inferior', 'azul marino', 'Nike', ['deporte'])], ['shoes', 0, E('Zapatos azules', 'calzado', 'azul marino')], ['shoes', 3, E('Mocasines verdes', 'calzado', 'verde oliva')], ['outwear', 0, E('Jacket gris', 'abrigo', 'gris', 'Columbia')], ['hat', 0, E('Gorra de cuero', 'gorra', 'negro')], ['dress', 3, E('Vestido celeste', 'entero', 'celeste')]];
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://127.0.0.1:${srv.address().port}/`, b = await chromium.launch(), errs = [];
  const abrir = async (op = {}, dev = devices['iPhone 13']) => { const c = await b.newContext({ ...dev, locale: 'es-CR', colorScheme: op.tema || 'light' }), p = await c.newPage(); p.setDefaultTimeout(6000); await p.addInitScript(mock, op); await p.addInitScript(e => { window.__etq = e; }, ROPA.map(x => x[2])); p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_(FAILED|TUNNEL|CERT)|not_granted/.test(m.text() + m.location().url)) errs.push(m.text() + ' ' + m.location().url); }); await p.goto(url); return p; };
  const foto = (p, n) => p.screenshot({ path: `${SAL}/${n}.png` }), db = p => p.evaluate(() => Object.fromEntries(window.__db)), ancho = async (p, d) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'se sale a lo ancho: ' + d);
  const p = await abrir(); await p.getByText('Cuelgue su primera prenda').waitFor(); await foto(p, '01-vacio');
  // agregar con recorte real
  const arch = ROPA.map(([d, i]) => path.join(FOTOS, d, fs.readdirSync(path.join(FOTOS, d)).sort()[i]));
  await p.click('#nav [data-a=agregar]'); await foto(p, '02-agregar'); const t0 = Date.now();
  await p.setInputFiles('#fotos', arch.slice(0, 11)); await p.locator('.nueva').nth(10).waitFor();
  await p.locator('[data-f=nombre]').first().fill('Mi camisa favorita'); // lo escrito a mano no se pisa
  await p.getByRole('button', { name: 'Guardar 11' }).waitFor({ timeout: 90000 }); console.log('11 fotos recortadas y etiquetadas en', Date.now() - t0, 'ms');
  await foto(p, '03-cola'); assert.equal(await p.locator('.estado.mal').count(), 0); assert.equal(await p.locator('[data-f=nombre]').first().inputValue(), 'Mi camisa favorita');
  assert.ok((await p.evaluate(() => window.__llamadas.map(x => x[1]))).every(n => n <= 5));
  await p.evaluate(() => { window.__falla = 1; }); await p.locator('#ag-guardar').dblclick(); await p.locator('#v-closet .prenda').nth(10).waitFor(); let d = await db(p);
  assert.equal(Object.keys(d).filter(k => k.startsWith('prendas/')).length, 11); await p.waitForTimeout(400); await foto(p, '04-closet'); await ancho(p, 'closet');
  await p.fill('#buscar', 'camion'); await p.getByText('Nada calza').waitFor(); await p.fill('#buscar', 'pantalon'); assert.ok(await p.locator('#rejilla .prenda').count() >= 1); await p.fill('#buscar', '');
  // hoy
  await p.click('#nav a[href="#hoy"]'); await p.locator('.colgado').nth(2).waitFor(); await p.waitForTimeout(800); await foto(p, '05-hoy'); await ancho(p, 'hoy');
  const antes = await p.locator('#hoy-outfits').innerHTML(); await p.click('[data-a=otras]'); assert.notEqual(await p.locator('#hoy-outfits').innerHTML(), antes);
  await p.locator('#hoy-chips').getByText('Lluvia').click(); assert.match(await p.locator('#hoy-outfits').innerHTML(), /Jacket gris/);
  await p.locator('[data-a=puesto]').first().click(); await p.getByText('Mandar a lavar').click(); await p.getByText('Ropa sucia: 2').waitFor(); await p.waitForTimeout(500); await foto(p, '06-puesto');
  d = await db(p); const h = Object.keys(d).find(k => k.startsWith('dias/')); assert.equal(d[h].usado, true);
  await p.click('[data-a=lavar]'); await p.getByText('Todo limpio').waitFor();
  // armar
  await p.click('#nav a[href="#outfits"]'); await p.getByText('Todavía no hay outfits').waitFor(); await p.locator('#v-outfits header [data-a=armar]').click();
  await p.locator('#ar-prendas .prenda').first().click(); await p.locator('#ar-cats').getByText('Pantalones').click(); await p.locator('#ar-prendas .prenda').nth(1).click(); assert.equal(await p.locator('#ar-lienzo img').count(), 2);
  await p.click('[data-a=completar]'); assert.ok(await p.locator('#ar-lienzo img').count() >= 3); await p.waitForTimeout(400); await foto(p, '07-armar');
  await p.fill('#ar-nombre', 'Domingo <b>'); await p.click('#ar-guardar'); await p.getByText('Ponerlo mañana').click(); await p.getByText(/Planeado para/).waitFor(); await p.locator('.tarjeta').first().waitFor(); assert.equal(await p.locator('.tarjeta b').first().textContent(), 'Domingo <b>'); await foto(p, '08-outfits');
  // calendario
  await p.click('#nav a[href="#calendario"]'); await p.locator('.dia .flat').nth(1).waitFor(); await p.waitForTimeout(400); await foto(p, '09-calendario'); await ancho(p, 'calendario');
  await p.locator('.dia').nth(3).click(); await p.waitForTimeout(400); await foto(p, '10-dia'); await p.locator('.opciones .tarjeta').first().click(); await p.locator('.dia .flat').nth(2).waitFor();
  for (let i = 0; i < 13; i++) await p.click('[data-n="1"]'); assert.match(await p.locator('#mes-titulo').textContent(), /202[78]/);
  // prenda: precio, datos, borrar
  await p.click('#nav a[href="#closet"]'); await p.locator('#closet-cats').getByText('Pantalones').click(); await p.locator('#rejilla .prenda').nth(1).click(); await p.locator('#hoja summary').click(); await p.fill('#p-edita', '₡18 500'); await foto(p, '11-prenda'); await p.click('[data-a=guardarPrenda]'); await p.getByText('Guardado', { exact: true }).waitFor();
  d = await db(p); assert.ok(Object.values(d).some(x => x.precio === 18500)); await p.locator('#closet-cats').getByText('Todo').click();
  await p.goto(url + '#datos'); await p.locator('.cifras').waitFor(); await p.waitForTimeout(300); await p.screenshot({ path: `${SAL}/12-datos.png`, fullPage: true }); await ancho(p, 'datos');
  await p.click('[data-a=respaldar]'); await p.getByText('Respaldo listo.').waitFor(); const resp = await p.evaluate(() => window.__bajado); fs.writeFileSync(SAL + '/respaldo.json', resp); assert.equal(JSON.parse(resp).prendas.filter(x => x.foto.startsWith('data:image/png')).length, 11);
  await p.click('#nav a[href="#outfits"]'); const o = Object.values(await db(p)).find(x => x.fav === false); await p.click('#nav a[href="#closet"]'); await p.locator(`.prenda[data-id="${o.prendas[0]}"]`).click(); await p.click('[data-a=borrarPrenda]'); await p.click('[data-a=borrarPrenda]'); await p.getByText('Prenda borrada').waitFor(); assert.ok(!Object.values(await db(p)).find(x => x.fav === false).prendas.includes(o.prendas[0]));
  // sesión 2: tema oscuro, restaurar respaldo, Claude negado, escritorio
  const q = await abrir({ claude: 'no', tema: 'dark' }, { viewport: { width: 1280, height: 860 } }); await q.goto(url + '#datos'); await q.setInputFiles('#restaurar', SAL + '/respaldo.json'); await q.getByText('Volvieron 11 prendas').waitFor({ timeout: 20000 }); await q.goto(url + '#hoy'); await q.getByText('Puesto hoy').waitFor(); await q.click('[data-a=noPuesto]'); await q.locator('.colgado').nth(2).waitFor(); await q.waitForTimeout(900); await foto(q, '13-oscuro'); await ancho(q, 'oscuro');
  await q.click('#nav [data-a=agregar]'); fs.writeFileSync(SAL + '/mala.jpg', 'no soy foto'); await q.setInputFiles('#fotos', [arch[11], SAL + '/mala.jpg']); await q.getByText('Claude no está disponible aquí').waitFor({ timeout: 30000 }); await q.getByText('No pude abrir esta foto').waitFor(); assert.ok(await q.locator('#ag-guardar').isDisabled());
  await q.locator('.nueva').first().getByRole('button', { name: 'Entero', exact: true }).click(); await q.getByRole('button', { name: 'Guardar 1' }).click(); await q.getByText(/1 prenda colgada/).first().waitFor(); await foto(q, '14-parcial'); await q.locator('[data-a=descartar]').click(); await q.locator('#agregar [data-a=cerrar]').click();
  await q.locator('#v-hoy [data-a=retocar]').first().click(); await q.waitForTimeout(400); await foto(q, '15-mesa-ancha');
  console.log('errores de página:', errs.length ? errs : 'ninguno'); await b.close(); srv.close(); assert.equal(errs.length, 0); console.log('TODO PASA');
})().catch(e => { console.error(e); process.exit(1); });
