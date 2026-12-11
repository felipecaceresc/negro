/* Biblioteca de gráficos: vista de columnas y modales de nuevo cliente / nuevo proyecto. */
(() => {
const D = window.BIB, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const TIPOS = {columnas:'Columnas','columnas apiladas':'Columnas apiladas',barras:'Barras','barras apiladas':'Barras apiladas',lineas:'Líneas',areas:'Áreas',torta:'Torta o dona'};
const UNITS = {mm:[1,'mm',1],cm:[10,'cm',2],pt:[25.4/72,'pt',1],pc:[25.4/6,'pc',2],in:[25.4,'in',3]};
const UNOMBRE = {mm:'Milímetros',cm:'Centímetros',pt:'Puntos',pc:'Picas',in:'Pulgadas'};
const PAG0 = () => ({w:210,h:297,mt:15,mb:20,mi:20,me:15,cols:6,gut:5});
const toU = (mm,u) => +(mm/UNITS[u][0]).toFixed(UNITS[u][2]), fromU = (v,u) => v*UNITS[u][0];

const url = new URLSearchParams(location.search);
let sel = {c:+url.get('c')||null, p:+url.get('p')||null, g:+url.get('g')||null}, activa = 0, q = '', arch = url.get('archivados') === '1';
$('verArch').checked = arch;

const proyDe = c => D.proyectos.filter(p => p.cliente === c && (arch || !p.archivado));
const grafDe = p => D.graficos.filter(g => g.proyecto === p);
const cliente = id => D.clientes.find(c => c.id === id), proyecto = id => D.proyectos.find(p => p.id === id), grafico = id => D.graficos.find(g => g.id === id);
function clientesVis() {
  const t = q.trim().toLowerCase();
  if (!t) return D.clientes;
  return D.clientes.filter(c => c.nombre.toLowerCase().includes(t) || c.slug.includes(t) || proyDe(c.id).some(p => (p.nombre + ' ' + p.prefijo).toLowerCase().includes(t)));
}
// Una selección que ya no existe (o quedó oculta) se descarta
function sanear() {
  if (sel.c && !clientesVis().some(c => c.id === sel.c)) sel = {c:null,p:null,g:null};
  if (sel.p && !proyDe(sel.c).some(p => p.id === sel.p)) { sel.p = null; sel.g = null; }
  if (sel.g && !grafDe(sel.p).some(g => g.id === sel.g)) sel.g = null;
  if (!sel.c && activa > 0) activa = 0;
}
function guardarUrl() {
  const s = new URLSearchParams();
  if (sel.c) s.set('c', sel.c); if (sel.p) s.set('p', sel.p); if (sel.g) s.set('g', sel.g); if (arch) s.set('archivados', '1');
  history.replaceState(null, '', 'graficos.php' + (s.toString() ? '?' + s : ''));
}

function columna(i, titulo, items, pie) {
  return `<section class="col${activa === i ? ' activa' : ''}" data-col="${i}"><div class="col-tit">${titulo}</div><div class="col-lista">${items || '<p class="col-vacia">Sin elementos.</p>'}</div>${pie ? `<div class="col-pie">${pie}</div>` : ''}</section>`;
}
function render() {
  sanear();
  const cs = clientesVis();
  let h = columna(0, 'Clientes', cs.map(c => `<button class="fila-c${sel.c === c.id ? ' sel' : ''}" data-c="${c.id}"><span class="t">${esc(c.nombre)}</span><span class="chev">›</span></button>`).join(''),
    D.socio ? '<button data-acc="cliente">+ Nuevo cliente</button>' : '');
  if (sel.c) {
    const ps = proyDe(sel.c);
    h += columna(1, 'Proyectos', ps.map(p => `<button class="fila-c${sel.p === p.id ? ' sel' : ''}${p.archivado ? ' arch' : ''}" data-p="${p.id}"><span class="t">${esc(p.nombre)}</span><span class="m">${grafDe(p.id).length}</span><span class="chev">›</span></button>`).join(''),
      D.socio ? '<button data-acc="proyecto">+ Nuevo proyecto</button>' : '');
  }
  if (sel.p) {
    const gs = grafDe(sel.p);
    h += columna(2, 'Gráficos', gs.map(g => `<button class="fila-c${sel.g === g.id ? ' sel' : ''}" data-g="${g.id}"><span class="m">${esc(g.codigo)}</span><span class="t">${esc(g.nombre || 'Sin nombre')}</span>${g.revisar ? '<span class="rev">revisar</span>' : ''}</button>`).join(''), '');
  }
  h += `<section class="prev">${vistaPrevia()}</section>`;
  $('columnas').innerHTML = h;
  $('columnas').querySelectorAll('[data-acc]').forEach(b => b.onclick = () => b.dataset.acc === 'cliente' ? nuevoCliente() : nuevoProyecto(sel.c));
  $('columnas').querySelectorAll('.prev [data-abrir]').forEach(b => b.onclick = () => location.href = b.dataset.abrir);
  const s = $('columnas').querySelector('.col.activa .fila-c.sel'); if (s) s.scrollIntoView({block:'nearest'});
  guardarUrl();
}

function miniPagina(pg, ancho = 150) {
  const L = pg || PAG0(), k = ancho / Math.max(L.w, L.h), W = L.w * k, H = L.h * k, cw = (L.w - L.mi - L.me - (L.cols - 1) * L.gut) / L.cols;
  let cols = '';
  for (let i = 0; i < L.cols; i++) cols += `<rect x="${(L.mi + i * (cw + L.gut)) * k}" y="${L.mt * k}" width="${Math.max(0, cw * k)}" height="${(L.h - L.mt - L.mb) * k}" fill="#2f6fde" opacity=".12"/>`;
  return `<svg class="pag" viewBox="-2 -2 ${W + 4} ${H + 4}" width="${W + 4}" height="${H + 4}"><rect width="${W}" height="${H}" fill="#fff" stroke="#999" stroke-width=".8"/>${cols}<rect x="${L.mi * k}" y="${L.mt * k}" width="${(L.w - L.mi - L.me) * k}" height="${(L.h - L.mt - L.mb) * k}" fill="none" stroke="#2f6fde" stroke-dasharray="3 2" stroke-width=".7"/></svg>`;
}
function vistaPrevia() {
  if (sel.g) {
    const g = grafico(sel.g), p = proyecto(sel.p);
    return `<h2>${esc(g.nombre || 'Sin nombre')}</h2><p class="sub mono">${esc(p.prefijo)}_${esc(g.codigo)}</p>
      <dl><dt>Tipo</dt><dd>${esc(TIPOS[g.tipo] || g.tipo)}</dd><dt>Estado</dt><dd>${g.revisar ? 'Por revisar' : 'Listo'}</dd><dt>Última edición</dt><dd>${esc(g.fecha)}${g.editor ? ' · ' + esc(g.editor) : ''}</dd></dl>
      <div class="acciones"><button class="boton" data-abrir="graficos-editor.php?id=${p.id}&g=${g.id}">Abrir en el editor</button></div>`;
  }
  if (sel.p) {
    const p = proyecto(sel.p), L = p.pagina || PAG0(), u = p.unidad, un = UNITS[u][1], n = grafDe(p.id).length;
    return `${miniPagina(p.pagina)}<h2>${esc(cliente(p.cliente).nombre)} · ${esc(p.nombre)}</h2><p class="sub mono">${esc(p.prefijo)}</p>
      <dl><dt>Página</dt><dd>${toU(L.w,u)} × ${toU(L.h,u)} ${un}${p.pagina ? '' : ' (por defecto)'}</dd><dt>Columnas</dt><dd>${L.cols} · medianil ${toU(L.gut,u)} ${un}</dd>
      <dt>Márgenes</dt><dd>${toU(L.mt,u)} · ${toU(L.mb,u)} · ${toU(L.mi,u)} · ${toU(L.me,u)} ${un} <small class="nota">(sup., inf., int., ext.)</small></dd>
      <dt>Unidad</dt><dd>${UNOMBRE[u]}</dd><dt>Estilo general</dt><dd>${p.estilo ? 'Definido' : 'En blanco'}</dd><dt>Gráficos</dt><dd>${n}</dd>${p.archivado ? '<dt>Estado</dt><dd>Archivado</dd>' : ''}</dl>
      <div class="acciones"><button class="boton" data-abrir="graficos-editor.php?id=${p.id}">Abrir editor</button>
      ${D.socio ? `<button class="boton sec" data-abrir="graficos-proyecto.php?id=${p.id}">Colaboradores</button>
      <form method="post" class="en-linea"><input type="hidden" name="csrf" value="${esc(D.csrf)}"><input type="hidden" name="accion" value="archivar"><input type="hidden" name="id" value="${p.id}">${arch ? '<input type="hidden" name="archivados" value="1">' : ''}<button class="enlace" type="submit">${p.archivado ? 'Restaurar' : 'Archivar'}</button></form>` : ''}</div>`;
  }
  if (sel.c) {
    const c = cliente(sel.c), ps = D.proyectos.filter(p => p.cliente === c.id), n = ps.reduce((a, p) => a + grafDe(p.id).length, 0);
    return `<h2>${esc(c.nombre)}</h2><p class="sub mono">id: ${esc(c.slug)}</p><dl><dt>Proyectos</dt><dd>${ps.length}${ps.some(p => p.archivado) ? ` (${ps.filter(p => p.archivado).length} archivados)` : ''}</dd><dt>Gráficos</dt><dd>${n}</dd></dl>
      ${D.socio ? '<div class="acciones"><button class="boton" data-acc="proyecto">+ Nuevo proyecto</button></div>' : ''}`;
  }
  return `<p class="prev-vacio">${D.clientes.length ? 'Elige un cliente para ver sus proyectos.' : (D.socio ? 'Aún no hay clientes. Crea el primero.' : 'No tienes proyectos de gráficos asignados. Pide acceso a un socio.')}</p>`;
}

// Selección con el ratón
$('columnas').addEventListener('click', e => {
  const b = e.target.closest('.fila-c'); if (!b) return;
  if (b.dataset.c) { const id = +b.dataset.c; if (sel.c !== id) sel = {c:id,p:null,g:null}; activa = 0; }
  if (b.dataset.p) { const id = +b.dataset.p; if (sel.p !== id) { sel.p = id; sel.g = null; } activa = 1; }
  if (b.dataset.g) { sel.g = +b.dataset.g; activa = 2; }
  render(); $('columnas').focus();
});
$('columnas').addEventListener('dblclick', e => {
  const b = e.target.closest('.fila-c'); if (!b) return;
  if (b.dataset.p) location.href = 'graficos-editor.php?id=' + b.dataset.p;
  if (b.dataset.g) location.href = `graficos-editor.php?id=${sel.p}&g=${b.dataset.g}`;
});
// Teclado, como en el Finder: flechas para moverse, Enter para abrir
$('columnas').addEventListener('keydown', e => {
  const listas = [clientesVis().map(c => c.id), sel.c ? proyDe(sel.c).map(p => p.id) : [], sel.p ? grafDe(sel.p).map(g => g.id) : []];
  const clave = ['c','p','g'][activa], lista = listas[activa], i = lista.indexOf(sel[clave]);
  const fijar = (k, id) => { if (k === 'c' && sel.c !== id) sel = {c:id,p:null,g:null}; else if (k === 'p' && sel.p !== id) { sel.p = id; sel.g = null; } else sel[k] = id; };
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!lista.length) return;
    const j = i < 0 ? 0 : Math.max(0, Math.min(lista.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    fijar(clave, lista[j]); render();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault(); if (activa < 2 && sel[clave] && listas[activa + 1].length) { activa++; fijar(['c','p','g'][activa], listas[activa][0]); render(); }
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault(); if (activa > 0) { sel[clave] = null; if (activa === 1) sel.g = null; activa--; render(); }
  } else if (e.key === 'Enter') {
    if (sel.g) location.href = `graficos-editor.php?id=${sel.p}&g=${sel.g}`; else if (sel.p) location.href = 'graficos-editor.php?id=' + sel.p;
  }
});
$('buscar').oninput = e => { q = e.target.value; render(); };
$('verArch').onchange = e => { arch = e.target.checked; render(); };

// ---------- modales ----------
function modal(html, clase = '') { $('dlg').className = 'modal ' + clase; $('dlg').innerHTML = html; $('modal').hidden = false; $('dlg').querySelectorAll('[data-cerrar]').forEach(b => b.onclick = cerrar); const f = $('dlg').querySelector('input:not([type=hidden])'); if (f) f.focus(); }
function cerrar() { $('modal').hidden = true; $('dlg').innerHTML = ''; $('columnas').focus(); }
$('modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') cerrar(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('modal').hidden) cerrar(); });
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9-]+/g, '');

