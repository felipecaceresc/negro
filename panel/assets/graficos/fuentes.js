/* Selector de tipografías instaladas en el equipo. Usado en el modal de nuevo proyecto y en «Estilo del proyecto».
   Chrome y Edge permiten listar todas las fuentes del equipo (queryLocalFonts, con permiso del usuario).
   Firefox y Safari no: ahí se revisa una lista de familias habituales y se muestran solo las que están instaladas.
   Las familias del proyecto web de Adobe Fonts aparecen primero, en su propia sección. */
const FUENTES_COMUNES = ['Helvetica','Helvetica Neue','Arial','Arial Narrow','Avenir','Avenir Next','Avenir Next Condensed','Futura','Futura PT','Gill Sans','Optima',
 'Georgia','Times','Times New Roman','Baskerville','Big Caslon','Didot','Bodoni 72','Palatino','Hoefler Text','Cochin','Charter','Iowan Old Style','Seravek',
 'American Typewriter','Menlo','Monaco','Courier New','Verdana','Tahoma','Trebuchet MS','Lucida Grande','SF Pro Text','SF Pro Display','Rockwell','Copperplate',
 'DIN Alternate','DIN Condensed','DIN Pro','DIN Next','Myriad Pro','Minion Pro','Adobe Garamond Pro','Adobe Caslon Pro','Garamond','EB Garamond','Univers','Univers Next',
 'Frutiger','Akzidenz-Grotesk','Neue Haas Grotesk','Neue Haas Unica','Neue Helvetica','Proxima Nova','Gotham','Gotham Rounded','Montserrat','Roboto','Roboto Condensed',
 'Open Sans','Lato','Source Sans Pro','Source Sans 3','Source Serif Pro','IBM Plex Sans','IBM Plex Serif','IBM Plex Mono','Inter','Work Sans','Raleway','Nunito Sans',
 'Fira Sans','PT Sans','PT Serif','Merriweather','Playfair Display','Libre Franklin','Libre Baskerville','Brandon Grotesque','Museo Sans','Calibri','Cambria','Segoe UI',
 'Franklin Gothic','ITC Franklin Gothic','Century Gothic','Graphik','Circular','Apercu','Aktiv Grotesk','Benton Sans','Acumin Pro','Noto Sans','Noto Serif','Barlow',
 'Manrope','DM Sans','Chivo','Archivo','Space Grotesk','Bricolage Grotesque','Avenir LT Std','Trade Gothic','Trade Gothic Next','News Gothic','Akkurat','Calibre',
 'Sohne','Söhne','GT America','GT Walsheim','Lyon Text','Tiempos Text','Freight Text Pro','Mercury Text','Sentinel','Whitney','Knockout','Ideal Sans'];

/* ---------- Adobe Fonts (proyecto web conectado en «Tipografías Adobe Fonts») ----------
   window.ADOBE_FONTS lo escribe el servidor: {familias:[{nombre, web, caras:[{peso, estilo, src}]}]}.
   Cada familia se registra además con su nombre de computador (p. ej. «Proxima Nova» además de
   «proxima-nova»), para que el estilo, el SVG exportado e InDesign usen el mismo nombre. */
