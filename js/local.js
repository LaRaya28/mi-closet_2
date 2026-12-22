// Versión instalable: pone los datos en IndexedDB y las fotos en Cache Storage, con la misma forma que usa js/datos.js.
window.miClosetLocal = true;
{
  const FOTOS = 'mi-closet-fotos', listo = (async () => {
    navigator.storage?.persist?.().catch(() => {});
    const bd = await new Promise((si, no) => { const r = indexedDB.open('mi-closet', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs'); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
    const datos = new Map(), oyentes = new Set(), meta = { fromCache: false, hasPendingWrites: false };
    await new Promise((si, no) => { const r = bd.transaction('docs').objectStore('docs').openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return si(); datos.set(c.key, c.value); c.continue(); }; r.onerror = () => no(r.error); });
    const escribir = (p, v) => new Promise((si, no) => {
      const t = bd.transaction('docs', 'readwrite'), o = t.objectStore('docs'); v === undefined ? o.delete(p) : o.put(v, p);
      t.oncomplete = () => { v === undefined ? datos.delete(p) : datos.set(p, v); si(); oyentes.forEach(f => f()); };
      t.onabort = t.onerror = () => no({ code: t.error?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unavailable', message: String(t.error) });
    });
    const foto = p => ({ id: p.split('/').pop(), exists: datos.has(p), data: () => datos.has(p) ? structuredClone(datos.get(p)) : undefined, metadata: meta });
    const oir = f => { oyentes.add(f); queueMicrotask(f); return () => oyentes.delete(f); };
    const limpio = x => JSON.parse(JSON.stringify(x));
    const doc = p => ({ id: p.split('/').pop(), get: async () => foto(p), set: x => escribir(p, limpio(x)), update: async x => { if (!datos.has(p)) throw { code: 'invalid_argument', message: 'no existe ' + p }; await escribir(p, { ...datos.get(p), ...limpio(x) }); }, delete: () => escribir(p), onSnapshot: f => oir(() => f(foto(p))) });
    const collection = c => ({ doc: id => doc(c + '/' + id), limit() { return this; }, onSnapshot: f => oir(() => f({ docs: [...datos.keys()].filter(k => k.startsWith(c + '/')).sort().map(foto), metadata: meta })) });
    return { doc, collection };
  })();
  const dir = id => new URL('_foto/' + encodeURIComponent(id), location.href).href;
  const assets = {
    async upload(b) {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { await (await caches.open(FOTOS)).put(dir(id), new Response(b, { headers: { 'content-type': b.type, 'content-length': String(b.size) } })); } catch (e) { throw { code: e?.name === 'QuotaExceededError' ? 'quota_or_state' : 'store_unavailable', message: String(e) }; }
      return { id, url: '_foto/' + id, sizeBytes: b.size, contentType: b.type };
    },
    delete: async id => ({ deleted: await (await caches.open(FOTOS)).delete(dir(id)) }),
    async list() { const e = await navigator.storage?.estimate?.(); return { assets: [], usage: e?.quota ? { files: 0, maxFiles: 0, bytes: e.usage || 0, maxBytes: e.quota } : null }; },
  };
  // Compartir necesita un toque fresco: por eso primero se arma y luego sale el botón.
  const downloads = {
    save: ({ filename, data }) => new Promise((si, no) => {
      const d = document.createElement('dialog'), f = new File([data], filename, { type: data.type }); d.className = 'hoja';
      d.innerHTML = '<h2>Respaldo listo</h2><p class="nota" style="margin:8px 0 16px"></p><div class="fila"><button class="btn">Guardar archivo</button><button class="btn suave">Cancelar</button></div>';
      d.querySelector('p').textContent = `${(f.size / 1e6).toFixed(1).replace('.', ',')} MB. Escoja “Guardar en Archivos” y déjelo en iCloud Drive.`;
      const [ok, x] = d.querySelectorAll('button'), fin = g => { d.close(); d.remove(); g(); };
      x.onclick = () => fin(() => no({ code: 'cancelled' })); d.oncancel = () => fin(() => no({ code: 'cancelled' }));
      ok.onclick = async () => {
        try { if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return fin(si); } } catch (e) { if (e.name === 'AbortError') return; }
        const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); fin(si);
      };
      document.body.append(d); d.showModal();
    }),
  };
  // Versión nueva recién bajada: se estrena de una vez, salvo que haya algo a medias.
  if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (performance.now() < 15000 && !document.querySelector('dialog[open]')) location.reload(); });
  // Las fotos las sirve sw.js: hay que esperar a que tome el control antes de abrir los datos.
  const sw = (async () => {
    if (!navigator.serviceWorker) throw new Error('sin service worker');
    await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await Promise.race([new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })), new Promise(r => setTimeout(r, 3000))]);
  })();
  const caps = { db: () => Promise.all([listo, sw]).then(x => x[0]), assets: () => assets, downloads: () => downloads };
  window.claude = { use: async k => { try { return caps[k] ? await caps[k]() : null; } catch (e) { console.error(k, e); return null; } } };
}