function nuevoCliente() {
  modal(`<form method="post"><div class="modal-cab"><h3>Nuevo cliente</h3></div><div class="modal-cuerpo">
    <input type="hidden" name="csrf" value="${esc(D.csrf)}"><input type="hidden" name="accion" value="cliente">
    <label>Nombre <input name="nombre" id="cNom" required></label>
    <label style="display:block;margin-top:.8rem">Identificador para archivos <small class="nota">minúsculas, números y guion</small><input name="slug" id="cSlug" class="mono" pattern="[a-z0-9-]+"></label>
    <p class="nota" style="font-size:.82rem">Encabeza el nombre de cada archivo exportado: <span class="mono" id="cEj">cliente_m${D.anio}_G01</span></p>
    </div><div class="modal-pie"><button type="button" class="boton sec" data-cerrar>Cancelar</button><button class="boton" type="submit">Crear cliente</button></div></form>`);
  let tocado = false;
  const ej = () => $('cEj').textContent = ($('cSlug').value || 'cliente') + `_m${D.anio}_G01`;
  $('cSlug').oninput = () => { tocado = true; ej(); };
  $('cNom').oninput = () => { if (!tocado) $('cSlug').value = slug($('cNom').value); ej(); };
}

// Estructura de estilo igual a la del editor (BLANK en editor.js)
const F = (type, c1, c2 = '#ffffff', o = {}) => Object.assign({type, c1, c2, angle: type === 'hatch' || type === 'cross' ? 45 : 0, sp: 2.5, lw: .5, bg: true}, o);
const rol = (f, pt, w, color) => ({f, pt, w, tr: 0, cs: 'none', color});
function estiloDe(e) {
  return {font: e.f1, font2: e.f2, fallback: 'Arial, sans-serif',
    fills: [F('solid', e.pal[0]), F('solid', e.pal[1]), F('solid', e.pal[2]), F('solid', e.pal[3]), F('hatch', e.pal[0])],
    roles: {cat: rol(1, 7.5, 400, e.tinta), val: rol(1, 7.5, 600, e.tinta), axis: rol(1, 6.5, 400, '#77777a'), leg: rol(1, 7, 400, e.tinta), big: rol(1, 14, 600, e.tinta)},
    lines: {data: {w: 1.7, dash: 'solid', dl: 3, dg: 2, cap: 'round'}, guide: {w: .35, color: e.tinta, dash: 'solid', dl: 2, dg: 1.5, cap: 'butt', shape: 'elbow', end: 'dot', endSize: 1.6},
      grid: {w: .25, color: '#d6d6d0', dash: 'solid', dl: 1, dg: 1, cap: 'butt'}, base: {w: .5, color: e.tinta, dash: 'solid', dl: 2, dg: 1, cap: 'butt'}},
    track: '#e7e8eb'};
}
const FORMATOS = [['A4', 210, 297], ['Carta', 215.9, 279.4], ['21 × 28 cm', 210, 280], ['23 × 30 cm', 230, 300], ['Media carta', 139.7, 215.9], ['Cuadrado 21 cm', 210, 210], ['A4 apaisado', 297, 210], ['Oficio', 215.9, 330.2]];

