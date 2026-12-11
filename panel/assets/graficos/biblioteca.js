/* Biblioteca de gráficos: vista de columnas y modales de nuevo cliente / nuevo proyecto. Requiere d3 y render.js. */
(() => {
const B = window.BIB, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const TIPOS = {columnas:'Columnas','columnas apiladas':'Columnas apiladas',barras:'Barras','barras apiladas':'Barras apiladas',lineas:'Líneas',areas:'Áreas',torta:'Torta o dona'};
const UNITS = {mm:[1,'mm',1],cm:[10,'cm',2],pt:[25.4/72,'pt',1],pc:[25.4/6,'pc',2],in:[25.4,'in',3]};
const UNOMBRE = {mm:'Milímetros',cm:'Centímetros',pt:'Puntos',pc:'Picas',in:'Pulgadas'};
const PAG0 = () => ({w:210,h:297,mt:15,mb:20,mi:20,me:15,cols:6,gut:5});
const toU = (mm,u) => +(mm/UNITS[u][0]).toFixed(UNITS[u][2]), fromU = (v,u) => v*UNITS[u][0];
const clon = o => JSON.parse(JSON.stringify(o));

// Estilo en blanco: misma estructura que BLANK en editor.js
const rol = (pt, w, color) => ({f:1, pt, w, tr:0, cs:'none', color});
const ESTILO0 = () => ({font:'Helvetica', font2:'Helvetica', fallback:'Arial, sans-serif',
  fills:[F('solid','#333333'), F('solid','#777777'), F('solid','#aaaaaa'), F('hatch','#333333')],
  roles:{cat:rol(7.5,400,'#1d1d1b'), val:rol(7.5,600,'#1d1d1b'), axis:rol(6.5,400,'#77777a'), leg:rol(7,400,'#1d1d1b'), big:rol(14,600,'#1d1d1b')},
  lines:{data:{w:1.7,dash:'solid',dl:3,dg:2,cap:'round'}, guide:{w:.35,color:'#333333',dash:'solid',dl:2,dg:1.5,cap:'butt',shape:'elbow',end:'dot',endSize:1.6},
    grid:{w:.25,color:'#d6d6d0',dash:'solid',dl:1,dg:1,cap:'butt'}, base:{w:.5,color:'#1d1d1b',dash:'solid',dl:2,dg:1,cap:'butt'}},
  track:'#e7e8eb'});

const url = new URLSearchParams(location.search);
const lista = url.get('lista') === '1';
let sel = {c:+url.get('c')||null, p:+url.get('p')||null, g:+url.get('g')||null}, activa = sel.g ? 2 : sel.p ? 1 : 0, q = '', arch = url.get('archivados') === '1';
$('verArch').checked = arch;

const proyDe = c => B.proyectos.filter(p => p.cliente === c && (arch || !p.archivado));
const grafDe = p => B.graficos.filter(g => g.proyecto === p);
const cliente = id => B.clientes.find(c => c.id === id), proyecto = id => B.proyectos.find(p => p.id === id), grafico = id => B.graficos.find(g => g.id === id);
function clientesVis() {
  const t = q.trim().toLowerCase();
  if (!t) return B.clientes;
  return B.clientes.filter(c => c.nombre.toLowerCase().includes(t) || c.slug.includes(t) || proyDe(c.id).some(p => (p.nombre + ' ' + p.prefijo).toLowerCase().includes(t)));
}
// Si todos los proyectos visibles son de un mismo cliente, ese cliente parte seleccionado
if (!sel.c && B.clientes.length === 1) sel.c = B.clientes[0].id;
function sanear() {
  if (sel.c && !clientesVis().some(c => c.id === sel.c)) sel = {c:null,p:null,g:null};
  if (sel.p && !proyDe(sel.c).some(p => p.id === sel.p)) { sel.p = null; sel.g = null; }
  if (sel.g && !grafDe(sel.p).some(g => g.id === sel.g)) sel.g = null;
  activa = Math.min(activa, sel.g ? 2 : sel.p ? 1 : 0);
}
function guardarUrl() {
  const s = new URLSearchParams();
  if (lista) s.set('lista', '1'); if (sel.c) s.set('c', sel.c); if (sel.p) s.set('p', sel.p); if (sel.g) s.set('g', sel.g); if (arch) s.set('archivados', '1');
  history.replaceState(null, '', 'graficos.php' + (s.toString() ? '?' + s : ''));
}

function columna(i, titulo, items, pie) {
  return `<section class="col${activa === i ? ' activa' : ''}" data-col="${i}"><div class="col-tit">${titulo}</div><div class="col-lista">${items || '<p class="col-vacia">Sin elementos.</p>'}</div>${pie ? `<div class="col-pie">${pie}</div>` : ''}</section>`;
}
function render2() {
  sanear();
  document.querySelectorAll('#vistas [data-vista]').forEach(b => b.classList.toggle('on', b.dataset.vista === vista));
  $('verArch').parentNode.hidden = vista === 'recientes';
  if (vista === 'iconos') return renderIconos();
  if (vista === 'recientes') return renderRecientes();
  let h = columna(0, 'Clientes', clientesVis().map(c => `<button class="fila-c${sel.c === c.id ? ' sel' : ''}" data-c="${c.id}"><span class="t">${esc(c.nombre)}</span><span class="chev">›</span></button>`).join(''),
    B.socio ? '<button data-acc="cliente">+ Nuevo cliente</button>' : '');
  if (sel.c) h += columna(1, 'Proyectos', proyDe(sel.c).map(p => `<button class="fila-c${sel.p === p.id ? ' sel' : ''}${p.archivado ? ' arch' : ''}" data-p="${p.id}"><span class="t">${esc(p.nombre)}</span><span class="m">${grafDe(p.id).length}</span><span class="chev">›</span></button>`).join(''),
    B.socio ? '<button data-acc="proyecto">+ Nuevo proyecto</button>' : '');
  if (sel.p) h += columna(2, 'Gráficos', grafDe(sel.p).map(g => `<button class="fila-c${sel.g === g.id ? ' sel' : ''}" data-g="${g.id}"><span class="m">${esc(g.codigo)}</span><span class="t">${esc(g.nombre || 'Sin nombre')}</span>${g.revisar ? '<span class="rev">revisar</span>' : ''}</button>`).join(''), '<button data-acc="grafico">+ Nuevo gráfico</button>');
  // Como en el Finder: la vista previa aparece solo cuando hay un proyecto o un gráfico seleccionado
  h += sel.p ? `<section class="prev">${vistaPrevia()}</section>` : (sel.c ? '' : `<section class="prev">${inicio()}</section>`);
  $('columnas').innerHTML = h;
  enlazar();
  $('columnas').querySelectorAll('.prev [data-abrir]').forEach(b => b.onclick = () => location.href = b.dataset.abrir);
  const s = $('columnas').querySelector('.col.activa .fila-c.sel'); if (s) s.scrollIntoView({block:'nearest'});
  if (sel.g) dibujarMuestra();
  guardarUrl();
}
// Botones de creación, comunes a todas las vistas
function enlazar() {
  $('columnas').querySelectorAll('[data-acc]').forEach(b => b.onclick = () => ({cliente: nuevoCliente, proyecto: () => nuevoProyecto(sel.c),
    grafico: () => location.href = `graficos-editor.php?id=${sel.p}&nuevo=1`})[b.dataset.acc]());
}
const inicio = () => `<p class="prev-vacio">${B.clientes.length ? 'Elige un cliente para ver sus proyectos.' : (B.socio ? 'Aún no hay clientes. Crea el primero.' : 'No tienes proyectos de gráficos asignados. Pide acceso a un socio.')}</p>`;

function miniPagina(pg, ancho = 150, clase = 'pag') {
  const L = pg || PAG0(), k = ancho / Math.max(L.w, L.h), W = L.w * k, H = L.h * k, cw = (L.w - L.mi - L.me - (L.cols - 1) * L.gut) / L.cols;
  let cols = '';
  for (let i = 0; i < L.cols; i++) cols += `<rect x="${(L.mi + i * (cw + L.gut)) * k}" y="${L.mt * k}" width="${Math.max(0, cw * k)}" height="${(L.h - L.mt - L.mb) * k}" fill="#2f6fde" opacity=".12"/>`;
  return `<svg class="${clase}" viewBox="-2 -2 ${W + 4} ${H + 4}" width="${W + 4}" height="${H + 4}"><rect width="${W}" height="${H}" fill="#fff" stroke="#999" stroke-width=".8"/>${cols}<rect x="${L.mi * k}" y="${L.mt * k}" width="${(L.w - L.mi - L.me) * k}" height="${(L.h - L.mt - L.mb) * k}" fill="none" stroke="#2f6fde" stroke-dasharray="3 2" stroke-width=".7"/></svg>`;
}
function vistaPrevia() {
  if (sel.g) {
    const g = grafico(sel.g), p = proyecto(sel.p);
    return `<div class="muestra" id="muestra"><p class="nota">Cargando vista previa…</p></div><h2>${esc(g.nombre || 'Sin nombre')}</h2><p class="sub mono">${esc(p.prefijo)}_${esc(g.codigo)}</p>
      <dl><dt>Tipo</dt><dd>${esc(TIPOS[g.tipo] || g.tipo)}</dd><dt>Estado</dt><dd>${g.revisar ? 'Por revisar' : 'Listo'}</dd><dt>Última edición</dt><dd>${esc(g.fecha)}${g.editor ? ' · ' + esc(g.editor) : ''}</dd></dl>
      <div class="acciones"><button class="boton" data-abrir="graficos-editor.php?id=${p.id}&g=${g.id}">Abrir en el editor</button></div>`;
  }
  const p = proyecto(sel.p), L = p.pagina || PAG0(), u = p.unidad, un = UNITS[u][1], n = grafDe(p.id).length;
  return `${miniPagina(p.pagina)}<h2>${esc(p.nombre)}</h2><p class="sub mono">${esc(p.prefijo)}</p>
    <dl><dt>Página</dt><dd>${toU(L.w,u)} × ${toU(L.h,u)} ${un}${p.pagina ? '' : ' (por defecto)'}</dd><dt>Columnas</dt><dd>${L.cols} · medianil ${toU(L.gut,u)} ${un}</dd>
    <dt>Márgenes</dt><dd>${toU(L.mt,u)} · ${toU(L.mb,u)} · ${toU(L.mi,u)} · ${toU(L.me,u)} ${un} <small class="nota">(sup., inf., int., ext.)</small></dd>
    <dt>Unidad</dt><dd>${UNOMBRE[u]}</dd><dt>Estilo general</dt><dd>${p.estilo ? 'Definido' : 'En blanco'}</dd><dt>Gráficos</dt><dd>${n}</dd>${p.archivado ? '<dt>Estado</dt><dd>Archivado</dd>' : ''}</dl>
    <div class="acciones"><button class="boton" data-abrir="graficos-editor.php?id=${p.id}">Abrir editor</button>
    ${B.socio ? `<button class="boton sec" data-abrir="graficos-proyecto.php?id=${p.id}">Colaboradores</button>
    <form method="post" class="en-linea"><input type="hidden" name="csrf" value="${esc(B.csrf)}"><input type="hidden" name="accion" value="archivar"><input type="hidden" name="id" value="${p.id}">${arch ? '<input type="hidden" name="archivados" value="1">' : ''}<button class="enlace" type="submit">${p.archivado ? 'Restaurar' : 'Archivar'}</button></form>` : ''}</div>`;
}
// Vista previa dibujada del gráfico seleccionado (datos desde la API, en caché por proyecto)
const cache = {};
async function dibujarMuestra() {
  const pid = sel.p, gid = sel.g;
  try {
    if (!cache[pid]) { const r = await fetch(`graficos-api.php?accion=otro&id=${pid}`, {credentials:'same-origin'}); cache[pid] = await r.json(); }
    const d = cache[pid], g0 = (d.charts || []).find(x => x.id === gid), box = $('muestra');
    if (!box || sel.g !== gid || !g0) return;
    const g = clon(g0);
    g.opts = Object.assign(defOpts(), Array.isArray(g.opts) ? {} : g.opts);
    ['pos','slices','fillMap','lines'].forEach(k => { if (Array.isArray(g.opts[k])) g.opts[k] = {}; });
    const W = g.opts.w * PX, H = g.opts.h * PX;
    box.innerHTML = '';
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%');
    render(svg, g, d.style || ESTILO0(), W, H);
  } catch (e) { const box = $('muestra'); if (box) box.innerHTML = '<p class="nota">No se pudo cargar la vista previa.</p>'; }
}

// Selección con el ratón
$('columnas').addEventListener('click', e => {
  const b = e.target.closest('.fila-c'); if (!b || vista !== 'columnas') return;
  if (b.dataset.c) { const id = +b.dataset.c; if (sel.c !== id) sel = {c:id,p:null,g:null}; activa = 0; }
  if (b.dataset.p) { const id = +b.dataset.p; if (sel.p !== id) { sel.p = id; sel.g = null; } activa = 1; }
  if (b.dataset.g) { sel.g = +b.dataset.g; activa = 2; }
  render2(); $('columnas').focus();
});
$('columnas').addEventListener('dblclick', e => {
  const b = e.target.closest('.fila-c'); if (!b) return;
  if (b.dataset.p) location.href = 'graficos-editor.php?id=' + b.dataset.p;
  if (b.dataset.g) location.href = `graficos-editor.php?id=${sel.p}&g=${b.dataset.g}`;
});
// Teclado, como en el Finder: flechas para moverse, Enter para abrir
$('columnas').addEventListener('keydown', e => {
  if (vista !== 'columnas') return;
  const listas = [clientesVis().map(c => c.id), sel.c ? proyDe(sel.c).map(p => p.id) : [], sel.p ? grafDe(sel.p).map(g => g.id) : []];
  const clave = ['c','p','g'][activa], ls = listas[activa], i = ls.indexOf(sel[clave]);
  const fijar = (k, id) => { if (k === 'c' && sel.c !== id) sel = {c:id,p:null,g:null}; else if (k === 'p' && sel.p !== id) { sel.p = id; sel.g = null; } else sel[k] = id; };
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!ls.length) return;
    const j = i < 0 ? 0 : Math.max(0, Math.min(ls.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    fijar(clave, ls[j]); render2();
  } else if (e.key === 'ArrowRight') {
    e.preventDefault(); if (activa < 2 && sel[clave] && listas[activa + 1].length) { activa++; fijar(['c','p','g'][activa], listas[activa][0]); render2(); }
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault(); if (activa > 0) { sel[clave] = null; if (activa === 1) sel.g = null; activa--; render2(); }
  } else if (e.key === 'Enter') {
    if (sel.g) location.href = `graficos-editor.php?id=${sel.p}&g=${sel.g}`; else if (sel.p) location.href = 'graficos-editor.php?id=' + sel.p;
  }
});
// ---------- vistas: íconos y recientes ----------
let vista = 'columnas';
try { vista = localStorage.getItem('bib-vista') || 'columnas'; } catch (e) {}
document.querySelectorAll('#vistas [data-vista]').forEach(b => b.onclick = () => { vista = b.dataset.vista; try { localStorage.setItem('bib-vista', vista); } catch (e) {} render2(); $('columnas').focus(); });

// Miniatura dibujada de un gráfico (estilo y datos del proyecto, desde la API, en caché)
async function datosProyecto(pid) {
  if (!cache[pid]) { const r = await fetch(`graficos-api.php?accion=otro&id=${pid}`, {credentials:'same-origin'}); cache[pid] = await r.json(); }
  return cache[pid];
}
async function miniatura(el, pid, gid) {
  try {
    const d = await datosProyecto(pid), g0 = (d.charts || []).find(x => x.id === gid); if (!g0 || !el.isConnected) return;
    const g = clon(g0); g.opts = Object.assign(defOpts(), Array.isArray(g.opts) ? {} : g.opts);
    ['pos','slices','fillMap','lines'].forEach(k => { if (Array.isArray(g.opts[k])) g.opts[k] = {}; });
    const W = g.opts.w * PX, H = g.opts.h * PX; el.innerHTML = '';
    render(d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'xMidYMid meet'), g, d.style || ESTILO0(), W, H);
  } catch (e) {}
}
function migas() {
  const c = sel.c && cliente(sel.c), p = sel.p && proyecto(sel.p);
  return `<nav class="migas-ic"><button data-ir="raiz">Biblioteca</button>${c ? ` › <button data-ir="c">${esc(c.nombre)}</button>` : ''}${p ? ` › <span>${esc(p.nombre)}</span>` : ''}</nav>`;
}
function renderIconos() {
  let items = '', pie = '';
  if (sel.p) {
    items = grafDe(sel.p).map(g => `<button class="ic${sel.g === g.id ? ' sel' : ''}" data-ig="${g.id}"><span class="ic-img" data-mini="${g.id}"></span><b>${esc(g.nombre || 'Sin nombre')}</b><small class="mono">${esc(g.codigo)}${g.revisar ? ' · por revisar' : ''}</small></button>`).join('');
    pie = '<button class="ic ic-nuevo" data-acc="grafico">+ Nuevo gráfico</button>';
  } else if (sel.c) {
    items = proyDe(sel.c).map(p => `<button class="ic${p.archivado ? ' arch' : ''}" data-ip="${p.id}"><span class="ic-img">${miniPagina(p.pagina, 90, '')}</span><b>${esc(p.nombre)}</b><small>${grafDe(p.id).length} gráficos</small></button>`).join('');
    if (B.socio) pie = '<button class="ic ic-nuevo" data-acc="proyecto">+ Nuevo proyecto</button>';
  } else {
    items = clientesVis().map(c => `<button class="ic" data-ic="${c.id}"><span class="ic-img ic-cli">${esc(c.nombre.slice(0, 2))}</span><b>${esc(c.nombre)}</b><small>${proyDe(c.id).length} proyectos</small></button>`).join('');
    if (B.socio) pie = '<button class="ic ic-nuevo" data-acc="cliente">+ Nuevo cliente</button>';
  }
  $('columnas').innerHTML = `<div class="iconos">${migas()}<div class="ic-grid">${items}${pie}</div><p class="nota ic-ayuda">Doble clic para abrir.</p></div>`;
  enlazar();
  $('columnas').querySelectorAll('[data-mini]').forEach(el => miniatura(el, sel.p, +el.dataset.mini));
  $('columnas').querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { if (b.dataset.ir === 'raiz') sel = {c:null,p:null,g:null}; else { sel.p = null; sel.g = null; } render2(); });
  const marcar = b => { $('columnas').querySelectorAll('.ic.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); };
  $('columnas').querySelectorAll('[data-ic]').forEach(b => { b.onclick = () => marcar(b); b.ondblclick = () => { sel = {c:+b.dataset.ic,p:null,g:null}; render2(); }; });
  $('columnas').querySelectorAll('[data-ip]').forEach(b => { b.onclick = () => marcar(b); b.ondblclick = () => { sel.p = +b.dataset.ip; sel.g = null; render2(); }; });
  $('columnas').querySelectorAll('[data-ig]').forEach(b => { b.onclick = () => { marcar(b); sel.g = +b.dataset.ig; guardarUrl(); }; b.ondblclick = () => location.href = `graficos-editor.php?id=${sel.p}&g=${b.dataset.ig}`; });
  guardarUrl();
}
function renderRecientes() {
  const t = q.trim().toLowerCase();
  const lista = B.graficos.map(g => ({g, p: proyecto(g.proyecto)})).filter(x => x.p && !x.p.archivado).map(x => Object.assign(x, {c: cliente(x.p.cliente)}))
    .filter(x => !t || `${x.g.nombre} ${x.g.codigo} ${x.p.nombre} ${x.c.nombre}`.toLowerCase().includes(t))
    .sort((a, b) => b.g.ts < a.g.ts ? -1 : 1).slice(0, 60);
  $('columnas').innerHTML = `<div class="recientes">${lista.length ? lista.map(x => `<a class="rec" href="graficos-editor.php?id=${x.p.id}&g=${x.g.id}"><span class="ic-img" data-rmini="${x.g.id}" data-rp="${x.p.id}"></span>
    <span class="rec-t"><b>${esc(x.g.nombre || 'Sin nombre')}</b><small>${esc(x.c.nombre)} · ${esc(x.p.nombre)} · <span class="mono">${esc(x.g.codigo)}</span></small></span>
    <span class="rec-f">${esc(x.g.fecha)}${x.g.editor ? '<br>' + esc(x.g.editor) : ''}</span></a>`).join('') : '<p class="prev-vacio">Aún no hay gráficos.</p>'}</div>`;
  $('columnas').querySelectorAll('[data-rmini]').forEach(el => miniatura(el, +el.dataset.rp, +el.dataset.rmini));
}

$('buscar').oninput = e => { q = e.target.value; render2(); };
$('verArch').onchange = e => { arch = e.target.checked; render2(); };

// ---------- modales ----------
function modal(html, clase = '') { $('dlg').className = 'modal ' + clase; $('dlg').innerHTML = html; $('modal').hidden = false; $('dlg').querySelectorAll('[data-cerrar]').forEach(b => b.onclick = cerrar); const f = $('dlg').querySelector('input:not([type=hidden])'); if (f) f.focus(); }
function cerrar() { $('modal').hidden = true; $('dlg').innerHTML = ''; $('columnas').focus(); }
$('modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') cerrar(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('modal').hidden) cerrar(); });
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9-]+/g, '');

