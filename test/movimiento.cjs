// node test/movimiento.cjs <respaldo.json>: botones, pestañas, hojas y "Reducir movimiento"
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const RESP = process.argv[2], WEB = path.join(__dirname, '../web'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(WEB, q.url.split('?')[0].replace(/^\/mi-closet\//, '') || 'index.html'); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/mi-closet/`, b = await chromium.launch(), errs = [];
  const abrir = async o => { const c = await b.newContext({ ...devices['iPhone 11 Pro Max'], deviceScaleFactor: 1, ...o }), p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.stack));
    await p.addInitScript(() => { window.__m = []; const a = Element.prototype.animate; Element.prototype.animate = function (k, o) { __m.push({ el: (this.id && '#' + this.id) || this.dataset?.a || this.className?.baseVal || this.className || this.tagName, a: this.dataset?.v, k: JSON.stringify(k), pseudo: o.pseudoElement }); return a.call(this, k, o); }; });
    await p.goto(url + '#datos'); await p.setInputFiles('#restaurar', RESP); await p.getByText(/Volvi/).waitFor(); await p.evaluate(() => { __m.length = 0; }); return p; };
  const mov = p => p.evaluate(() => __m.splice(0)), escala = l => l.evaluate(e => getComputedStyle(e).scale), pausa = (p, n) => p.waitForTimeout(n);
  await Promise.all([
    (async () => { const p = await abrir();
      // pestañas: a la derecha entra desde la derecha, y al revés
      await p.tap('#nav a[href="#calendario"]'); await pausa(p, 80); let m = await mov(p); assert.ok(m.some(x => x.el === '#v-calendario' && x.k.includes('"-22px 0"')), JSON.stringify(m)); // datos -> calendario
      await p.tap('#nav a[href="#hoy"]'); await pausa(p, 80); m = await mov(p); assert.ok(m.some(x => x.el === '#hoy-outfits' && x.k.includes('"-22px 0"')) && !m.some(x => x.el === '#v-hoy'));
      await p.tap('#nav a[href="#closet"]'); await pausa(p, 80); m = await mov(p); assert.ok(m.some(x => x.el === '#v-closet' && x.k.includes('"22px 0"'))); await pausa(p, 420); assert.equal(await p.locator('#v-closet').evaluate(e => getComputedStyle(e).opacity + getComputedStyle(e).translate), '1none');
      for (const v of ['outfits', 'hoy', 'calendario', 'closet']) p.evaluate(v => { location.hash = v; }, v); await pausa(p, 500); assert.equal(await p.locator('#v-closet').evaluate(e => e.getAnimations().length + getComputedStyle(e).opacity), '01'); await mov(p);
      // sostener hunde; soltar devuelve
      const caja = await p.locator('#nav [data-a=agregar]').boundingBox(), mas = p.locator('#nav [data-a=agregar]'); await p.mouse.move(caja.x + 20, caja.y + 20); await p.mouse.down(); await pausa(p, 220); assert.equal(await escala(mas), '0.88'); await p.mouse.move(5, 300); await p.mouse.up(); await pausa(p, 400); assert.equal(await escala(mas), 'none'); await mov(p);
      // toque rápido, y el botón redibujado sigue el color
      await p.locator('#closet-cats .chip').nth(1).tap(); await pausa(p, 120); m = await mov(p); assert.ok(m.filter(x => x.el === 'cat').length >= 2 && m.some(x => x.el === 'cat' && x.k.includes('backgroundColor')) && m.some(x => x.el === '#rejilla'), JSON.stringify(m));
      // deslizar la lista no hunde nada
      await p.evaluate(() => { const f = document.querySelector('#rejilla .prenda'); f.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); f.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })); }); await pausa(p, 120); assert.equal((await mov(p)).length, 0);
      // hoja: entra, sale animada y queda cerrada; se puede volver a abrir
      for (let i = 0; i < 2; i++) { await p.locator('#rejilla .prenda').first().tap(); assert.equal(await p.locator('#hoja').evaluate(e => getComputedStyle(e).animationName), 'sube'); await pausa(p, 420); await p.locator('#hoja [data-a=cerrar]').tap(); assert.equal(await p.locator('#hoja').evaluate(e => e.open), true); await p.waitForFunction(() => !hoja.open); assert.equal(await p.locator('#hoja').evaluate(e => e.getAnimations().length), 0); }
      await p.locator('#rejilla .prenda').first().tap(); await pausa(p, 400); await p.touchscreen.tap(200, 10); await p.waitForFunction(() => !hoja.open);
      // teclado: nunca anima el botón
      await mov(p); await p.locator('#closet-cats .chip').first().focus(); await p.keyboard.press('Enter'); await pausa(p, 150); assert.ok(!(await mov(p)).some(x => x.el === 'cat'));
      // mesa y generar
      await p.tap('#nav a[href="#outfits"]'); await p.locator('header [data-a=generar]').tap(); await p.locator('.veredicto').waitFor(); await pausa(p, 400); await mov(p); await p.tap('[data-a=otroGen]'); await pausa(p, 80); m = await mov(p); assert.ok(m.some(x => x.el === 'flat gen')); await p.tap('#hoja [data-a=cerrar]'); await p.waitForFunction(() => !hoja.open);
      await p.locator('header [data-a=armar]').tap(); await pausa(p, 300); await mov(p); await p.locator('#ar-prendas .prenda').first().tap(); await p.locator('#ar-lienzo img').waitFor(); m = await mov(p); assert.ok(m.some(x => x.k.includes('0.86')));
      await p.context().close(); })(),
    (async () => { const p = await abrir({ reducedMotion: 'reduce' });
      await p.tap('#nav a[href="#closet"]'); await p.locator('#closet-cats .chip').nth(1).tap(); await p.locator('#rejilla .prenda').first().tap(); assert.equal(await p.locator('#hoja').evaluate(e => getComputedStyle(e).animationName), 'none'); await p.locator('#hoja [data-a=cerrar]').tap(); await p.waitForFunction(() => !hoja.open); assert.deepEqual(await mov(p), []); await p.context().close(); })(),
  ]);
  console.log('errores:', errs.length ? errs : 'ninguno'); assert.equal(errs.length, 0); console.log('MOVIMIENTO PASA'); await b.close(); srv.close(); process.exit(0);
})().catch(e => { console.error(String(e.stack).slice(0, 1500)); process.exit(1); });
