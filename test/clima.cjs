// node test/clima.cjs <capturas>: hora y clima en Hoy, con Open-Meteo simulado
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const SAL = process.argv[2], WEB = path.join(__dirname, '../web'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(WEB, q.url.split('?')[0].replace(/^\/mi-closet\//, '') || 'index.html'); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/mi-closet/`, b = await chromium.launch(), errs = [];
  const abrir = async (o, hora) => {
    const c = await b.newContext({ ...devices['iPhone 11 Pro Max'], deviceScaleFactor: 1, locale: 'es-CR', timezoneId: 'America/Costa_Rica', ...o }), api = { n: 0, urls: [], modo: 'bien' };
    await c.route('https://api.open-meteo.com/**', r => { api.n++; api.urls.push(new URL(r.request().url())); return api.modo === 'mal' ? r.fulfill({ status: 500, body: '' }) : r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { current: { time: '2026-12-22T22:45', interval: 900, temperature_2m: 19.6, apparent_temperature: 21.2, weather_code: 61, is_day: 0 }, daily: { time: ['2026-12-22'], temperature_2m_max: [27.3], temperature_2m_min: [17.8], precipitation_probability_max: [64] } } }); });
    const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.stack)); if (hora) await p.clock.install({ time: new Date(hora) }); await p.goto(url); return [c, p, api];
  };
  const boton = p => p.locator('#hoy-clima');
  await Promise.all([
    (async () => { // ubicación, detalle, se recuerda al volver, falla sin perder lo reciente
      const [c, p, api] = await abrir({ geolocation: { latitude: 9.934712, longitude: -84.087512 }, permissions: ['geolocation'] });
      assert.match(await p.locator('#hoy-hora').innerText(), /^\d{1,2}:\d\d\s*[ap]\. m\.$/); await boton(p).getByText('Poner clima').waitFor(); assert.equal(api.n, 0); await p.screenshot({ path: SAL + '/c0.png' });
      await boton(p).click(); await p.screenshot({ path: SAL + '/c1.png' }); await p.click('[data-a=ubicar]'); await boton(p).getByText('20°').waitFor(); assert.match(await boton(p).innerText(), /Lluvia ligera/); await p.waitForFunction(() => !hoja.open);
      assert.equal(api.urls[0].searchParams.get('latitude'), '9.93'); assert.equal(api.urls[0].searchParams.get('longitude'), '-84.09'); await p.screenshot({ path: SAL + '/c2.png' });
      await boton(p).click(); await p.getByText('Se siente como 21°').waitFor(); await p.getByText('Hoy entre 18° y 27°, 64 % de probabilidad de lluvia').waitFor(); await p.waitForTimeout(150); await p.screenshot({ path: SAL + '/c3.png' });
      await p.reload(); await boton(p).getByText('20°').waitFor(); await p.waitForTimeout(300); assert.equal(api.n, 1); // reciente: no vuelve a pedir
      api.modo = 'mal'; await boton(p).click(); await p.locator('[data-a=ciudad][data-v=Liberia]').click(); await p.getByText('El clima no respondió').waitFor(); await boton(p).getByText('Sin clima').waitFor();
      api.modo = 'bien'; await p.locator('[data-a=ciudad][data-v=Cartago]').click(); await boton(p).getByText('20°').waitFor(); assert.equal(api.urls.at(-1).searchParams.get('latitude'), '9.86'); await c.close();
    })(),
    (async () => { // sin permiso: ofrece ciudades. Pantalla chica y oscura
      const [c, p] = await abrir({ ...devices['iPhone SE (3rd gen)'], deviceScaleFactor: 1, colorScheme: 'dark', permissions: [] }); await p.evaluate(() => { navigator.geolocation.getCurrentPosition = (s, n) => n({ code: 1 }); });
      await boton(p).click(); await p.click('[data-a=ubicar]'); await p.getByText('Sin permiso de ubicación. Escoja una ciudad.').waitFor(); await p.locator('[data-a=ciudad][data-v="Limón"]').click(); await boton(p).getByText('20°').waitFor(); await p.waitForTimeout(150); await p.screenshot({ path: SAL + '/c4.png' });
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.ahora').scrollWidth <= document.querySelector('.ahora').clientWidth)); await c.close();
    })(),
    (async () => { // el reloj camina, cambia el día y el clima se renueva
      const [c, p, api] = await abrir({}, '2026-12-22T23:58:30-06:00'); assert.match(await p.locator('#hoy-hora').innerText(), /11:58/); await boton(p).click(); await p.locator('[data-a=ciudad][data-v="San José"]').click(); await boton(p).getByText('20°').waitFor();
      await p.clock.runFor(40e3); assert.match(await p.locator('#hoy-hora').innerText(), /11:59\s*p/); await p.clock.runFor(61e3); assert.match(await p.locator('#hoy-hora').innerText(), /12:00\s*a/); await p.clock.runFor(100); assert.match(await p.locator('#hoy-fecha').innerText(), /miércoles 23 de diciembre/i);
      assert.equal(api.n, 1); await p.clock.runFor(16 * 60e3); assert.equal(api.n, 2);
      api.modo = 'mal'; await p.clock.runFor(60 * 60e3); assert.match(await boton(p).innerText(), /20°/); await p.clock.runFor(80 * 60e3); assert.match(await boton(p).innerText(), /Sin clima/); assert.ok(api.n < 40); await c.close(); // tras 2 h ya no es "actual"
    })(),
  ]);
  console.log('errores:', errs.length ? errs : 'ninguno'); assert.equal(errs.length, 0); console.log('CLIMA PASA'); await b.close(); srv.close(); process.exit(0);
})().catch(e => { console.error(String(e.stack).slice(0, 1200)); process.exit(1); });
