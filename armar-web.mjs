// node armar-web.mjs -> carpeta web/ lista para subir a cualquier hosting estático
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
fs.rmSync('web', { recursive: true, force: true }); fs.cpSync('app', 'web', { recursive: true });
for (const f of ['letra.woff2', 'icono-180.png', 'icono-512.png']) fs.copyFileSync('web-extra/' + f, 'web/' + f);
fs.copyFileSync('web-extra/local.js', 'web/js/local.js');
let h = fs.readFileSync('app/index.html', 'utf8'); const cambia = (a, b) => { if (h.split(a).length !== 2) throw new Error('no calza: ' + a); h = h.replace(a, b); };
cambia('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Familjen+Grotesk:wght@400;500;600;700&display=swap">', `<meta name="robots" content="noindex"><meta name="theme-color" content="#5e1130"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icono-180.png"><link rel="icon" href="icono-180.png">
<style>@font-face{font-family:"Familjen Grotesk";src:url(letra.woff2) format("woff2");font-weight:400 700;font-display:swap}</style>`);
cambia('<script type="module" src="js/app.js"></script>', '<script src="js/local.js"></script>\n<script type="module" src="js/app.js"></script>');
h = h.replace(/<meta name="claude:search"[^>]*>\n/, ''); fs.writeFileSync('web/index.html', h);
fs.writeFileSync('web/manifest.webmanifest', JSON.stringify({ name: 'Mi clóset', short_name: 'Mi clóset', lang: 'es-CR', start_url: './', scope: './', display: 'standalone', background_color: '#5e1130', theme_color: '#5e1130', icons: [{ src: 'icono-180.png', sizes: '180x180', type: 'image/png' }, { src: 'icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }));
fs.writeFileSync('web/.nojekyll', '');
fs.writeFileSync('web/LICENCIAS.txt', 'U-2-Net (u2netp): Apache-2.0, github.com/xuebinqin/U-2-Net\nONNX Runtime Web 1.18.0: MIT, github.com/microsoft/onnxruntime\nFamiljen Grotesk: SIL OFL 1.1, github.com/familjen/Familjen-Grotesk\nDatos del clima: Open-Meteo.com, CC BY 4.0\n');
const l = []; const anda = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.posix.join(d, f.name); f.isDirectory() ? anda(p) : l.push(p); } }; anda('web');
const base = l.map(f => f.slice(4)).filter(f => !/^\.|LICENCIAS|\.wasm$|u2netp/.test(f)), v = createHash('sha256'); for (const f of base) v.update(fs.readFileSync('web/' + f));
fs.writeFileSync('web/sw.js', fs.readFileSync('web-extra/sw.js', 'utf8').replace('__VERSION__', v.digest('hex').slice(0, 10)).replace('__ARCHIVOS__', JSON.stringify(base)));
console.log('web/ lista', base.length, 'archivos base');