function nuevoProyecto(cid) {
  const c = cliente(cid), previos = D.proyectos.filter(p => p.cliente === cid).sort((a, b) => b.anio - a.anio);
  const anio = Math.max(D.anio, ...previos.filter(p => p.tipo === 'm').map(p => p.anio + 1));
  const S = {tipo: 'm', anio, unidad: previos[0]?.unidad || 'mm', pag: Object.assign(PAG0(), previos[0]?.pagina || {}), preset: previos[0]?.pagina ? 'p' + previos[0].id : 'f0',
    modo: previos.some(p => p.estilo) ? 'copiar' : 'definir', copiar: (previos.find(p => p.estilo) || {}).id || 0,
    e: {f1: 'Helvetica', f2: 'Helvetica', tinta: '#1d1d1b', pal: ['#333333', '#777777', '#aaaaaa', '#d5d5d5']}};
  const presetBtn = (id, nombre, w, h, sub) => { const k = 44 / Math.max(w, h); return `<button type="button" class="preset${S.preset === id ? ' on' : ''}" data-pre="${id}"><svg width="48" height="48" viewBox="0 0 48 48"><rect x="${(48 - w * k) / 2}" y="${(48 - h * k) / 2}" width="${w * k}" height="${h * k}" fill="#fff" stroke="#888"/></svg>${esc(nombre)}<small>${sub}</small></button>`; };
  const un = () => UNITS[S.unidad][1];
  modal(`<div class="modal-cab"><h3>Nuevo proyecto · ${esc(c.nombre)}</h3><span class="mono nota" id="npPre"></span></div>
  <div class="np-cuerpo">
    <div class="np-pre" id="npPresets"></div>
    <div class="np-vista" id="npVista"></div>
    <div class="np-det" id="npDet"></div>
  </div>
  <div class="modal-pie"><span class="nota" id="npNota">Todo se puede editar después en el editor.</span><button type="button" class="boton sec" data-cerrar>Cancelar</button><button type="button" class="boton" id="npOk">Crear</button></div>`, 'np');

  const presets = () => {
    let h = '';
    const conPag = previos.filter(p => p.pagina);
    if (conPag.length) h += `<h4>Proyectos anteriores</h4><div class="np-grid">${conPag.map(p => presetBtn('p' + p.id, p.nombre, p.pagina.w, p.pagina.h, `${toU(p.pagina.w, p.unidad)} × ${toU(p.pagina.h, p.unidad)}`)).join('')}</div>`;
    h += `<h4>Formatos</h4><div class="np-grid">${FORMATOS.map(([n, w, hh], i) => presetBtn('f' + i, n, w, hh, `${toU(w, S.unidad)} × ${toU(hh, S.unidad)}`)).join('')}</div>`;
    $('npPresets').innerHTML = h;
    $('npPresets').querySelectorAll('[data-pre]').forEach(b => b.onclick = () => {
      S.preset = b.dataset.pre;
      if (S.preset[0] === 'p') { const p = proyecto(+S.preset.slice(1)); Object.assign(S.pag, p.pagina); S.unidad = p.unidad; }
      else { const f = FORMATOS[+S.preset.slice(1)]; S.pag.w = f[1]; S.pag.h = f[2]; }
      todo();
    });
  };
  const vista = () => { $('npVista').innerHTML = miniPagina(S.pag, 340).replace('class="pag"', ''); $('npPre').textContent = `${c.slug}_${S.tipo}${S.anio}_G01`; };
  const num = (k, lbl, ent = false) => `<label>${lbl}<input type="number" data-pg="${k}" step="${ent ? 1 : 'any'}" min="${ent ? 1 : 0}" value="${ent ? S.pag[k] : toU(S.pag[k], S.unidad)}"></label>`;
  const det = () => {
    const vertical = S.pag.h >= S.pag.w;
    $('npDet').innerHTML = `<h4>Proyecto</h4>
      <div class="dos"><label>Tipo<select id="npTipo"><option value="m"${S.tipo === 'm' ? ' selected' : ''}>Memoria</option><option value="r"${S.tipo === 'r' ? ' selected' : ''}>Reporte</option></select></label>
      <label>Año<input type="number" id="npAnio" min="2000" max="2100" value="${S.anio}"></label></div>
      <label>Unidad de medida<select id="npUni">${Object.keys(UNITS).map(k => `<option value="${k}"${S.unidad === k ? ' selected' : ''}>${UNOMBRE[k]}</option>`).join('')}</select></label>
      <h4>Página</h4>
      <div class="dos">${num('w', 'Ancho (' + un() + ')')}${num('h', 'Alto (' + un() + ')')}</div>
      <label>Orientación<div class="ori"><button type="button" data-ori="v" class="${vertical ? 'on' : ''}">Vertical</button><button type="button" data-ori="h" class="${vertical ? '' : 'on'}">Horizontal</button></div></label>
      <h4>Columnas</h4>
      <div class="dos">${num('cols', 'Número', true)}${num('gut', 'Medianil (' + un() + ')')}</div>
      <h4>Márgenes (${un()})</h4>
      <div class="dos">${num('mt', 'Superior')}${num('mb', 'Inferior')}${num('mi', 'Interior')}${num('me', 'Exterior')}</div>
      <h4>Estilo gráfico global</h4>
      ${previos.some(p => p.estilo) ? `<label class="radio"><input type="radio" name="npModo" value="copiar"${S.modo === 'copiar' ? ' checked' : ''}> Copiar de un proyecto anterior</label>
        ${S.modo === 'copiar' ? `<select id="npCopiar">${previos.filter(p => p.estilo).map(p => `<option value="${p.id}"${S.copiar === p.id ? ' selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select><p class="ayuda">Rellenos, tipografía, líneas y colores, tal como están en ese proyecto.</p>` : ''}
        <label class="radio"><input type="radio" name="npModo" value="definir"${S.modo === 'definir' ? ' checked' : ''}> Definir ahora</label>` : ''}
      ${S.modo === 'definir' ? `<label>Familia principal<input id="npF1" value="${esc(S.e.f1)}"></label><label>Familia secundaria<input id="npF2" value="${esc(S.e.f2)}"></label>
        <label>Color de textos <input type="color" id="npTinta" value="${S.e.tinta}" style="width:34px;height:28px;padding:1px;vertical-align:middle;margin-left:.4rem"></label>
        <label>Paleta de rellenos<div class="paleta">${S.e.pal.map((col, i) => `<input type="color" data-pal="${i}" value="${col}">`).join('')}</div></label>
        <p class="ayuda">Usa las fuentes instaladas en tu computador. Degradados, achurados y estilos por rol se ajustan después en «Estilo del proyecto».</p>` : ''}`;
    $('npTipo').onchange = e => { S.tipo = e.target.value; vista(); };
    $('npAnio').oninput = e => { S.anio = +e.target.value || S.anio; vista(); };
    $('npUni').onchange = e => { S.unidad = e.target.value; todo(); };
    $('npDet').querySelectorAll('[data-pg]').forEach(i => i.oninput = () => { const k = i.dataset.pg, v = +i.value; if (!(v >= 0) || i.value === '') return; S.pag[k] = k === 'cols' ? Math.max(1, Math.round(v)) : fromU(v, S.unidad); if (k === 'w' || k === 'h') { S.preset = ''; presets(); } vista(); });
    $('npDet').querySelectorAll('[data-ori]').forEach(b => b.onclick = () => { const v = b.dataset.ori === 'v'; if ((S.pag.h >= S.pag.w) !== v) { [S.pag.w, S.pag.h] = [S.pag.h, S.pag.w]; } todo(); });
    $('npDet').querySelectorAll('[name=npModo]').forEach(r => r.onchange = () => { S.modo = r.value; det(); });
    if ($('npCopiar')) $('npCopiar').onchange = e => S.copiar = +e.target.value;
    if ($('npF1')) { $('npF1').oninput = e => S.e.f1 = e.target.value || 'Helvetica'; $('npF2').oninput = e => S.e.f2 = e.target.value || 'Helvetica'; $('npTinta').oninput = e => S.e.tinta = e.target.value;
      $('npDet').querySelectorAll('[data-pal]').forEach(i => i.oninput = () => S.e.pal[+i.dataset.pal] = i.value); }
  };
  const todo = () => { presets(); vista(); det(); };
  todo();
  $('npOk').onclick = () => {
    if (D.proyectos.some(p => p.cliente === cid && p.tipo === S.tipo && p.anio === S.anio)) { const n = $('npNota'); n.textContent = `${c.nombre} ya tiene ${S.tipo === 'm' ? 'memoria' : 'reporte'} ${S.anio}. Cambia el año o el tipo.`; n.style.color = 'var(--error)'; return; }
    const f = document.createElement('form'); f.method = 'post'; f.action = 'graficos.php';
    const campos = {csrf: D.csrf, accion: 'proyecto', cliente_id: cid, tipo: S.tipo, anio: S.anio, unidad: S.unidad, pagina: JSON.stringify(S.pag),
      copiar: S.modo === 'copiar' ? S.copiar : 0, estilo: S.modo === 'definir' ? JSON.stringify(estiloDe(S.e)) : ''};
    Object.entries(campos).forEach(([k, v]) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); });
    document.body.appendChild(f); f.submit();
  };
}

render();
$('columnas').focus();
})();
