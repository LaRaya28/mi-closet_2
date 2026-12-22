// node test/ideas.cjs <capturas>: ropa guardada antes del estampado, y clima en las ideas. Open-Meteo simulado
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const SAL = process.argv[2], WEB = path.join(__dirname, '../web'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(WEB, q.url.split('?')[0].replace(/^\/mi-closet\//, '') || 'index.html'); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/mi-closet/`, b = await chromium.launch(), errs = [];
  const c = await b.newContext({ ...devices['iPhone 11 Pro Max'], locale: 'es-CR', timezoneId: 'America/Costa_Rica' }), p = await c.newPage(); let cod = 61, siente = 20, max = 24, agua = 80;
  await c.route('https://api.open-meteo.com/**', r => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { current: { temperature_2m: siente, apparent_temperature: siente, weather_code: cod, is_day: 1 }, daily: { temperature_2m_max: [max], temperature_2m_min: [15], precipitation_probability_max: [agua] } } }));
  p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.stack)); await p.clock.install({ time: new Date('2026-12-22T10:00:00-06:00') }); await p.goto(url); await p.getByText('Cuelgue su primera prenda').waitFor();
  // un respaldo de la versión anterior: sin el dato de estampado
  const viejo = await p.evaluate(() => {
    const foto = (tipo, f) => { const k = document.createElement('canvas'); k.width = 500; k.height = 600; const x = k.getContext('2d'); x.fillStyle = f; x.fillRect(60, 40, 380, 520); x.fillStyle = '#f4f1ea'; if (tipo === 'rayas') for (let y = 50; y < 560; y += 44) x.fillRect(60, y, 380, 22); if (tipo === 'cuadros') for (let i = 0; i < 9; i++) for (let j = 0; j < 12; j++) if ((i + j) % 2) x.fillRect(60 + i * 42, 40 + j * 43, 42, 43); return k.toDataURL('image/png'); };
    const P = (id, cat, color, tipo, f, x) => ({ id, cat, color, nombre: '', marca: '', ocasiones: [], climas: [], creada: '2026-12-01', orden: 1, foto: foto(tipo, f), ...x });
    return JSON.stringify({ app: 'mi-closet', version: 1, outfits: [], dias: [], prendas: [P('rayas', 'superior', 'azul', 'rayas', '#2f62b8'), P('lisa', 'superior', 'blanco', 'liso', '#eee'), P('cuadros', 'inferior', 'negro', 'cuadros', '#17151a'), P('negro', 'inferior', 'negro', 'liso', '#17151a'), P('beige', 'inferior', 'beige', 'liso', '#dccbab'), P('zap', 'calzado', 'blanco', 'cuadros', '#777'), P('jacket', 'abrigo', 'gris', 'liso', '#8d8d92', { climas: ['fresco'] })] });
  });
  fs.writeFileSync(SAL + '/viejo.json', viejo); await p.goto(url + '#datos'); await p.setInputFiles('#restaurar', SAL + '/viejo.json'); await p.getByText('Volvieron 7 prendas').waitFor();
  const base = () => p.evaluate(() => new Promise(si => { const r = indexedDB.open('mi-closet', 1); r.onsuccess = () => { const o = r.result.transaction('docs').objectStore('docs'), q = {}; o.openCursor().onsuccess = e => { const k = e.target.result; if (!k) return si(q); if (k.key.startsWith('prendas/')) q[k.key.slice(8)] = k.value; k.continue(); }; }; }));
  for (let i = 0; i < 60 && Object.values(await base()).filter(x => 'estampado' in x).length < 6; i++) { await p.clock.runFor(100); await new Promise(r => setTimeout(r, 30)); }
  const d = await base(); assert.deepEqual(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.estampado])), { rayas: true, lisa: false, cuadros: true, negro: false, beige: false, zap: undefined, jacket: false }); assert.equal(d.jacket.color, 'gris'); assert.deepEqual(d.jacket.climas, ['fresco']);
  // lloviendo: el chip se marca solo, dice por qué y lleva abrigo; nunca dos estampados
  await p.goto(url + '#hoy'); await p.locator('#hoy-clima').click(); await p.locator('[data-a=ciudad][data-v="San José"]').click(); await p.getByText('Está lloviendo, va con abrigo').waitFor(); await p.clock.runFor(1000);
  const chip = k => p.locator(`#hoy-chips [data-v=${k}]`).getAttribute('aria-pressed'), ideas = () => p.locator('#hoy-outfits [data-a=puesto]').evaluateAll(l => l.map(x => x.dataset.ids.split(' '))); assert.equal(await chip('lluvia'), 'true'); await p.screenshot({ path: SAL + '/i1.png' });
  const revisa = async (abrigo, dos = false) => { const l = await ideas(); assert.ok(l.length); for (const o of l) { assert.ok(dos || !(o.includes('rayas') && o.includes('cuadros')), o.join()); assert.equal(o.includes('jacket'), abrigo, o.join()); } };
  for (let i = 0; i < 6; i++) { await revisa(true); await p.click('[data-a=otras]'); }
  // apagarlo a mano manda; generar también dice el porqué
  await p.click('#hoy-chips [data-v=lluvia]'); assert.equal(await chip('lluvia'), 'false'); await p.getByText('¿Qué se pone?').waitFor(); await revisa(false);
  await p.click('#nav a[href="#outfits"]'); await p.locator('#v-outfits header [data-a=generar]').click(); await p.getByText('Está lloviendo, va con abrigo.').waitFor(); await p.clock.runFor(1000); await p.screenshot({ path: SAL + '/i2.png' });
  for (let i = 0; i < 6; i++) { const o = await p.locator('#hoja .flat img').evaluateAll(l => l.map(x => x.dataset.pieza)); assert.ok(o.includes('jacket') && !(o.includes('rayas') && o.includes('cuadros'))); await p.click('[data-a=otroGen]'); } await p.locator('#hoja [data-a=cerrar]').click(); await p.clock.runFor(1000);
  // corregir a mano y que quede
  await p.click('#nav a[href="#closet"]'); await p.locator('.prenda[data-id=rayas]').click(); await p.clock.runFor(1000); assert.equal(await p.locator('#e-edita').isChecked(), true); await p.screenshot({ path: SAL + '/i3.png' }); await p.locator('#e-edita').uncheck(); await p.click('[data-a=guardarPrenda]'); await p.getByText('Guardado', { exact: true }).waitFor(); assert.equal((await base()).rayas.estampado, false);
  // al otro día vuelve a mandar el clima: ahora calor, sin abrigo
  cod = 0; siente = 29; max = 31; agua = 5; await p.clock.runFor(15 * 36e5); await p.click('#nav a[href="#hoy"]'); await p.clock.runFor(2000); await p.getByText('Hace calor').waitFor(); assert.equal(await chip('calor'), 'true'); await revisa(false, true); // rayas ya quedó como lisa
  console.log('errores:', errs.length ? errs : 'ninguno'); assert.equal(errs.length, 0); console.log('IDEAS PASA'); await b.close(); srv.close(); process.exit(0);
})().catch(e => { console.error(String(e.stack).slice(0, 1500)); process.exit(1); });