const ADOBE = (window.ADOBE_FONTS && window.ADOBE_FONTS.familias) || [];
const adobeDe = f => { const k = String(f || '').trim().toLowerCase(); return ADOBE.find(a => a.nombre.toLowerCase() === k || a.web.toLowerCase() === k) || null; };
const fuenteAdobe = f => !!adobeDe(f);
(() => {
  if (!ADOBE.length || !window.FontFace) return;
  for (const a of ADOBE) for (const c of a.caras) {
    try { document.fonts.add(new FontFace(a.nombre, c.src, {weight: String(c.peso), style: c.estilo})); } catch (e) {}
  }
})();
// Carga las variantes de una familia de Adobe (se cargan solas al usarse; esto sirve para esperar el dibujo)
function cargarAdobe(f) {
  const a = adobeDe(f); if (!a) return Promise.resolve();
  return Promise.all(a.caras.map(c => document.fonts.load(`${c.estilo === 'italic' ? 'italic ' : ''}${c.peso} 16px '${a.nombre}'`).catch(() => {})));
}
// Para el PNG: el SVG se dibuja como imagen y ahí el navegador no usa las fuentes web de la página,
// así que se incrustan como datos solo para rasterizar. El SVG exportado no las lleva (solo el nombre).
const _adobeDatos = {};
async function adobeDatos(url) {
  if (!_adobeDatos[url]) _adobeDatos[url] = fetch(url, {mode: 'cors', credentials: 'omit'}).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
    .then(b => new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = ko; fr.readAsDataURL(b); }));
  return _adobeDatos[url];
}
async function incrustarAdobe(svg) {
  const t = svg.toLowerCase(), usadas = ADOBE.filter(a => { const n = a.nombre.toLowerCase(); return t.includes(`'${n}'`) || t.includes(`&apos;${n}&apos;`) || t.includes(`&#39;${n}&#39;`); });
  if (!usadas.length) return svg;
  let css = '';
  for (const a of usadas) for (const c of a.caras) {
    const m = c.src.match(/url\(\s*["']?([^"')]+)["']?\s*\)\s*format\(\s*["']?woff2/i) || c.src.match(/url\(\s*["']?([^"')]+)/i);
    if (!m) continue;
    try { css += `@font-face{font-family:'${a.nombre}';src:url(${await adobeDatos(m[1])});font-weight:${c.peso};font-style:${c.estilo}}`; } catch (e) {}
  }
  return css ? svg.replace(/(<svg[^>]*>)/, `$1<defs><style><![CDATA[${css}]]></style></defs>`) : svg;
}

/* ---------- Versalitas ----------
   Con font-synthesis desactivado, una fuente sin versalitas dibuja las minúsculas igual con o sin
   small-caps: si el ancho no cambia, no las trae. Resultado: true / false / null (fuente no disponible). */
const _versalitas = {};
function tieneVersalitas(f) {
  const k = String(f || '').trim().toLowerCase();
  if (!k) return null;
  if (k in _versalitas) return _versalitas[k];
  _versalitas[k] = null;
  (async () => {
    await cargarAdobe(f);
    if (!fuenteInstalada(f)) return;
    const s = document.createElement('span');
    s.style.cssText = `position:absolute;left:-9999px;top:0;white-space:nowrap;font-size:40px;font-synthesis:none;font-family:'${String(f).replace(/'/g, '')}', monospace`;
    s.textContent = 'hamburgefontsiv';
    document.body.appendChild(s);
    const a = s.getBoundingClientRect().width;
    s.style.fontVariantCaps = 'small-caps';
    const b = s.getBoundingClientRect().width;
    s.remove();
    _versalitas[k] = Math.abs(a - b) > 0.5;
    document.dispatchEvent(new Event('fuentes-equipo'));
  })();
  return null;
}

function fuenteInstalada(f) {
  if (fuenteAdobe(f)) return true;
  try {
    const c = document.createElement('canvas').getContext('2d'), t = 'mmmmmmmmwwlli1WQ@';
    return ['monospace', 'serif'].some(b => { c.font = `72px ${b}`; const w = c.measureText(t).width; c.font = `72px '${f}', ${b}`; return c.measureText(t).width !== w; });
  } catch (e) { return true; }
}
let _fuentesEquipo = null, _variantesEquipo = null, _permisoNegado = false, _pidiendo = false;
const fuentesComunes = () => FUENTES_COMUNES.filter(fuenteInstalada).sort((a, b) => a.localeCompare(b, 'es'));

/* ---------- Variantes (pesos) ----------
   Se conocen las variantes de las fuentes de Adobe (vienen en el proyecto web) y, en Chrome/Edge con
   permiso, las de las fuentes instaladas. En Firefox y Safari no hay forma de saberlo: variantesDe da null. */