function nuevoCliente() {
  modal(`<form method="post"><div class="modal-cab"><h3>Nuevo cliente</h3></div><div class="modal-cuerpo">
    <input type="hidden" name="csrf" value="${esc(B.csrf)}"><input type="hidden" name="accion" value="cliente">
    <label>Nombre <input name="nombre" id="cNom" required></label>
    <label style="display:block;margin-top:.8rem">Identificador para archivos <small class="nota">minúsculas, números y guion</small><input name="slug" id="cSlug" class="mono" pattern="[a-z0-9-]+"></label>
    <p class="nota" style="font-size:.82rem">Encabeza el nombre de cada archivo exportado: <span class="mono" id="cEj">cliente_m${B.anio}_G01</span></p>
    </div><div class="modal-pie"><button type="button" class="boton sec" data-cerrar>Cancelar</button><button class="boton" type="submit">Crear cliente</button></div></form>`);
  let tocado = false;
  const ej = () => $('cEj').textContent = ($('cSlug').value || 'cliente') + `_m${B.anio}_G01`;
  $('cSlug').oninput = () => { tocado = true; ej(); };
  $('cNom').oninput = () => { if (!tocado) $('cSlug').value = slug($('cNom').value); ej(); };
}

// Código sugerido: iniciales de las palabras (sin artículos ni preposiciones) + año. «Reporte de sostenibilidad 2024» → rs2024
function sugerirCodigo(nombre) {
  const vacias = ['de','del','la','las','el','los','y','e','en','para','por','a','al','con'];
  const pal = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const anio = (nombre.match(/(19|20)\d\d/) || [''])[0];
  const ini = pal.filter(w => !vacias.includes(w) && !/^\d+$/.test(w)).map(w => w[0]).join('');
  return (ini + anio).slice(0, 40);
}
// «Memoria 2025» → «Memoria 2026»
const siguiente = n => n.replace(/(19|20)\d\d/, a => String(+a + 1));

