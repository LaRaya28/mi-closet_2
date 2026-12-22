// Movimiento: hundir al tocar, deslizar al cambiar de pestaña, aparecer y salir. Solo scale, translate y opacity.
// Con "Reducir movimiento" en el teléfono, nada se mueve.
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const SUAVE = 'cubic-bezier(.22,.8,.3,1)', REBOTE = 'cubic-bezier(.34,1.45,.5,1)', HOJA = 'cubic-bezier(.32,.72,0,1)';
const PESTANAS = ['hoy', 'closet', 'outfits', 'calendario', 'datos'];
const TOCABLE = 'button, a.btn, a.ico, a.resumen, #nav a, label.btn, label.soltar';
const fondo = b => b.matches('.prenda, .tarjeta, .dia, .linea, .resumen, .soltar') ? 0.97 : b.matches('.ico, #nav a, #nav button') ? 0.88 : 0.95;

export function botones() {
  let b = null, hundir = null, reloj = 0, tinte = null, sitio = '';
  const bajar = () => { hundir = b.animate({ scale: [1, fondo(b)] }, { duration: 110, easing: 'ease-out', fill: 'forwards' }); };
  const subir = toque => {
    if (!b) return; clearTimeout(reloj); const f = fondo(b);
    if (hundir) { const s = getComputedStyle(b).scale; hundir.cancel(); b.animate({ scale: [s === 'none' ? 1 : s, 1] }, { duration: 280, easing: REBOTE }); }
    else if (toque) b.animate({ scale: [1, f, 1], offset: [0, 0.3, 1] }, { duration: 300, easing: 'ease-out' }); // toque muy rápido: igual se nota
    b = hundir = null;
  };
  addEventListener('pointerdown', e => {
    subir(); const x = e.target.closest?.(TOCABLE); if (!x || x.disabled || e.button || quieto.matches) return;
    b = x; const c = getComputedStyle(b); tinte = { backgroundColor: c.backgroundColor, color: c.color }; sitio = b.parentElement?.closest('[id]')?.id || '';
    reloj = setTimeout(bajar, 45); // si el dedo venía a deslizar la lista, no se hunde nada
  }, { passive: true });
  addEventListener('pointerup', () => subir(true), { passive: true });
  addEventListener('pointercancel', () => subir(), { passive: true });
  // Muchos botones se vuelven a dibujar al tocarlos: el nuevo sigue el movimiento y el color del viejo.
  addEventListener('click', e => {
    const x = e.target.closest?.(TOCABLE); if (!x || !e.detail || !tinte || quieto.matches) return; // e.detail 0 = teclado
    const antes = tinte, donde = sitio, sel = ['a', 'v', 'id'].filter(k => x.dataset[k] != null).map(k => `[data-${k}="${CSS.escape(x.dataset[k])}"]`).join(''); let n = 0; tinte = null;
    const buscar = () => {
      if (x.isConnected) return ++n < 8 && requestAnimationFrame(buscar);
      const y = sel && donde && document.getElementById(donde)?.querySelector(sel); if (!y) return;
      const c = getComputedStyle(y); y.animate({ scale: [fondo(y), 1] }, { duration: 280, easing: REBOTE });
      if (c.backgroundColor !== antes.backgroundColor) y.animate({ backgroundColor: [antes.backgroundColor, c.backgroundColor], color: [antes.color, c.color] }, { duration: 180, easing: 'ease-out' });
    };
    if (sel) requestAnimationFrame(buscar);
  });
}
let entrando = [];
export function pestana(de, a) {
  entrando.forEach(x => x.cancel()); entrando = []; if (!de || de === a || quieto.matches) return;
  const v = document.getElementById('v-' + a), dx = Math.sign(PESTANAS.indexOf(a) - PESTANAS.indexOf(de)) * 22;
  // en Hoy se mueve lo de adentro: el fondo vino llega de borde a borde
  const l = a === 'hoy' ? v.querySelectorAll('.vino > .cab, .fecha, .vino > .chips, .colgados, .pie-riel, .cuerpo') : [v];
  entrando = [...l].map(e => e.animate({ opacity: [0, 1], translate: [dx + 'px 0', '0 0'] }, { duration: 280, easing: SUAVE }));
  const i = document.querySelector(`#nav a[href="#${a}"] svg`); if (i) entrando.push(i.animate({ scale: [0.78, 1] }, { duration: 340, easing: REBOTE }));
}
export function aparecer(e, { x = 0, y = 0, escala = 1, desde = 0.15, ms = 220 } = {}) {
  if (e && !quieto.matches) e.animate({ opacity: [desde, 1], translate: [`${x}px ${y}px`, '0 0'], scale: [escala, 1] }, { duration: ms, easing: SUAVE });
}
/** Cierra un diálogo con salida. Solo para cuando la persona lo cierra sin nada más pendiente. */
export async function salir(d) {
  if (!d.open || d.saliendo) return; if (quieto.matches) return d.close();
  d.saliendo = true; const abajo = d.matches('.hoja') && innerWidth < 760, o = { duration: 190, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' }, l = [d.animate(abajo ? { translate: ['0 0', '0 100%'] } : { opacity: [1, 0], translate: ['0 0', '0 16px'] }, o)];
  try { l.push(d.animate({ opacity: [1, 0] }, { ...o, pseudoElement: '::backdrop' })); } catch {}
  await Promise.race([l[0].finished.catch(() => {}), new Promise(r => setTimeout(r, 300))]);
  d.close(); l.forEach(x => x.cancel()); d.saliendo = false;
}
