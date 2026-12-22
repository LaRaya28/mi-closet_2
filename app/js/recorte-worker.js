// Corre u2netp en el teléfono. Entra RGBA 320x320, sale máscara 320x320 (0-255).
import * as ort from '../lib/ort.js';
const base = new URL('../lib/', import.meta.url).href;
let sesion;
async function bajar(nombre, total, avance) {
  const r = await fetch(base + nombre);
  if (!r.ok) throw new Error('No bajó ' + nombre + ' (' + r.status + ')');
  if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const l = r.body.getReader(), partes = []; let n = 0;
  for (;;) { const { done, value } = await l.read(); if (done) break; partes.push(value); n += value.length; avance(Math.min(n, total)); }
  const s = new Uint8Array(n); let i = 0; for (const p of partes) s.set(p, i), i += p.length;
  return s;
}
function abrir() {
  return sesion ??= (async () => {
    const T = [10595041, 6099958], hecho = [0, 0];
    const av = i => n => { hecho[i] = n; postMessage({ avance: (hecho[0] + hecho[1]) / (T[0] + T[1]) }); };
    const [wasm, json] = await Promise.all([bajar('ort.wasm', T[0], av(0)), bajar('u2netp.json', T[1], av(1))]);
    const modelo = Uint8Array.from(atob(JSON.parse(new TextDecoder().decode(json)).onnx), c => c.charCodeAt(0));
    ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; // 1.18: última con wasm sin memoria compartida; la compartida revienta en iPhone
    ort.env.wasm.wasmPaths = { 'ort-wasm-simd.wasm': URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })) };
    return ort.InferenceSession.create(modelo, { executionProviders: ['wasm'] });
  })().catch(e => { sesion = null; throw e; });
}
onmessage = async ({ data: { n, rgba } }) => {
  try {
    const s = await abrir(), N = 320 * 320, x = new Float32Array(N * 3), M = [.485, .456, .406], D = [.229, .224, .225];
    let mx = 1; for (let i = 0; i < rgba.length; i++) if (i % 4 < 3 && rgba[i] > mx) mx = rgba[i];
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) x[c * N + i] = (rgba[i * 4 + c] / mx - M[c]) / D[c];
    const y = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, 320, 320]) }))[s.outputNames[0]].data;
    let a = Infinity, b = -Infinity; for (let i = 0; i < N; i++) { if (y[i] < a) a = y[i]; if (y[i] > b) b = y[i]; }
    const m = new Uint8Array(N); for (let i = 0; i < N; i++) m[i] = 255 * (y[i] - a) / (b - a + 1e-8);
    postMessage({ n, m }, [m.buffer]);
  } catch (e) { postMessage({ avance: 1 }); postMessage({ n, error: String(e?.message || e) }); }
};
