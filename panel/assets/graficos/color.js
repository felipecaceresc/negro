/* Selector de color propio del generador. Reemplaza al del navegador en todos los <input type="color">
   del editor: el campo sigue guardando un HEX (lo que usa el dibujo), y la paleta del proyecto guarda
   además el nombre de la muestra, si es tinta plana y sus valores CMYK exactos para el PDF.

   Paleta: PR.style.paleta = [{hex:'#rrggbb', nombre:'', plana:false, cmyk:[c,m,y,k] (0–100)}]
   El editor entrega: window.COLOR_PALETA() → arreglo (lo crea si falta), window.COLOR_CAMBIO() → guardar,
   window.COLOR_REEMPLAZAR(viejo, nuevo) → cambia un HEX en todo el proyecto. */

/* ---------- conversiones ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hexNorm = h => { h = String(h || '').trim().replace(/^#/, ''); if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, c => c + c); return /^[0-9a-f]{6}$/i.test(h) ? '#' + h.toLowerCase() : null; };
const hexARgb = h => { h = hexNorm(h) || '#000000'; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
const rgbAHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
// Conversión simple (sin perfil de color): sirve de respaldo; para imprenta, el CMYK se escribe a mano
function rgbACmyk(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return [0, 0, 0, 100];
  return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map(v => Math.round(v * 100));
}
const cmykARgb = (c, m, y, k) => [c, m, y].map(v => 255 * (1 - v / 100) * (1 - k / 100));
function rgbAHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
}
function hsvARgb(h, s, v) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5) * 255, f(3) * 255, f(1) * 255];
}

/* ---------- paleta ---------- */
const paleta = () => (window.COLOR_PALETA ? window.COLOR_PALETA() : []);
const muestraDe = hex => { const h = hexNorm(hex); return h ? paleta().find(m => m.hex === h) || null : null; };
// CMYK de un HEX para el PDF: el de la paleta si existe; si no, la conversión simple
const cmykDe = hex => { const m = muestraDe(hex); return m && m.cmyk ? m.cmyk : rgbACmyk(...hexARgb(hex)); };

/* ---------- interfaz ---------- */
(() => {
  if (document.getElementById('csel-css')) return;
  const s = document.createElement('style'); s.id = 'csel-css';
  s.textContent = `.csel,.csel *{box-sizing:border-box}
.csel{position:fixed;z-index:200;width:268px;background:#fff;border:1px solid #bbb;border-radius:8px;box-shadow:0 8px 28px rgba(0,0,0,.18);padding:10px;font-size:12px;color:#111}
.csel h4{margin:0 0 6px;font-size:11px;font-weight:600;color:#666;text-transform:uppercase;letter-spacing:.04em}
.csel .pal{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:10px}
.csel .pal button{width:20px;height:20px;border-radius:3px;border:1px solid rgba(0,0,0,.2);padding:0;cursor:pointer;position:relative}
.csel .pal button.on{outline:2px solid #2f6fde;outline-offset:1px}
.csel .pal button.plana::after{content:'';position:absolute;right:-3px;bottom:-3px;width:7px;height:7px;border-radius:50%;background:#fff;border:1.5px solid #555}
.csel .pal .vacia{color:#888}
.csel .sv{display:flex;gap:8px;margin-bottom:8px}
.csel .area{position:relative;width:216px;height:130px;border-radius:4px;cursor:crosshair;touch-action:none}
.csel .area i,.csel .tono i{position:absolute;pointer-events:none}
.csel .area i{width:12px;height:12px;margin:-6px 0 0 -6px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.5)}
.csel .tono{position:relative;width:14px;height:130px;border-radius:4px;cursor:ns-resize;touch-action:none;background:linear-gradient(to bottom,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)}
.csel .tono i{left:-2px;right:-2px;height:4px;margin-top:-2px;border:1.5px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.5);border-radius:2px}
.csel .fila{display:grid;grid-template-columns:42px repeat(4,1fr);gap:4px;align-items:center;margin-bottom:4px}
.csel .fila span{color:#666}
.csel input[type=number],.csel input[type=text]{width:100%;padding:3px 4px;border:1px solid #ccc;border-radius:4px;font:inherit;font-size:12px;min-width:0}
.csel input[type=number]{-moz-appearance:textfield}
.csel input::-webkit-outer-spin-button,.csel input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.csel .muestra{border-top:1px solid #eee;margin-top:8px;padding-top:8px;display:grid;gap:6px}
.csel label.chk{display:flex;align-items:center;gap:6px}
.csel .acc{display:flex;gap:6px;flex-wrap:wrap}
.csel .acc button,.csel .gotero{font:inherit;font-size:12px;padding:3px 8px;border:1px solid #bbb;border-radius:4px;background:#fafafa;cursor:pointer}
.csel .acc button.pri{background:#111;color:#fff;border-color:#111}
.csel .acc .quitar{margin-left:auto;border:0;background:none;color:#b3261e;text-decoration:underline;padding:3px 0}
.csel .prev{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.csel .prev b{width:28px;height:28px;border-radius:4px;border:1px solid rgba(0,0,0,.2);flex:none}
.csel .prev small{color:#666;line-height:1.3}
.csel .nota{color:#777;font-size:11px;line-height:1.35}`;
  document.head.appendChild(s);
})();