const NOMBRES_PESO = {100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black'};
function pesoDeEstilo(t) {
  t = String(t).toLowerCase().replace(/[\s_-]+/g, '');
  const tabla = [[/(hairline|thin)/, 100], [/(extralight|ultralight)/, 200], [/(semilight|demilight)/, 300], [/light/, 300],
    [/(semibold|demibold|demi)/, 600], [/(extrabold|ultrabold)/, 800], [/(black|heavy)/, 900], [/bold/, 700], [/medium/, 500]];
  for (const [re, w] of tabla) if (re.test(t)) return w;
  return 400;
}
const esCursiva = t => /(italic|oblique|cursiva)/i.test(t);
async function fuentesDelSistema() {
  if (_fuentesEquipo) return _fuentesEquipo;
  const l = await window.queryLocalFonts();
  _fuentesEquipo = [...new Set(l.map(x => x.family))].sort((a, b) => a.localeCompare(b, 'es'));
  _variantesEquipo = {};
  for (const x of l) {
    const k = x.family.toLowerCase(), v = _variantesEquipo[k] = _variantesEquipo[k] || [];
    v.push({peso: pesoDeEstilo(x.style), estilo: esCursiva(x.style) ? 'italic' : 'normal', nombre: x.style, fd: x});
  }
  return _fuentesEquipo;
}
// Si el permiso ya se dio antes, carga las fuentes del equipo sin preguntar (Chrome/Edge)
async function fuentesEquipoSiHayPermiso() {
  try {
    if (!window.queryLocalFonts || !navigator.permissions) return false;
    const p = await navigator.permissions.query({name: 'local-fonts'});
    if (p.state !== 'granted') return false;
    await fuentesDelSistema(); return true;
  } catch (e) { return false; }
}
// Variantes rectas de una familia, sin repetir peso: [{peso, nombre}] ordenadas; null si no se sabe
function variantesDe(f) {
  let v = null;
  const a = adobeDe(f);
  if (a) v = a.caras.map(c => ({peso: c.peso, estilo: c.estilo, nombre: NOMBRES_PESO[c.peso] || String(c.peso)}));
  else if (_variantesEquipo && _variantesEquipo[String(f || '').trim().toLowerCase()]) v = _variantesEquipo[String(f).trim().toLowerCase()];
  if (!v) return null;
  const rectas = {};
  for (const x of v) if (x.estilo !== 'italic' && !rectas[x.peso]) rectas[x.peso] = x;
  const l = Object.values(rectas).sort((x, y) => x.peso - y.peso);
  return l.length ? l : null;
}
// Peso que existe en la familia más cercano al pedido (regla de CSS: hacia el más grueso si es > 500)
function pesoReal(f, w) {
  const v = variantesDe(f); w = +w || 400;
  if (!v || v.some(x => x.peso === w)) return w;
  const p = v.map(x => x.peso);
  const sube = p.filter(x => x > w), baja = p.filter(x => x < w).reverse();
  const orden = w >= 400 && w <= 500 ? [...p.filter(x => x > w && x <= 500), ...baja, ...p.filter(x => x > 500)] : w > 500 ? [...sube, ...baja] : [...baja, ...sube];
  return orden[0] || w;
}

(() => {
  if (document.getElementById('fsel-css')) return;
  const s = document.createElement('style'); s.id = 'fsel-css';
  s.textContent = `.fsel{position:relative}.fsel-pop{position:absolute;left:0;min-width:260px;top:100%;margin-top:2px;background:#fff;border:1px solid #bbb;border-radius:6px;box-shadow:0 6px 20px rgba(0,0,0,.15);z-index:50;max-height:260px;overflow-y:auto;font-size:13px}
.fsel-pop button{display:block;width:100%;text-align:left;border:0;background:none;padding:6px 10px;cursor:pointer;font-size:15px;color:#111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fsel-pop button:hover,.fsel-pop button.on{background:#f0f0f0}
.fsel-pop .fsel-n{padding:7px 10px;color:#666;font-size:11.5px;line-height:1.35;border-bottom:1px solid #eee}
.fsel-pop .fsel-l{display:block;position:sticky;bottom:0;background:#fafafa;border-top:1px solid #eee;padding:7px 10px;font-size:12px;color:#2f6fde}
.fsel-pop .fsel-t{padding:8px 10px 3px;color:#888;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em}
`;
  document.head.appendChild(s);
})();

// Convierte un <input> de texto en selector de tipografía. El campo sigue aceptando cualquier nombre escrito a mano.
function selectorFuente(input) {
  const caja = document.createElement('div'); caja.className = 'fsel';
  input.parentNode.insertBefore(caja, input); caja.appendChild(input);
  input.setAttribute('autocomplete', 'off');
  const pop = document.createElement('div'); pop.className = 'fsel-pop'; pop.hidden = true; caja.appendChild(pop);
  // La lista es común a todos los selectores de la página: el permiso se pide una sola vez
  const lista = () => _fuentesEquipo || fuentesComunes();
  const esc = t => String(t).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const pintar = () => {
    const l = lista(), q = input.value.trim().toLowerCase(), adobe = ADOBE.map(a => a.nombre);
    const exacto = l.concat(adobe).some(f => f.toLowerCase() === q), filtro = x => exacto || !q ? x : x.filter(f => f.toLowerCase().includes(q));
    const verA = filtro(adobe), ver = filtro(l.filter(f => !fuenteAdobe(f))).slice(0, 200);
    const boton = f => `<button type="button" data-f="${esc(f)}" style="font-family:'${esc(f)}', sans-serif"${f === input.value ? ' class="on"' : ''}>${esc(f)}</button>`;
    const nota = _fuentesEquipo ? '' : `<div class="fsel-n">${_permisoNegado ? 'El navegador no dio acceso a todas las fuentes del equipo: se muestran las habituales. Puedes escribir el nombre de cualquier otra fuente que esté instalada en este equipo.' : 'Este navegador solo deja comprobar una lista de familias habituales. Puedes escribir el nombre de cualquier otra fuente que esté instalada en este equipo.'}</div>`;
    const secA = verA.length ? `<div class="fsel-t">Adobe Fonts</div>${verA.map(boton).join('')}<div class="fsel-t">En este computador</div>` : '';
    pop.innerHTML = secA + nota + (ver.length ? ver.map(boton).join('') : '<div class="fsel-n">Sin coincidencias. Si la fuente está instalada, escribe su nombre exacto.</div>')
      + `<a class="fsel-l" href="graficos-tipografias.php" target="_blank">${ADOBE.length ? 'Tipografías Adobe Fonts…' : 'Conectar Adobe Fonts…'}</a>`;
  };
  const abrir = () => { pintar(); pop.hidden = false; };
  // Chrome/Edge: el primer clic en cualquier campo de familia pide el permiso (necesita un clic del usuario)
  const pedir = async () => {
    if (_fuentesEquipo || _permisoNegado || _pidiendo || !window.queryLocalFonts) return;
    _pidiendo = true;
    try { await fuentesDelSistema(); document.dispatchEvent(new Event('fuentes-equipo')); }
    catch (err) { _permisoNegado = true; }
    _pidiendo = false;
    if (!pop.hidden) pintar();
  };
  input.addEventListener('focus', abrir);
  input.addEventListener('click', () => { abrir(); pedir(); });
  input.addEventListener('input', () => { if (!pop.hidden) pintar(); });
  input.addEventListener('blur', () => setTimeout(() => pop.hidden = true, 150));
  input.addEventListener('keydown', e => { if (e.key === 'Escape') pop.hidden = true; });
  document.addEventListener('fuentes-equipo', () => { if (!pop.hidden) pintar(); });
  pop.addEventListener('mousedown', e => e.preventDefault());
  pop.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    input.value = b.dataset.f; pop.hidden = true;
    input.dispatchEvent(new Event('input', {bubbles: true}));
    input.dispatchEvent(new Event('change', {bubbles: true}));
  });
}
