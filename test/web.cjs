// node test/web.cjs <fotos> <capturas>: la versión instalable, en una subcarpeta, con recarga y sin internet
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const [, , FOTOS, SAL] = process.argv, WEB = path.join(__dirname, '../web'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' }; let pedidos = [];
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0].replace(/^\/mi-closet\//, ''); pedidos.push(u); const f = path.join(WEB, u || 'index.html'); if (!q.url.startsWith('/mi-closet/') || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/mi-closet/`, b = await chromium.launch(), errs = [];
  const nuevo = async () => { const c = await b.newContext({ ...devices['iPhone 11 Pro Max'], locale: 'es-CR' }), p = await c.newPage(); p.setDefaultTimeout(7000); p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && errs.push(m.text() + m.location().url)); await p.goto(url); return [c, p]; };
  const fotos = [['shirt', 0], ['t-shirt', 0], ['pants', 0], ['pants', 3], ['shoes', 0]].map(([d, i]) => path.join(FOTOS, d, fs.readdirSync(path.join(FOTOS, d)).sort()[i])), CAT = ['Camisa', 'Camisa', 'Pantalón', 'Pantalón', 'Zapatos'];
  const [c, p] = await nuevo(); await p.getByText('Cuelgue su primera prenda').waitFor(); await p.click('#nav [data-a=agregar]'); assert.ok(await p.locator('#ag-claude').isHidden());
  await p.setInputFiles('#fotos', fotos); await p.waitForFunction(() => document.querySelectorAll('.nueva [data-a=verOriginal]').length === 5, null, { timeout: 40000 });
  for (let i = 0; i < 5; i++) await p.locator('.nueva').nth(i).getByRole('button', { name: CAT[i], exact: true }).click();
  await p.waitForTimeout(200); await p.screenshot({ path: SAL + '/w1.png' }); await p.getByRole('button', { name: 'Guardar 5' }).click(); await p.locator('#rejilla .prenda').nth(4).waitFor();
  const vistas = () => p.waitForFunction(() => { const i = [...document.querySelectorAll('#rejilla img')]; return i.length === 5 && i.every(x => x.complete && x.naturalWidth > 50); }); await vistas(); await p.screenshot({ path: SAL + '/w2.png' });
  await p.click('#nav a[href="#hoy"]'); await p.locator('[data-a=puesto]').first().click(); await p.getByText('Puesto hoy').waitFor(); assert.equal(pedidos.filter(x => x === 'lib/ort.wasm').length, 1);
  // cerrar, quitar internet, volver a abrir
  await c.setOffline(true); srv.closeAllConnections(); pedidos = []; await p.goto(url + '#closet'); await p.reload(); await p.locator('#rejilla .prenda').nth(4).waitFor(); await vistas(); assert.equal(pedidos.length, 0);
  await p.click('#nav [data-a=agregar]'); await p.setInputFiles('#fotos', fotos[0]); await p.locator('[data-a=verOriginal]').waitFor({ timeout: 30000 }); await p.locator('[data-a=descartar]').click(); await p.locator('#agregar [data-a=cerrar]').click(); // recorta sin internet
  await p.click('#nav a[href="#hoy"]'); await p.getByText('Puesto hoy').waitFor(); await p.screenshot({ path: SAL + '/w3.png' });
  await p.evaluate(() => { navigator.canShare = () => false; }); await p.goto(url + '#datos'); await p.click('[data-a=respaldar]'); const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Guardar archivo' }).click()]); await d.saveAs(SAL + '/w.json'); await p.getByText('Respaldo listo.').waitFor();
  const j = JSON.parse(fs.readFileSync(SAL + '/w.json')); assert.equal(j.prendas.filter(x => x.foto.length > 5000).length, 5); assert.equal(j.dias.length, 1);
  // teléfono nuevo: restaurar
  const [, q] = await nuevo(); await q.goto(url + '#datos'); await q.setInputFiles('#restaurar', SAL + '/w.json'); await q.getByText('Volvieron 5 prendas').waitFor({ timeout: 15000 }); await q.goto(url + '#hoy'); await q.getByText('Puesto hoy').waitFor();
  await q.goto(url + '#closet'); await q.locator('#rejilla .prenda').first().click(); await q.click('[data-a=borrarPrenda]'); await q.click('[data-a=borrarPrenda]'); await q.getByText('Prenda borrada').waitFor(); assert.equal(await q.evaluate(async () => (await (await caches.open('mi-closet-fotos')).keys()).length), 4);
  console.log('errores:', errs.length ? errs : 'ninguno'); assert.equal(errs.length, 0); console.log('WEB PASA'); await b.close(); srv.close(); process.exit(0);
})().catch(e => { console.error(String(e.stack).slice(0, 1200)); process.exit(1); });