let _csel = null;
function cerrarSelectorColor() { if (_csel) { _csel.el.remove(); document.removeEventListener('pointerdown', _csel.fuera, true); _csel = null; } }

function abrirSelectorColor(input) {
  cerrarSelectorColor();
  const esc = t => String(t).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  // Estado: hex que se ve; cmyk exacto si se escribió a mano; muestra de la paleta que se está editando
  let hex = hexNorm(input.value) || '#000000';
  let sel = muestraDe(hex);
  let cmyk = sel && sel.cmyk ? sel.cmyk.slice() : rgbACmyk(...hexARgb(hex));
  let hsv = rgbAHsv(...hexARgb(hex));
  let nombre = sel ? sel.nombre || '' : '', plana = sel ? !!sel.plana : false;

  const el = document.createElement('div'); el.className = 'csel';
  el.innerHTML = `<h4>Paleta del proyecto</h4><div class="pal"></div>
    <div class="sv"><div class="area"><i></i></div><div class="tono"><i></i></div></div>
    <div class="prev"><b></b><small></small>${window.EyeDropper ? '<button type="button" class="gotero" title="Tomar un color de la pantalla">Cuentagotas</button>' : ''}</div>
    <div class="fila"><span>HEX</span><input type="text" data-c="hex" style="grid-column:span 4" maxlength="7"></div>
    <div class="fila"><span>RGB</span><input type="number" data-c="r" min="0" max="255"><input type="number" data-c="g" min="0" max="255"><input type="number" data-c="b" min="0" max="255"><i></i></div>
    <div class="fila"><span>CMYK</span><input type="number" data-c="c" min="0" max="100"><input type="number" data-c="m" min="0" max="100"><input type="number" data-c="y" min="0" max="100"><input type="number" data-c="k" min="0" max="100"></div>
    <div class="muestra">
      <input type="text" data-c="nombre" placeholder="Nombre de la muestra (como en InDesign)">
      <label class="chk"><input type="checkbox" data-c="plana"> Tinta plana</label>
      <div class="acc"></div>
      <p class="nota" data-nota></p>
    </div>`;
  document.body.appendChild(el);
  const $c = k => el.querySelector(`[data-c="${k}"]`);
  const area = el.querySelector('.area'), tono = el.querySelector('.tono');

  // Ubicación: bajo el campo; si no cabe, arriba
  const r = input.getBoundingClientRect(), h = el.offsetHeight;
  el.style.left = clamp(r.left, 8, innerWidth - 276) + 'px';
  el.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';

  // Si el editor redibuja su panel, el campo original se reemplaza: se busca el nuevo en la misma posición
  const raiz = input.closest('#gen') || document, idx = [...raiz.querySelectorAll('input[type=color]')].indexOf(input);
  const aplicar = () => { // al campo del editor (dibujo en vivo)
    if (!input.isConnected) { const n = raiz.querySelectorAll('input[type=color]')[idx]; if (n) { input = n; _csel.input = n; } else return; }
    if (input.value !== hex) { input.value = hex; input.dispatchEvent(new Event('input', {bubbles: true})); input.dispatchEvent(new Event('change', {bubbles: true})); }
  };
  const pintarPaleta = () => {
    const p = paleta();
    el.querySelector('.pal').innerHTML = p.length
      ? p.map((m, i) => `<button type="button" data-i="${i}" class="${m.plana ? 'plana ' : ''}${m === sel ? 'on' : ''}" style="background:${m.hex}" title="${esc((m.nombre || m.hex) + (m.plana ? ' · tinta plana' : ''))}"></button>`).join('')
      : '<span class="vacia">Sin colores todavía. Define uno y agrégalo.</span>';
  };
  const pintar = (salvo) => {
    const [R, G, B] = hexARgb(hex);
    area.style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,${rgbAHex(...hsvARgb(hsv[0], 1, 1))})`;
    area.querySelector('i').style.cssText = `left:${hsv[1] * 100}%;top:${(1 - hsv[2]) * 100}%`;
    tono.querySelector('i').style.top = (hsv[0] / 360 * 100) + '%';
    el.querySelector('.prev b').style.background = hex;
    el.querySelector('.prev small').innerHTML = sel ? `<b style="all:unset;color:#111">${esc(sel.nombre || 'Sin nombre')}</b><br>${sel.plana ? 'Tinta plana' : 'Cuatricromía'} · en la paleta` : 'Color sin guardar en la paleta';
    const v = {hex, r: R, g: G, b: B, c: cmyk[0], m: cmyk[1], y: cmyk[2], k: cmyk[3]};
    for (const k in v) if (k !== salvo) $c(k).value = v[k];
    if (salvo !== 'nombre') $c('nombre').value = nombre;
    $c('plana').checked = plana;
    const cambiado = sel && (sel.hex !== hex || (sel.nombre || '') !== nombre || !!sel.plana !== plana || String(sel.cmyk) !== String(cmyk));
    el.querySelector('.acc').innerHTML = (!sel ? '<button type="button" class="pri" data-a="agregar">Agregar a la paleta</button>' : '')
      + (cambiado ? '<button type="button" class="pri" data-a="actualizar">Actualizar muestra</button>' : '')
      + (sel ? '<button type="button" class="quitar" data-a="quitar">Quitar de la paleta</button>' : '');
    el.querySelector('[data-nota]').textContent = cambiado && sel.hex !== hex
      ? 'Al actualizar, el color cambia en todos los gráficos del proyecto que lo usan.'
      : plana ? 'En el PDF sale como tinta plana con este nombre. En InDesign se asocia a la muestra del mismo nombre.' : '';
    pintarPaleta();
  };
  // Cambios desde el área, la barra o RGB/HEX: el CMYK se recalcula. Desde CMYK: se conserva exacto.
  const desdeRgb = (rgb, salvo) => { hex = rgbAHex(...rgb); hsv = rgbAHsv(...hexARgb(hex)); cmyk = rgbACmyk(...hexARgb(hex)); pintar(salvo); aplicar(); };
  const desdeHsv = () => { hex = rgbAHex(...hsvARgb(...hsv)); cmyk = rgbACmyk(...hexARgb(hex)); pintar(); aplicar(); };

  const arrastre = (zona, fn) => zona.addEventListener('pointerdown', e => {
    e.preventDefault(); zona.setPointerCapture(e.pointerId);
    const mover = ev => { const b = zona.getBoundingClientRect(); fn(clamp((ev.clientX - b.left) / b.width, 0, 1), clamp((ev.clientY - b.top) / b.height, 0, 1)); };
    mover(e); zona.onpointermove = mover; zona.onpointerup = () => { zona.onpointermove = null; };
  });
  arrastre(area, (x, y) => { hsv = [hsv[0], x, 1 - y]; desdeHsv(); });
  arrastre(tono, (x, y) => { hsv = [Math.min(y * 360, 359.9), hsv[1], hsv[2]]; desdeHsv(); });

  $c('hex').addEventListener('input', e => { const h = hexNorm(e.target.value); if (h) desdeRgb(hexARgb(h), 'hex'); });
  ['r', 'g', 'b'].forEach(k => $c(k).addEventListener('input', e => { desdeRgb(['r', 'g', 'b'].map(x => clamp(+$c(x).value || 0, 0, 255)), k); }));
  ['c', 'm', 'y', 'k'].forEach(k => $c(k).addEventListener('input', () => {
    cmyk = ['c', 'm', 'y', 'k'].map(x => clamp(Math.round(+$c(x).value || 0), 0, 100));
    hex = rgbAHex(...cmykARgb(...cmyk)); hsv = rgbAHsv(...hexARgb(hex)); pintar(k); aplicar();
  }));
  $c('nombre').addEventListener('input', e => { nombre = e.target.value.trim().slice(0, 80); pintar('nombre'); });
  $c('plana').addEventListener('change', e => { plana = e.target.checked; pintar(); });

  const gotero = el.querySelector('.gotero');
  if (gotero) gotero.onclick = async () => { try { const r = await new EyeDropper().open(); desdeRgb(hexARgb(r.sRGBHex)); } catch (e) {} };

  el.querySelector('.pal').addEventListener('click', e => {
    const b = e.target.closest('button[data-i]'); if (!b) return;
    sel = paleta()[+b.dataset.i]; hex = sel.hex; cmyk = sel.cmyk ? sel.cmyk.slice() : rgbACmyk(...hexARgb(hex));
    hsv = rgbAHsv(...hexARgb(hex)); nombre = sel.nombre || ''; plana = !!sel.plana; pintar(); aplicar();
  });
  el.querySelector('.acc').addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    const p = paleta();
    if (a.dataset.a === 'agregar') {
      const otra = muestraDe(hex);
      if (otra) { sel = otra; } else { sel = {hex, nombre, plana, cmyk: cmyk.slice()}; p.push(sel); }
    } else if (a.dataset.a === 'actualizar') {
      const viejo = sel.hex;
      if (viejo !== hex && muestraDe(hex) && muestraDe(hex) !== sel) { el.querySelector('[data-nota]').textContent = 'Ya hay otra muestra con ese color en la paleta.'; return; }
      Object.assign(sel, {hex, nombre, plana, cmyk: cmyk.slice()});
      if (viejo !== hex && window.COLOR_REEMPLAZAR) window.COLOR_REEMPLAZAR(viejo, hex);
    } else if (a.dataset.a === 'quitar') {
      p.splice(p.indexOf(sel), 1); sel = null; nombre = ''; plana = false;
    }
    if (window.COLOR_CAMBIO) window.COLOR_CAMBIO();
    pintar();
  });

  const fuera = e => { if (!el.contains(e.target) && e.target !== input) cerrarSelectorColor(); };
  document.addEventListener('pointerdown', fuera, true);
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); cerrarSelectorColor(); } });
  _csel = {el, fuera, input};
  pintar();
}

// Todos los <input type="color"> dentro de `raiz` abren este selector en vez del del navegador
function usarSelectorColor(raiz) {
  raiz.addEventListener('click', e => {
    const i = e.target.closest('input[type=color]'); if (!i) return;
    e.preventDefault();
    if (_csel && _csel.input === i) { cerrarSelectorColor(); return; }
    abrirSelectorColor(i);
  }, true);
  raiz.addEventListener('keydown', e => {
    const i = e.target.closest && e.target.closest('input[type=color]');
    if (i && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrirSelectorColor(i); }
  }, true);
}