function nuevoProyecto(cid) {
  const c = cliente(cid), previos = B.proyectos.filter(p => p.cliente === cid);
  // Base posible: proyectos de este cliente y de los demás (solo estilo y página; los gráficos no se copian)
  const otros = B.clientes.filter(x => x.id !== cid).map(x => ({x, ps: B.proyectos.filter(p => p.cliente === x.id)})).filter(o => o.ps.length);
  const S = {nombre:'', codigo:'', codTocado:false, nomTocado:false, unidad:'mm', pag:PAG0(), base:'', estilo:ESTILO0(), mas:false, ver:'pagina'};
  const partir = id => {
    S.base = id;
    if (id) { const p = proyecto(id); S.pag = Object.assign(PAG0(), p.pagina || {}); S.unidad = p.unidad; S.estilo = p.estilo && typeof p.estilo === 'object' ? clon(p.estilo) : ESTILO0();
      if (!S.nomTocado) S.nombre = p.cliente === cid ? siguiente(p.nombre) : ''; }
    else { S.pag = PAG0(); S.unidad = 'mm'; S.estilo = ESTILO0(); if (!S.nomTocado) S.nombre = ''; }
    if (!S.codTocado) S.codigo = sugerirCodigo(S.nombre);
  };
  partir('');
  const un = () => UNITS[S.unidad][1];
  modal(`<div class="modal-cab"><h3>Nuevo proyecto · ${esc(c.nombre)}</h3></div>
  <div class="np-cuerpo"><div class="np-pre" id="npPartir"></div><div class="np-vista" id="npVista"></div><div class="np-det" id="npDet"></div></div>
  <div class="modal-pie"><span class="nota" id="npNota">Todo se puede editar después en el editor.</span><button type="button" class="boton sec" data-cerrar>Cancelar</button><button type="button" class="boton" id="npOk">Crear proyecto</button></div>`, 'np');

  // Columna izquierda: datos del proyecto y proyecto en que se basa
  const opt = p => `<option value="${p.id}"${S.base === p.id ? ' selected' : ''}>${esc(p.nombre)}</option>`;
  const izq = () => {
    $('npPartir').innerHTML = `<h4>Proyecto</h4>
      <label>Nombre<input id="npNom" value="${esc(S.nombre)}" placeholder="Memoria 2026…"></label>
      <label>Código para archivos<input id="npCod" class="mono" value="${esc(S.codigo)}"></label>
      <p class="ayuda">Archivos: <span class="mono" id="npEj"></span></p>
      <h4 class="sep">Basarse en</h4>
      <select id="npBase"><option value="">Nada (proyecto en blanco)</option>
        ${previos.length ? `<optgroup label="${esc(c.nombre)}">${previos.map(opt).join('')}</optgroup>` : ''}
        ${otros.map(o => `<optgroup label="${esc(o.x.nombre)}">${o.ps.map(opt).join('')}</optgroup>`).join('')}</select>
      <div class="fz" id="npFz"></div>
      <p class="ayuda">${S.base ? 'Copia la página y el estilo gráfico como punto de partida; todo sigue editable. Los gráficos no se copian.' : 'Página A4 de 6 columnas y estilo neutro.'}</p>`;
    S.estilo.fills.slice(0, 6).forEach((f, i) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('width', 18); s.setAttribute('height', 18); $('npFz').appendChild(s);
      const d = d3.select(s), pnt = painter(d.append('defs'), 'pz' + i + '_' + Date.now(), [f]); d.append('rect').attr('width', 18).attr('height', 18).attr('rx', 3).attr('fill', pnt(0, 'h')); });
    const ej = () => $('npEj').textContent = `${c.slug}_${S.codigo || '…'}_G01`; ej();
    $('npNom').oninput = e => { S.nombre = e.target.value; S.nomTocado = true; if (!S.codTocado) { S.codigo = sugerirCodigo(S.nombre); $('npCod').value = S.codigo; } ej(); validar(); };
    $('npCod').oninput = e => { S.codigo = slug(e.target.value); S.codTocado = true; ej(); validar(); };
    $('npBase').onchange = e => { partir(e.target.value ? +e.target.value : ''); todo(); };
  };
  // Vista previa: la página con dos gráficos de muestra puestos sobre ella, a escala real entre sí
  const MUESTRAS = [
    {type:'columnas', series:['2024','2025'], rows:[['Norte',312,328],['Centro',905,931],['Sur',447,462]], r:.62, o:{}},
    {type:'torta', series:['%'], rows:[['Fondo A',18],['Fondo B',26],['Fondo C',31],['Fondo D',25]], r:.45, o:{inner:.55,pieLabels:'side'}}];
  const vista = () => {
    const L = S.pag, cw = (L.w - L.mi - L.me - (L.cols - 1) * L.gut) / L.cols, alto = L.h - L.mt - L.mb;
    const k = L.cols >= 3 ? Math.max(1, Math.round(L.cols * 2 / 3)) : L.cols, ancho = k * cw + (k - 1) * L.gut;
    const box = $('npVista');
    const sw = `<div class="np-ver"><button type="button" data-ver="pagina"${S.ver === 'pagina' ? ' class="on"' : ''}>Página</button><button type="button" data-ver="detalle"${S.ver === 'detalle' ? ' class="on"' : ''}>Detalle</button></div>`;
    if (S.ver === 'detalle') {
      box.innerHTML = sw + '<div class="np-muestras" id="npM"></div>';
      MUESTRAS.forEach(m => { const g = {type:m.type, series:m.series, rows:m.rows, opts:Object.assign(defOpts(), m.o, {w:110, h:110 * m.r})}; g.opts.dec = 0; const W = g.opts.w * PX, H = g.opts.h * PX;
        render(d3.select('#npM').append('svg').attr('viewBox', `0 0 ${W} ${H}`), g, S.estilo, W, H); });
    } else box.innerHTML = sw + `<svg id="npPag" viewBox="0 0 ${L.w * PX} ${L.h * PX}"></svg><div class="np-pag-txt">${toU(L.w, S.unidad)} × ${toU(L.h, S.unidad)} ${un()} · ${L.cols} col. · gráficos a escala</div>`;
    box.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { S.ver = b.dataset.ver; vista(); });
    if (S.ver === 'detalle') return;
    const svg = d3.select('#npPag');
    svg.append('rect').attr('width', L.w * PX).attr('height', L.h * PX).attr('fill', '#fff');
    for (let i = 0; i < L.cols; i++) svg.append('rect').attr('x', (L.mi + i * (cw + L.gut)) * PX).attr('y', L.mt * PX).attr('width', Math.max(0, cw * PX)).attr('height', Math.max(0, alto * PX)).attr('fill', '#2f6fde').attr('opacity', .07);
    svg.append('rect').attr('x', L.mi * PX).attr('y', L.mt * PX).attr('width', (L.w - L.mi - L.me) * PX).attr('height', Math.max(0, alto * PX)).attr('fill', 'none').attr('stroke', '#2f6fde').attr('stroke-opacity', .5).attr('stroke-dasharray', '8 6').attr('stroke-width', 2);
    if (!(ancho > 5 && alto > 5)) return;
    let y = L.mt, sep = Math.max(L.gut * 2, 8);
    const hs = MUESTRAS.map(m => ancho * m.r), esc2 = Math.min(1, (alto - sep) / (hs[0] + hs[1]));
    MUESTRAS.forEach((m, i) => {
      const w = ancho * esc2, h = hs[i] * esc2, g = {type:m.type, series:m.series, rows:m.rows, opts:Object.assign(defOpts(), m.o, {w, h})}; g.opts.dec = 0;
      render(svg.append('g').attr('transform', `translate(${L.mi * PX},${y * PX})`), g, S.estilo, w * PX, h * PX);
      y += h + sep;
    });
  };
  const num = (k, lbl, ent = false) => `<label>${lbl}<input type="number" data-pg="${k}" step="${ent ? 1 : 'any'}" min="${ent ? 1 : 0}" value="${ent ? S.pag[k] : toU(S.pag[k], S.unidad)}"></label>`;
  const det = () => {
    const st = S.estilo, vertical = S.pag.h >= S.pag.w, tinta = st.roles.cat.color;
    $('npDet').innerHTML = `<h4 class="mayor primero">Estilo gráfico</h4>
      <div class="dos"><label>Familia principal<input id="npF1" value="${esc(st.font)}"></label><label>Familia secundaria<input id="npF2" value="${esc(st.font2)}"></label></div>
      <label>Color de textos y líneas <input type="color" id="npTinta" value="${tinta}" class="color-en-linea"></label>
      <label>Rellenos<div class="paleta">${st.fills.slice(0, 6).map((f, i) => `<input type="color" data-pal="${i}" value="${f.c1}" title="Relleno ${i + 1}${f.type !== 'solid' ? ' (' + ({grad:'degradado',hatch:'achurado',cross:'trama',dots:'puntos'}[f.type] || f.type) + ')' : ''}">`).join('')}</div></label>
      <p class="ayuda">Degradados, achurados y estilos por rol se ajustan después en «Estilo del proyecto».</p>
      <h4 class="mayor">Página</h4>
      <div class="dos">${num('w', 'Ancho (' + un() + ')')}${num('h', 'Alto (' + un() + ')')}</div>
      <div class="dos">${num('cols', 'Columnas', true)}<label>Unidad<select id="npUni">${Object.keys(UNITS).map(k => `<option value="${k}"${S.unidad === k ? ' selected' : ''}>${UNOMBRE[k]}</option>`).join('')}</select></label></div>
      <details class="np-mas"${S.mas ? ' open' : ''}><summary>Más opciones</summary>
        <label>Orientación<div class="ori"><button type="button" data-ori="v" class="${vertical ? 'on' : ''}">Vertical</button><button type="button" data-ori="h" class="${vertical ? '' : 'on'}">Horizontal</button></div></label>
        ${num('gut', 'Medianil (' + un() + ')')}
        <div class="dos">${num('mt', 'Margen superior')}${num('mb', 'Margen inferior')}${num('mi', 'Margen interior')}${num('me', 'Margen exterior')}</div>
        <p class="ayuda">Los datos del documento de InDesign: Archivo › Ajustar documento, y Maquetación › Márgenes y columnas.</p>
      </details>`;
    selectorFuente($('npF1')); selectorFuente($('npF2'));
    $('npDet').querySelector('.np-mas').ontoggle = e => S.mas = e.target.open;
    $('npF1').oninput = e => { st.font = e.target.value || 'Helvetica'; vista(); };
    $('npF2').oninput = e => { st.font2 = e.target.value || 'Helvetica'; vista(); };
    $('npTinta').oninput = e => { const v = e.target.value; ['cat','val','leg','big'].forEach(k => st.roles[k].color = v); st.lines.base.color = v; st.lines.guide.color = v; vista(); };
    $('npDet').querySelectorAll('[data-pal]').forEach(i => i.oninput = () => { st.fills[+i.dataset.pal].c1 = i.value; vista(); izq(); });
    $('npUni').onchange = e => { S.unidad = e.target.value; det(); vista(); };
    $('npDet').querySelectorAll('[data-pg]').forEach(i => i.oninput = () => { const k = i.dataset.pg, v = +i.value; if (!(v >= 0) || i.value === '') return; S.pag[k] = k === 'cols' ? Math.max(1, Math.round(v)) : fromU(v, S.unidad); vista(); validar(); });
    $('npDet').querySelectorAll('[data-ori]').forEach(b => b.onclick = () => { const v = b.dataset.ori === 'v'; if ((S.pag.h >= S.pag.w) !== v) [S.pag.w, S.pag.h] = [S.pag.h, S.pag.w]; det(); vista(); });
  };
  // El botón Crear se activa solo cuando el proyecto está listo
  const falta = () => !S.nombre.trim() ? 'Falta el nombre del proyecto.' : !S.codigo ? 'Falta el código para archivos.'
    : previos.some(p => p.codigo === S.codigo) ? `${c.nombre} ya tiene un proyecto con el código «${S.codigo}».`
    : !(S.pag.w > 0 && S.pag.h > 0 && S.pag.cols >= 1) ? 'Revisa las medidas de la página.' : '';
  const validar = () => { const m = falta(); $('npOk').disabled = !!m; $('npNota').textContent = m || 'Todo se puede editar después en el editor.'; $('npNota').classList.toggle('falta', !!m); };
  const todo = () => { izq(); det(); vista(); validar(); };
  todo();
  $('npOk').onclick = () => {
    if (falta()) return;
    const f = document.createElement('form'); f.method = 'post'; f.action = 'graficos.php';
    const campos = {csrf: B.csrf, accion: 'proyecto', cliente_id: cid, nombre: S.nombre.trim(), codigo: S.codigo, unidad: S.unidad, pagina: JSON.stringify(S.pag), estilo: JSON.stringify(S.estilo)};
    Object.entries(campos).forEach(([k, v]) => { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); });
    document.body.appendChild(f); f.submit();
  };
}

render2();
$('columnas').focus();
})();
