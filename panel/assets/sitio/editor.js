/* Módulo Sitio — editor visual de negro.cl.
   Portada: grilla real de 4 × 6 con ventanas como objetos (asa para moverlas, esquina para el tamaño, × o arrastre
   a la bandeja para quitarlas) y bandeja con los proyectos fuera de la portada. Se guarda en borrador y se publica
   de una vez. Ficha: cada proyecto se edita sobre su propia ficha (galería arrastrable, texto editable, datos al
   costado). Lista: filas ordenables por su asa; las ediciones se arrastran de una fila a otra para armar series. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const CSRF = $('meta[name=csrf]').content;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ASA = '<span class="asa" title="Arrastra para mover"><svg viewBox="0 0 14 8" width="14" height="8" aria-hidden="true"><g fill="currentColor"><circle cx="2" cy="2" r="1.2"/><circle cx="7" cy="2" r="1.2"/><circle cx="12" cy="2" r="1.2"/><circle cx="2" cy="6" r="1.2"/><circle cx="7" cy="6" r="1.2"/><circle cx="12" cy="6" r="1.2"/></g></svg></span>';
  const ESTADOS = { borrador: 'Borrador', publicado: 'Publicado', oculto: 'Oculto' };
  const LADO_MAX = 2400;

  let D = null;            // datos de sitio-api.php?accion=datos
  let P = new Map();       // proyectos por id
  let vista = 'portada';

  /* ---------- Servidor ---------- */
  let enCurso = 0;
  function marcar(estado, texto) {
    $$('.sed-guardado').forEach(el => {
      el.classList.toggle('error', estado === 'error');
      el.textContent = estado === 'guardando' ? 'Guardando borrador…' : estado === 'ok' ? 'Borrador guardado' : (texto || '');
    });
  }
  async function api(accion, cuerpo) {
    const post = cuerpo !== undefined;
    if (post) { enCurso++; marcar('guardando'); }
    try {
      const r = await fetch('sitio-api.php?accion=' + accion, post
        ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF }, body: JSON.stringify(cuerpo) }
        : {});
      let j;
      try { j = await r.json(); } catch (e) { throw new Error('Respuesta no válida del servidor (' + r.status + ').'); }
      if (!j.ok) throw new Error(j.error || 'No se pudo completar.');
      if (post && --enCurso === 0) marcar('ok');
      return j;
    } catch (e) {
      if (post) enCurso = Math.max(0, enCurso - 1);
      marcar('error', e.message);
      throw e;
    }
  }
  async function cargar() {
    D = await api('datos');
    document.body.classList.toggle('sin-publicar', !D.publica);
    P = new Map(D.proyectos.map(p => [p.id, p]));
  }
  function actualizarProyecto(p) {
    if (!p) return;
    const i = D.proyectos.findIndex(x => x.id === p.id);
    if (i >= 0) D.proyectos[i] = p; else D.proyectos.unshift(p);
    P.set(p.id, p);
  }
  const nombreTipo = id => (D.tipos.find(t => t.id === id) || {}).nombre;
  const nombreRubro = id => (D.rubros.find(t => t.id === id) || {}).nombre;
  const clasif = p => [nombreTipo(p.tipo), nombreRubro(p.rubroEf)].filter(Boolean).join(' · ');
  const fondo = (url, foco, color) => 'background-image:' + (url ? "url('" + esc(url) + "')" : 'none') +
    ';background-position:' + (foco ? foco[0] + '% ' + foco[1] + '%' : 'center') + (color ? ';background-color:' + color : '');
  const etqEstado = p => p.estado === 'publicado' ? '' : '<span class="etq ' + p.estado + '">' + ESTADOS[p.estado] + '</span>';

  /* ---------- Arrastre ----------
     Un fantasma (copia del objeto) sigue al puntero; el contenedor se desplaza solo cerca de los bordes. */
  function arrastre(e, op) {
    e.preventDefault();
    const origen = op.origen;
    const r = origen.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const f = origen.cloneNode(true);
    f.classList.add('fantasma');
    f.classList.remove('arrastrando-origen');
    f.style.width = r.width + 'px'; f.style.height = r.height + 'px';
    document.body.appendChild(f);
    if (op.ocultar) origen.style.display = 'none'; else origen.classList.add('arrastrando-origen');
    document.body.classList.add('arrastre');
    let x = e.clientX, y = e.clientY;
    const pos = () => { f.style.left = (x - dx) + 'px'; f.style.top = (y - dy) + 'px'; };
    pos();
    const cont = op.scroll || document.scrollingElement;
    let raf = 0;
    const auto = () => {
      const tope = cont === document.scrollingElement ? 72 : cont.getBoundingClientRect().top;
      let band = vista === 'portada' && cont === document.scrollingElement && capa.hidden ? $('.bandeja') : null;
      if (band && getComputedStyle(band).position !== 'fixed') band = null;
      const piso = band ? band.getBoundingClientRect().top : innerHeight;
      const v = y < tope + 50 ? -14 : (y > piso - 50 && y < piso ? 14 : (y > innerHeight - 30 && !band ? 14 : 0));
      if (v) { cont.scrollTop += v; op.mover && op.mover(x, y, dx, dy); }
      raf = requestAnimationFrame(auto);
    };
    raf = requestAnimationFrame(auto);
    const mover = ev => { x = ev.clientX; y = ev.clientY; pos(); op.mover && op.mover(x, y, dx, dy); };
    const fin = ev => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', mover); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin);
      f.remove();
      origen.classList.remove('arrastrando-origen');
      if (op.ocultar) origen.style.display = '';
      document.body.classList.remove('arrastre');
      op.soltar && op.soltar(ev.type === 'pointerup' ? x : null, y, dx, dy);
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
    op.mover && op.mover(x, y, dx, dy);
  }

  // Reordenar objetos de una columna: un hueco marca dónde caerá
  function ordenar(e, item, cont, selector, listo, extra) {
    const hueco = document.createElement('div');
    hueco.className = 'hueco';
    hueco.style.height = item.offsetHeight + 'px';
    if (extra && extra.grilla) { hueco.style.gridColumn = item.style.gridColumn; hueco.style.width = item.offsetWidth + 'px'; }
    item.after(hueco);
    arrastre(e, {
      origen: item, ocultar: true, scroll: extra && extra.scroll,
      mover(x, y) {
        if (extra && extra.mover && extra.mover(x, y)) { hueco.hidden = true; return; }
        hueco.hidden = false;
        const hermanos = $$(':scope > ' + selector, cont).filter(n => n !== item && n.offsetParent !== null);
        let antes = null;
        for (const h of hermanos) {
          const r = h.getBoundingClientRect();
          const antesDe = extra && extra.grilla ? (y < r.top || (y < r.bottom && x < r.left + r.width / 2)) : y < r.top + r.height / 2;
          if (antesDe) { antes = h; break; }
        }
        if (antes) { if (hueco.nextElementSibling !== antes) cont.insertBefore(hueco, antes); }
        else { const ult = hermanos[hermanos.length - 1]; if (ult && ult.nextElementSibling !== hueco) ult.after(hueco); }
      },
      soltar(x, y) {
        const otro = x !== null && extra && extra.soltar && extra.soltar(x, y);
        if (x !== null && !otro && !hueco.hidden) { hueco.replaceWith(item); listo(); } else hueco.remove();
      },
    });
  }

  /* ---------- Vistas ---------- */
  let vistaPrevia = 'portada';
  function cambiarVista(v) {
    if (v === 'listas' && vista !== 'listas') vistaPrevia = vista;
    vista = v;
    $$('#cab-sitio [data-vista]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === v)));
    $('#v-portada').hidden = v !== 'portada';
    $('#v-lista').hidden = v !== 'lista';
    $('#v-listas').hidden = v !== 'listas';
    try { localStorage.setItem('sitio-vista', v); } catch (e) { /* sin almacenamiento */ }
    render();
  }
  function render() {
    renderCabecera();
    $$('#cab-sitio [data-vista]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === vista)));
    if (vista === 'portada') renderPortada(); else if (vista === 'lista') renderLista(); else renderListas();
  }

  /* =================================================================================================
     PORTADA
     ================================================================================================= */
  let V = [];          // ventanas del borrador: {p, c, r, w, h, medio, mini, foco}
  let m = 160;         // lado del módulo en px
  const GAP = 16;
  let tGuardar = 0;
  let busqueda = '';
  let bandejaPlegada = false;
  try { bandejaPlegada = localStorage.getItem('sitio-bandeja') === '0'; } catch (e) { /* */ }
  // La bandeja va fija abajo: la portada deja ese espacio libre al final
  addEventListener('resize', () => ajustarBandeja());
  function ajustarBandeja() {
    const b = $('.bandeja');
    if (!b) return;
    const fija = getComputedStyle(b).position === 'fixed';
    $('#v-portada').style.paddingBottom = fija ? (b.offsetHeight + 24) + 'px' : '';
  }

  function renderPortada() {
    V = D.ventanas.map(v => Object.assign({}, v));
    const sec = $('#v-portada');
    sec.innerHTML = `
      <div class="pt">
        <div class="pt-principal">
          <div class="g" id="g"></div>
          <p class="pt-avisos" id="pt-avisos"></p>
        </div>
        <aside class="bandeja${bandejaPlegada ? ' plegada' : ''}" aria-label="Proyectos fuera de la portada">
          <div class="bandeja-cab">
            <h2>Fuera de la portada <span class="nota" id="bl-n"></span></h2>
            <button type="button" class="sb prim" data-nuevo>+ Proyecto nuevo</button>
            <button type="button" class="sb chico" id="bl-plegar" aria-expanded="${!bandejaPlegada}">${bandejaPlegada ? 'Mostrar' : 'Ocultar'}</button>
            <p class="nota">Arrastra un proyecto por su asa a la grilla. Para quitar una ventana, arrástrala aquí.</p>
            <input type="search" id="bl-buscar" placeholder="Buscar por título, cliente o año" value="${esc(busqueda)}">
          </div>
          <div class="bandeja-fila">
            <div class="bandeja-lista" id="bl"></div>
          </div>
        </aside>
      </div>`;
    const g = $('#g');
    new ResizeObserver(() => { m = (g.clientWidth - 3 * GAP) / 4; g.style.setProperty('--m', m + 'px'); }).observe(g);
    $('#bl-plegar').addEventListener('click', e => {
      bandejaPlegada = !bandejaPlegada;
      $('.bandeja').classList.toggle('plegada', bandejaPlegada);
      e.target.textContent = bandejaPlegada ? 'Mostrar' : 'Ocultar';
      e.target.setAttribute('aria-expanded', String(!bandejaPlegada));
      try { localStorage.setItem('sitio-bandeja', bandejaPlegada ? '0' : '1'); } catch (err) { /* */ }
      ajustarBandeja();
    });
    $('#bl-buscar').addEventListener('input', e => { busqueda = e.target.value; dibujarBandeja(); });
    dibujarGrilla();
    dibujarBandeja();
    ajustarBandeja();
  }

  // Cabecera del sitio, común a las tres vistas: publicación de la portada, menú, bajada y la franja con
  // «Filtros» (listas de tipos, rubros y clientes) y los botones de vista Imágenes (portada) y Lista, como en el sitio
  function renderCabecera() {
    const c = $('#cab-sitio');
    c.innerHTML = `
      <div class="pt-cab"><span class="estado" id="pt-estado"></span>
        <div class="acc"><button type="button" class="sb" id="pt-descartar">Descartar cambios</button>
        <button type="button" class="sb prim" id="pt-publicar" data-solo-socios>Publicar portada</button></div></div>
      <div class="sitio-cab">
        <button type="button" class="sitio-logo-b" data-abrir-logo title="Cambiar el logo del sitio"><img class="sitio-logo" src="${esc(D.logo || 'assets/img/logo-negro.png')}" alt="Negro.cl"></button>
        <nav class="sitio-menu" id="menu-pag" aria-label="Menú del sitio"></nav>
      </div>
      <div class="bajada-env" id="bajada-env">
        <div class="bajada-cols" aria-hidden="true">${'<span></span>'.repeat(12)}</div>
        <div class="obj bajada-ed" id="bajada-ed">
          <div class="obj-cab"><span class="tit">Bajada de la portada</span><span class="bajada-ancho" id="bajada-ancho"></span><button type="button" class="enlace" id="bajada-orig">Volver al ancho original</button></div>
          <p class="bajada-txt" contenteditable="true" id="bajada" data-vacio="Texto de presentación">${esc(D.bajada)}</p>
          <span class="bajada-tirador" id="bajada-tirador" title="Arrastra para cambiar el ancho de la columna (12 columnas)"></span>
        </div>
      </div>
      <div class="franja">
        <button type="button" class="sb filtros-b" data-vista="listas" title="${vista === 'listas' ? 'Cerrar los filtros' : 'Tipos de proyecto, rubros y clientes'}">Filtros${vista === 'listas' ? '<span class="cerrar" aria-hidden="true">×</span><span class="oculto"> (cerrar)</span>' : ''}</button>
        <div class="vistas-sitio" role="group" aria-label="Vista">
          <button type="button" data-vista="portada" title="Imágenes (portada)"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.5" y="3.5" width="13" height="5"/><rect x="3.5" y="11.5" width="13" height="5"/></svg><span class="oculto">Imágenes</span></button>
          <button type="button" data-vista="lista" title="Lista"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.5h14M3 10h14M3 14.5h14"/></svg><span class="oculto">Lista</span></button>
        </div>
      </div>`;
    $('#pt-publicar').addEventListener('click', publicarPortada);
    $('#pt-descartar').addEventListener('click', descartarPortada);
    const baj = $('#bajada');
    let tBaj = 0;
    baj.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); baj.blur(); } });
    baj.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); });
    baj.addEventListener('input', () => {
      clearTimeout(tBaj);
      tBaj = setTimeout(() => {
        const t = baj.textContent.trim();
        if (!t) return;
        D.bajada = t;
        api('portada_bajada', { texto: t }).then(() => { D.cambios = true; estadoPortada(); }).catch(() => {});
      }, 700);
    });
    dibujarMenu();
    estadoPortada();
    anchoBajada();
    $('#bajada-tirador').addEventListener('pointerdown', tirarBajada);
    $('#bajada-orig').addEventListener('click', () => fijarColsBajada(null));
  }

  // Ancho de la bajada: columnas de una grilla de 12 sobre el ancho útil del sitio (null = ancho original, 993 de 1440 px)
  const ANCHO_SITIO = 1440, GAP_SITIO = 20, BAJADA_ORIG = 993;
  const fraccionCols = n => ((ANCHO_SITIO - 11 * GAP_SITIO) / 12 * n + (n - 1) * GAP_SITIO) / ANCHO_SITIO;
  function anchoBajada(n = D.bajada_cols) {
    const col = $('#bajada-ed');
    if (!col) return;
    col.style.width = ((n ? fraccionCols(n) : BAJADA_ORIG / ANCHO_SITIO) * 100) + '%';
    $('#bajada-ancho').textContent = n ? n + ' de 12 columnas' : 'Ancho original (993 px)';
    $('#bajada-orig').hidden = !n;
  }
  function tirarBajada(e) {
    e.preventDefault();
    const caja = $('#bajada-env');
    const r = caja.getBoundingClientRect();
    caja.classList.add('midiendo');
    let n = D.bajada_cols;
    const mover = ev => {
      const f = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      let mejor = 3;
      for (let k = 3; k <= 12; k++) if (Math.abs(fraccionCols(k) - f) < Math.abs(fraccionCols(mejor) - f)) mejor = k;
      n = mejor;
      anchoBajada(n);
    };
    const soltar = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar);
      caja.classList.remove('midiendo');
      if (n !== D.bajada_cols) fijarColsBajada(n); else anchoBajada();
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar);
  }
  function fijarColsBajada(n) {
    D.bajada_cols = n;
    anchoBajada();
    api('portada_bajada_cols', { cols: n }).then(() => { D.cambios = true; estadoPortada(); }).catch(() => {});
  }

  // Logo del sitio: modal para cambiar la imagen (queda en el borrador de la portada)
  function abrirLogo() {
    let dlg = $('#dlg-logo');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'dlg-logo'; dlg.className = 'dlg-contacto dlg-logo';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', ev => { if (ev.target === dlg || ev.target.closest('[data-cerrar-dlg]')) dlg.close(); });
    }
    const dibujar = (msg = '') => {
      dlg.innerHTML = `<div class="dlg-cab"><h2>Logo del sitio</h2><button type="button" class="x" data-cerrar-dlg aria-label="Cerrar">×</button></div>
        <p class="nota">Se usa en la cabecera del sitio. Sube un PNG con fondo transparente, recortado al borde del logo y de al menos 400 px de ancho (para pantallas retina). El cambio se publica con «Publicar portada».</p>
        <label class="logo-zona" id="logo-zona"><img src="${esc(D.logo)}" alt="Logo actual"><span>Arrastra aquí la imagen o haz clic para elegirla</span>
          <input type="file" accept="image/png,image/webp,image/jpeg" hidden></label>
        <p class="nota logo-msg" role="status">${esc(msg)}</p>
        <div class="dlg-pie">${D.logo_propio ? '<button type="button" class="sb" data-logo-original>Volver al logo original</button>' : ''}<button type="button" class="sb prim" data-cerrar-dlg>Listo</button></div>`;
      const zona = $('#logo-zona', dlg), inp = $('input', zona);
      const subirLogo = async f => {
        if (!f) return;
        $('.logo-msg', dlg).textContent = 'Subiendo…';
        const fd = new FormData(); fd.append('archivo', f);
        try {
          const r = await fetch('sitio-api.php?accion=logo_subir', { method: 'POST', headers: { 'X-CSRF': CSRF }, body: fd });
          const j = await r.json();
          if (!j.ok) throw new Error(j.error || 'No se pudo subir.');
          Object.assign(D, { logo: j.logo, logo_propio: j.logo_propio, cambios: j.cambios });
          renderCabecera(); dibujar('Logo cambiado en el borrador.');
        } catch (err) { $('.logo-msg', dlg).textContent = err.message; }
      };
      inp.addEventListener('change', () => subirLogo(inp.files[0]));
      zona.addEventListener('dragover', ev => { ev.preventDefault(); zona.classList.add('sobre'); });
      zona.addEventListener('dragleave', () => zona.classList.remove('sobre'));
      zona.addEventListener('drop', ev => { ev.preventDefault(); zona.classList.remove('sobre'); subirLogo(ev.dataTransfer.files[0]); });
      const orig = $('[data-logo-original]', dlg);
      if (orig) orig.addEventListener('click', async () => {
        const j = await api('logo_original', {});
        Object.assign(D, { logo: j.logo, logo_propio: j.logo_propio, cambios: j.cambios });
        renderCabecera(); dibujar('Vuelve el logo original (en el borrador).');
      });
    };
    dibujar();
    dlg.showModal();
  }
  $('#cab-sitio').addEventListener('click', e => {
    const v = e.target.closest('[data-vista]');
    // «Filtros» funciona como interruptor: otro clic (o la ×) vuelve a la vista anterior
    if (v && v.dataset.vista === 'listas' && vista === 'listas') return cambiarVista(vistaPrevia);
    if (v) return cambiarVista(v.dataset.vista);
    const ap = e.target.closest('[data-abrir-pagina]');
    if (ap) return abrirPagina(+ap.dataset.abrirPagina);
    if (e.target.closest('[data-nueva-pagina]')) return paginaNueva();
    if (e.target.closest('[data-abrir-contacto]')) return abrirContacto();
    if (e.target.closest('[data-abrir-logo]')) return abrirLogo();
  });
  $('#cab-sitio').addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const pag = e.target.closest('.pag[data-pg]');
    if (pag && e.target.closest('.asa')) {
      ordenar(e, pag, $('#menu-pag'), '.pag[data-pg]', () => {
        const ids = $$('#menu-pag .pag[data-pg]').map(x => +x.dataset.pg);
        D.paginas.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        D.contacto = ids.indexOf(0);
        api('paginas_orden', { ids }).then(() => { D.cambios = true; estadoPortada(); }).catch(() => {});
      }, { grilla: true });
    }
  });

  // Menú del sitio: Proyectos es fijo; las páginas son objetos que se ordenan por el asa
  function dibujarMenu() {
    const n = $('#menu-pag');
    if (!n) return;
    const items = D.paginas.map(g => `<div class="obj pag" data-pg="${g.id}">
        <div class="obj-cab">${ASA}<button type="button" class="tit" data-abrir-pagina="${g.id}" title="Editar la página">${esc(g.titulo)}</button>${g.estado === 'publicado' ? '' : '<span class="etq ' + g.estado + '">' + ESTADOS[g.estado] + '</span>'}${g.cambios ? '<span class="etq borrador" title="Cambios sin publicar">•</span>' : ''}</div></div>`);
    // Contacto: se ordena como las páginas (id 0 en el orden del menú), pero no se elimina; fondo gris para distinguirlo
    const pos = Math.max(0, Math.min(items.length, D.contacto ?? items.length));
    items.splice(pos, 0, `<div class="obj pag pag-contacto" data-pg="0"><div class="obj-cab">${ASA}<button type="button" class="tit" data-abrir-contacto title="Editar los datos de contacto (pie del sitio)">Contacto</button></div></div>`);
    n.innerHTML = '<span class="fijo">Proyectos</span>' + items.join('') +
      '<button type="button" class="sb prim mas" data-nueva-pagina title="Agregar una página" aria-label="Agregar una página">+</button>';
  }

  // Contacto: página especial que abre un modal con los datos del pie del sitio (borrador de la portada)
  const dlgC = $('#dlg-contacto');
  let pieSucio = false;
  function abrirContacto() {
    dlgC.innerHTML = `<div class="dlg-cab"><h2>Contacto</h2><button type="button" class="x" data-cerrar-dlg aria-label="Cerrar">×</button></div>
      <p class="nota">El botón Contacto del menú lleva al pie del sitio, con estos datos. Los cambios se publican con «Publicar portada».</p>
      <div class="pie-ed" id="pie-ed"></div>
      <div class="dlg-pie"><button type="button" class="sb prim" data-cerrar-dlg>Listo</button></div>`;
    dibujarPie();
    pieSucio = false;
    dlgC.showModal();
  }
  dlgC.addEventListener('input', e => { if (e.target.closest('[data-pie]')) pieSucio = true; });
  dlgC.addEventListener('change', e => { if (e.target.closest('[data-pie]')) { pieSucio = false; guardarPie().catch(() => {}); } });
  dlgC.addEventListener('close', () => { if (pieSucio) { pieSucio = false; guardarPie().catch(() => {}); } });
  dlgC.addEventListener('click', e => {
    if (e.target === dlgC || e.target.closest('[data-cerrar-dlg]')) { if (document.activeElement) document.activeElement.blur(); dlgC.close(); return; }
    if (e.target.closest('[data-agregar-contacto]')) { D.pie = leerPie(); D.pie.contactos.push({ email: '', telefono: '' }); dibujarPie(); return; }
    const qc = e.target.closest('[data-quitar-contacto]');
    if (qc) { D.pie = leerPie(); D.pie.contactos.splice(+qc.dataset.quitarContacto, 1); dibujarPie(); guardarPie().catch(() => {}); }
  });
  function dibujarPie() {
    const el = $('#pie-ed');
    if (!el) return;
    const pie = D.pie;
    const campo = (k, v, ph, tipo) => `<input data-pie="${k}" value="${esc(v || '')}" placeholder="${ph}"${tipo ? ' type="' + tipo + '"' : ''}>`;
    el.innerHTML = `<div class="pie-cols">
        <div class="pie-col"><strong>Negro.cl</strong>${campo('lugar', pie.lugar, 'Ciudades')}</div>
        ${pie.contactos.map((c, i) => `<div class="pie-col" data-contacto="${i}">
          ${campo('email', c.email, 'Correo', 'email')}${campo('telefono', c.telefono, 'Teléfono')}${campo('whatsapp', c.whatsapp, 'WhatsApp (opcional)')}
          <button type="button" class="sb chico" data-quitar-contacto="${i}">Quitar</button></div>`).join('')}
        <div class="pie-col"><button type="button" class="sb chico" data-agregar-contacto>+ Contacto</button></div>
        <div class="pie-col pie-redes">${['Instagram', 'LinkedIn', 'Behance'].map(r => `<label>${r}${campo('red-' + r, (pie.redes || {})[r], 'https://')}</label>`).join('')}</div>
      </div>`;
  }
  function leerPie() {
    const el = $('#pie-ed');
    const pie = { lugar: $('[data-pie="lugar"]', el).value, contactos: [], redes: {} };
    $$('[data-contacto]', el).forEach(c => pie.contactos.push({
      email: $('[data-pie="email"]', c).value, telefono: $('[data-pie="telefono"]', c).value, whatsapp: $('[data-pie="whatsapp"]', c).value }));
    ['Instagram', 'LinkedIn', 'Behance'].forEach(r => { pie.redes[r] = $('[data-pie="red-' + r + '"]', el).value; });
    return pie;
  }
  async function guardarPie() {
    const pie = leerPie();
    await api('portada_pie', { pie });
    D.pie = pie; D.cambios = true; estadoPortada();
  }

  function dibujarGrilla() {
    const g = $('#g');
    if (!g) return;
    let h = '';
    for (let r = 1; r <= 6; r++) for (let c = 1; c <= 4; c++) h += `<div class="celda" data-c="${c}" data-r="${r}" style="grid-area:${r}/${c}"></div>`;
    const vistos = new Set();
    V.forEach((v, i) => {
      const p = P.get(v.p);
      if (!p) return;
      const primera = !vistos.has(p.id); vistos.add(p.id);
      h += `<div class="obj ven" data-i="${i}" data-p="${p.id}" style="grid-area:${v.r}/${v.c}/span ${v.h}/span ${v.w}">
        <div class="obj-cab">${ASA}<span class="tit" title="${esc(p.titulo + ' / ' + p.cliente)}">${primera ? esc(p.titulo) + ' <span style="color:var(--suave)">/ ' + esc(p.cliente) + '</span>' : ''}</span>
          <button type="button" class="x" data-quitar title="Quitar de la portada (el proyecto no se borra)">×</button></div>
        <div class="cuerpo img-fondo" data-abrir style="${fondo(v.mini || p.mini, v.foco || p.foco, p.color)}" title="Abrir la ficha">${etqEstado(p)}</div>
        <span class="tirador" title="Arrastra para cambiar el tamaño (1 × 1, 2 × 1 o 2 × 2)"></span></div>`;
    });
    g.innerHTML = h;
    estadoPortada();
  }

  function estadoPortada() {
    const e = $('#pt-estado');
    if (!e) return;
    e.textContent = D.cambios ? 'Hay cambios sin publicar en la portada (ventanas, menú, logo, bajada o contacto)' : 'Portada publicada: es la que se ve en el sitio';
    e.classList.toggle('cambios', !!D.cambios);
    $('#pt-publicar').disabled = !D.cambios;
    $('#pt-descartar').hidden = !D.cambios;
    const usadas = V.reduce((s, v) => s + v.w * v.h, 0);
    const sinPub = V.filter(v => (P.get(v.p) || {}).estado !== 'publicado').length;
    const av = [];
    if (usadas < 24) av.push((24 - usadas) === 1 ? '1 celda vacía.' : (24 - usadas) + ' celdas vacías.');
    if (sinPub) av.push(sinPub === 1 ? '1 ventana es de un proyecto sin publicar: no se verá en el sitio.' : sinPub + ' ventanas son de proyectos sin publicar: no se verán en el sitio.');
    const avisos = $('#pt-avisos');
    if (avisos) avisos.textContent = av.join(' ');
  }

  function dibujarBandeja() {
    const bl = $('#bl');
    if (!bl) return;
    const enPortada = new Set(V.map(v => v.p));
    const q = busqueda.trim().toLowerCase();
    const lista = D.proyectos.filter(p => !enPortada.has(p.id) &&
      (!q || (p.titulo + ' ' + p.cliente + ' ' + (p.anio || '') + ' ' + (p.tituloFicha || '')).toLowerCase().includes(q)));
    $('#bl-n').textContent = '(' + D.proyectos.filter(p => !enPortada.has(p.id)).length + ')';
    bl.innerHTML = lista.map(p => `<div class="obj pieza" data-p="${p.id}">
        <div class="obj-cab">${ASA}<span class="tit">${p.anio || ''}</span>${etqEstado(p)}</div>
        <div class="fila" data-abrir title="Abrir la ficha"><div class="mini img-fondo" style="${fondo(p.mini, p.foco, p.color)}"></div>
        <div class="txt"><strong>${esc(p.titulo)}</strong><span>${esc(p.cliente)}</span></div></div></div>`).join('') ||
      '<p class="vacio-ed">' + (q ? 'Sin resultados.' : 'Todos los proyectos están en la portada.') + '</p>';
  }

  const cabeEn = (c, r, w, h) => c >= 1 && r >= 1 && c + w - 1 <= 4 && r + h - 1 <= 6;
  const ocupantes = (c, r, w, h, excluir) => V.map((v, i) => i).filter(i => i !== excluir &&
    V[i].c < c + w && c < V[i].c + V[i].w && V[i].r < r + h && r < V[i].r + V[i].h);

  function celdaEn(x, y) {
    const g = $('#g').getBoundingClientRect();
    const paso = m + GAP;
    return { c: Math.floor((x - g.left) / paso) + 1, r: Math.floor((y - g.top) / paso) + 1,
             dentro: x >= g.left && x <= g.right && y >= g.top && y <= g.bottom };
  }
  function marcarCeldas(c, r, w, h, ok) {
    $$('#g .celda').forEach(el => {
      const ec = +el.dataset.c, er = +el.dataset.r;
      const en = c !== null && ec >= c && ec < c + w && er >= r && er < r + h;
      el.classList.toggle('destino', en && ok);
      el.classList.toggle('choca', en && !ok);
    });
  }
  const sobreBandeja = (x, y) => { const b = $('.bandeja'); if (!b) return false; const r = b.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };

  function guardarPortada() {
    D.cambios = true;
    D.ventanas = V.map(v => Object.assign({}, v));
    estadoPortada();
    clearTimeout(tGuardar);
    tGuardar = setTimeout(() => {
      tGuardar = 0;
      api('portada_guardar', { ventanas: V.map(v => ({ p: v.p, c: v.c, r: v.r, w: v.w, h: v.h, medio: v.medio, foco: v.foco })) }).catch(() => {});
    }, 400);
  }
  function enviarPortadaYa() {
    if (!tGuardar) return Promise.resolve();
    clearTimeout(tGuardar); tGuardar = 0;
    return api('portada_guardar', { ventanas: V.map(v => ({ p: v.p, c: v.c, r: v.r, w: v.w, h: v.h, medio: v.medio, foco: v.foco })) }).catch(() => {});
  }
  async function publicarPortada() {
    clearTimeout(tGuardar);
    await api('portada_guardar', { ventanas: V.map(v => ({ p: v.p, c: v.c, r: v.r, w: v.w, h: v.h, medio: v.medio, foco: v.foco })) });
    const j = await api('portada_publicar', {});
    Object.assign(D, { ventanas: j.ventanas, cambios: j.cambios, bajada: j.bajada, paginas: j.paginas, contacto: j.contacto, pie: j.pie, logo: j.logo, logo_propio: j.logo_propio, bajada_cols: j.bajada_cols });
    render();
    $$('.sed-guardado').forEach(el => { el.textContent = 'Portada publicada'; });
  }
  async function descartarPortada() {
    if (!confirm('¿Descartar los cambios de la portada (ventanas, orden del menú, bajada y contacto) y volver a la versión publicada?')) return;
    clearTimeout(tGuardar);
    const j = await api('portada_descartar', {});
    Object.assign(D, { ventanas: j.ventanas, cambios: j.cambios, bajada: j.bajada, paginas: j.paginas, contacto: j.contacto, pie: j.pie, logo: j.logo, logo_propio: j.logo_propio, bajada_cols: j.bajada_cols });
    render();
  }

  // Mover una ventana (asa) o traer un proyecto desde la bandeja
  function arrastrarVentana(e, el, i) {
    const v = V[i];
    arrastre(e, {
      origen: el,
      mover(x, y, dx, dy) {
        const paso = m + GAP;
        const cel = celdaEn(x - dx + paso / 2, y - dy + paso / 2);
        $('.bandeja-lista').classList.toggle('destino', sobreBandeja(x, y));
        if (!celdaEn(x, y).dentro) { marcarCeldas(null); return; }
        const c = Math.min(Math.max(cel.c, 1), 5 - v.w), r = Math.min(Math.max(cel.r, 1), 7 - v.h);
        marcarCeldas(c, r, v.w, v.h, !!intento(i, c, r));
      },
      soltar(x, y, dx, dy) {
        marcarCeldas(null);
        $('.bandeja-lista').classList.remove('destino');
        if (x === null) return;
        if (sobreBandeja(x, y)) { V.splice(i, 1); dibujarGrilla(); dibujarBandeja(); guardarPortada(); return; }
        if (!celdaEn(x, y).dentro) return;
        const paso = m + GAP;
        const cel = celdaEn(x - dx + paso / 2, y - dy + paso / 2);
        const c = Math.min(Math.max(cel.c, 1), 5 - v.w), r = Math.min(Math.max(cel.r, 1), 7 - v.h);
        const res = intento(i, c, r);
        if (!res) return;
        if (res.cambio !== undefined) { V[res.cambio].c = v.c; V[res.cambio].r = v.r; }
        if (v.c === c && v.r === r) return;
        v.c = c; v.r = r;
        dibujarGrilla(); guardarPortada();
      },
    });
  }
  // ¿Puede ir la ventana i en (c, r)? Libre, o intercambio con una sola ventana del mismo tamaño en esa posición
  function intento(i, c, r) {
    const v = V[i];
    const occ = ocupantes(c, r, v.w, v.h, i);
    if (!occ.length) return {};
    if (occ.length === 1) {
      const o = V[occ[0]];
      if (o.w === v.w && o.h === v.h && o.c === c && o.r === r) return { cambio: occ[0] };
    }
    return null;
  }

  function arrastrarPieza(e, el, p) {
    const [mw, mh] = (p.modulo || '1x1').split('x').map(Number);
    arrastre(e, {
      origen: el,
      mover(x, y) {
        if (!celdaEn(x, y).dentro) { marcarCeldas(null); return; }
        const t = lugarPieza(x, y, mw, mh);
        marcarCeldas(t.c, t.r, t.w, t.h, t.ok);
      },
      soltar(x, y) {
        marcarCeldas(null);
        if (x === null || !celdaEn(x, y).dentro) return;
        const t = lugarPieza(x, y, mw, mh);
        if (!t.ok) return;
        V.push({ p: p.id, c: t.c, r: t.r, w: t.w, h: t.h, medio: null, mini: null, foco: null });
        dibujarGrilla(); dibujarBandeja(); guardarPortada();
      },
    });
  }
  // La ventana nueva toma el tamaño automático del proyecto si cabe; si no, 1 × 1
  function lugarPieza(x, y, mw, mh) {
    const cel = celdaEn(x, y);
    for (const [w, h] of [[mw || 1, mh || 1], [1, 1]]) {
      const c = Math.min(Math.max(cel.c, 1), 5 - w), r = Math.min(Math.max(cel.r, 1), 7 - h);
      if (cabeEn(c, r, w, h) && !ocupantes(c, r, w, h, -1).length) return { c, r, w, h, ok: true };
    }
    return { c: cel.c, r: cel.r, w: 1, h: 1, ok: false };
  }

  // Cambiar el tamaño desde la esquina: 1 × 1, 2 × 1 o 2 × 2
  function redimensionar(e, el, i) {
    e.preventDefault(); e.stopPropagation();
    const v = V[i];
    const antes = [v.w, v.h];
    el.classList.add('redim');
    document.body.classList.add('arrastre');
    const mover = ev => {
      const cel = celdaEn(ev.clientX, ev.clientY);
      let w = Math.min(Math.max(cel.c - v.c + 1, 1), 2), h = Math.min(Math.max(cel.r - v.r + 1, 1), 2);
      if (w === 1) h = 1;
      if ((w !== v.w || h !== v.h) && cabeEn(v.c, v.r, w, h) && !ocupantes(v.c, v.r, w, h, i).length) {
        v.w = w; v.h = h;
        el.style.gridArea = `${v.r}/${v.c}/span ${h}/span ${w}`;
      }
    };
    const fin = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin);
      document.body.classList.remove('arrastre');
      el.classList.remove('redim');
      if (v.w !== antes[0] || v.h !== antes[1]) { dibujarGrilla(); guardarPortada(); }
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
  }

  $('#v-portada').addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const ven = e.target.closest('.ven');
    if (ven && e.target.closest('.tirador')) return redimensionar(e, ven, +ven.dataset.i);
    if (ven && e.target.closest('.asa')) return arrastrarVentana(e, ven, +ven.dataset.i);
    const pieza = e.target.closest('.pieza');
    if (pieza && e.target.closest('.asa')) return arrastrarPieza(e, pieza, P.get(+pieza.dataset.p));

  });
  $('#v-portada').addEventListener('click', e => {
    const q = e.target.closest('[data-quitar]');
    if (q) { V.splice(+q.closest('.ven').dataset.i, 1); dibujarGrilla(); dibujarBandeja(); guardarPortada(); return; }
    const a = e.target.closest('[data-abrir]');
    if (a) abrirFicha(+a.closest('[data-p]').dataset.p);
  });
  $('#v-portada').addEventListener('mouseover', e => {
    const v = e.target.closest('.ven');
    $$('#g .ven').forEach(x => x.classList.toggle('mismo', !!v && x !== v && x.dataset.p === v.dataset.p));
  });

  /* ---------- Archivos: soltar y preparar ---------- */
  function zonaArchivos(el, alSoltar) {
    const tiene = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    el.addEventListener('dragover', e => { if (!tiene(e)) return; e.preventDefault(); el.classList.add('encima'); });
    el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('encima'); });
    el.addEventListener('drop', e => {
      if (!tiene(e)) return;
      e.preventDefault(); el.classList.remove('encima');
      const fs = [...e.dataTransfer.files];
      if (fs.length) alSoltar(fs);
    });
  }
  // Evita que el navegador abra un archivo soltado fuera de una zona
  addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  addEventListener('drop', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });

  const mb = n => (n / 1048576).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' MB';
  const esVideo = f => /^video\//.test(f.type) || /\.(mp4|m4v)$/i.test(f.name);

  // Las imágenes se reducen en el navegador a 2400 px antes de subirlas (más rápido y sin chocar con el
  // límite del servidor); los GIF y MP4 van tal cual.
  async function preparar(f) {
    if (esVideo(f) || f.type === 'image/gif') {
      if (f.size > D.maxSubida) throw new Error('Pesa ' + mb(f.size) + '; el servidor acepta hasta ' + mb(D.maxSubida) + '.');
      return f;
    }
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error('Formato no admitido: usa JPG, PNG, WebP, GIF o MP4.');
    let bmp;
    try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) { bmp = null; }
    if (!bmp) return f;
    const k = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d');
    x.fillStyle = '#f7f6f2'; x.fillRect(0, 0, c.width, c.height);   // transparencias sobre el fondo del sitio
    x.imageSmoothingQuality = 'high';
    x.drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92));
    if (!blob) return f;
    if (blob.size > D.maxSubida) throw new Error('Pesa ' + mb(blob.size) + ' aun reducida; el servidor acepta hasta ' + mb(D.maxSubida) + '.');
    return new File([blob], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  }
  function enviar(pid, file, prog) {
    return new Promise((ok, mal) => {
      const fd = new FormData();
      fd.append('proyecto', pid);
      fd.append('archivo', file);
      const x = new XMLHttpRequest();
      x.open('POST', 'sitio-api.php?accion=medio_subir');
      x.setRequestHeader('X-CSRF', CSRF);
      x.upload.onprogress = e => { if (e.lengthComputable) prog(e.loaded / e.total); };
      x.onload = () => {
        let j;
        try { j = JSON.parse(x.responseText); } catch (e) { return mal(new Error('Respuesta no válida del servidor (' + x.status + ').')); }
        if (j.ok) ok(j); else mal(new Error(j.error || 'No se pudo subir.'));
      };
      x.onerror = () => mal(new Error('Sin conexión con el servidor.'));
      x.send(fd);
    });
  }

  // Proyecto nuevo: se crea en borrador y se abre su ficha, donde se cargan imágenes, título, texto y datos.
  // Si se cierra sin agregar nada, se elimina solo.
  async function proyectoNuevo() {
    const j = await api('proyecto_crear', { titulo: 'Proyecto nuevo' });
    actualizarProyecto(j.proyecto);
    await abrirFicha(j.proyecto.id, true);
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-nuevo]')) proyectoNuevo(); });

  /* =================================================================================================
     FICHA EDITABLE (proyectos y páginas)
     Nada se publica solo: cada cambio queda en el borrador del proyecto o de la página y llega al sitio con
     «Publicar». El borrador se guarda automáticamente para no perder trabajo.
     ================================================================================================= */
  const capa = $('#capa-ed');
  let F = null;            // {tipo: 'proyecto', proyecto, medios} o {tipo: 'pagina', pagina}; nuevo: recién creado
  let tTexto = 0;
  let guardarTextoPendiente = null;

  async function abrirFicha(id, esNuevo) {
    await enviarPortadaYa();
    const j = await api('proyecto&id=' + id);
    F = { tipo: 'proyecto', proyecto: j.proyecto, medios: j.medios, nuevo: !!esNuevo };
    abrirCapa('#proyecto-' + id);
    dibujarFicha();
    if (esNuevo) { const t = $('[data-c="titulo"]', capa); t.focus(); t.select(); }
  }
  async function abrirPagina(id, esNuevo) {
    await enviarPortadaYa();
    const j = await api('pagina&id=' + id);
    F = { tipo: 'pagina', pagina: j.pagina, nuevo: !!esNuevo };
    abrirCapa('#pagina-' + id);
    dibujarPagina();
    if (esNuevo) { const t = $('[data-pc="titulo"]', capa); t.focus(); t.select(); }
  }
  function abrirCapa(hash) {
    if (location.hash !== hash) history.pushState(null, '', hash);
    capa.hidden = false;
    document.body.style.overflow = 'hidden';
    capa.scrollTop = 0;
  }
  async function recargarFicha() {
    if (!F) return;
    if (F.tipo === 'proyecto') {
      const j = await api('proyecto&id=' + F.proyecto.id);
      F.proyecto = j.proyecto; F.medios = j.medios;
      actualizarProyecto(j.proyecto);
      dibujarFicha();
    } else {
      const j = await api('pagina&id=' + F.pagina.id);
      F.pagina = j.pagina;
      dibujarPagina();
    }
  }
  async function cerrarFicha(desdeHistorial) {
    if (capa.hidden) return;
    clearTimeout(tTexto);
    if (guardarTextoPendiente) await guardarTextoPendiente();
    // Recién creado y cerrado sin agregar nada: se elimina
    if (F && F.nuevo && F.tipo === 'proyecto') {
      const p = F.proyecto;
      if (!F.medios.length && !(p.texto || '').trim() && !(p.tituloFicha || '').trim() &&
          p.titulo === 'Proyecto nuevo' && p.cliente === 'Sin cliente' && !p.tipo && !p.anio) {
        await api('proyecto_eliminar', { id: p.id }).catch(() => {});
      }
    }
    if (F && F.nuevo && F.tipo === 'pagina') {
      const g = F.pagina;
      if (g.titulo === 'Página nueva' && !(g.bloques || []).length && !g.enlace) {
        await api('pagina_eliminar', { id: g.id }).catch(() => {});
      }
    }
    capa.hidden = true;
    capa.innerHTML = '';
    document.body.style.overflow = '';
    F = null;
    guardarTextoPendiente = null;
    if (!desdeHistorial && /^#(proyecto|pagina)-/.test(location.hash)) history.pushState(null, '', location.pathname + location.search);
    await cargar();
    render();
  }
  addEventListener('popstate', () => {
    const mp = location.hash.match(/^#proyecto-(\d+)$/), mg = location.hash.match(/^#pagina-(\d+)$/);
    if (mp) abrirFicha(+mp[1]); else if (mg) abrirPagina(+mg[1]); else cerrarFicha(true);
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && !capa.hidden && !e.target.closest('[contenteditable], input, select')) cerrarFicha();
  });

  // Barra superior de la ficha: estado de publicación y acciones
  function barraHtml(estado, cambios, verUrl, nombre, esPagina) {
    const txt = estado === 'borrador' ? 'Borrador: no se ve en el sitio'
      : (estado === 'oculto' ? 'Oculto del sitio' : 'Publicado') + (cambios ? ' · hay cambios sin publicar' : '');
    const pub = D.publica;
    return `<button type="button" class="volver" data-volver>← Volver a ${vista === 'lista' ? 'la lista' : 'la portada'}</button>
      <span class="estado-pub${cambios || estado === 'borrador' ? ' cambios' : ''}">${txt}</span>
      <div class="der">
        <span class="sed-guardado" aria-live="polite"></span>
        ${estado === 'publicado' && verUrl ? `<a href="${esc(verUrl)}" target="_blank" rel="noopener">Ver en el sitio ↗</a>` : ''}
        ${pub && !esPagina && estado !== 'borrador' ? `<button type="button" class="sb" data-ocultar>${estado === 'oculto' ? 'Mostrar en el sitio' : 'Ocultar del sitio'}</button>` : ''}
        ${cambios && estado !== 'borrador' ? '<button type="button" class="sb" data-descartar-cambios>Descartar cambios</button>' : ''}
        ${pub && !esPagina ? `<button type="button" class="sb prim" data-publicar${estado !== 'borrador' && !cambios ? ' disabled' : ''}>${estado === 'borrador' ? 'Publicar' : 'Publicar cambios'}</button>` : ''}
        ${!pub && !esPagina ? '<span class="nota">Lo publica un socio</span>' : ''}
        ${pub || estado === 'borrador' ? `<button type="button" class="sb peligro" data-eliminar title="Eliminar ${nombre}">Eliminar</button>` : ''}
      </div>`;
  }
  function actualizarBarra() {
    const b = $('.barra', capa);
    if (!b || !F) return;
    if (F.tipo === 'proyecto') b.innerHTML = barraHtml(F.proyecto.estado, F.proyecto.cambios, '../proyectos/' + F.proyecto.slug, 'el proyecto');
    else b.innerHTML = barraHtml(F.pagina.estado, F.pagina.cambios, F.pagina.enlace || '../' + F.pagina.slug, 'la página', true);
    if (F.tipo === 'pagina') estadoPaginaHtml();
    const g = $('#guardado');
    $$('.sed-guardado', b).forEach(el => { el.textContent = g.textContent; el.className = g.className; });
  }

  function dibujarFicha() {
    const p = F.proyecto;
    const serie = p.serie ? D.proyectos.filter(x => x.serie === p.serie && x.anio).map(x => x.anio).sort() : [];
    const cli = D.clientes.find(c => c.id === p.clienteId);
    const rubroCli = cli && cli.rubro ? nombreRubro(cli.rubro) : '';
    capa.innerHTML = `
      <div class="barra"></div>
      <div class="fe">
        <div class="obj datos-ed">
          <h3>Datos</h3>
          <label>Título corto <span class="nota">(listados y rótulos)</span><input data-c="titulo" value="${esc(p.titulo)}" maxlength="200"></label>
          <label>Cliente<input data-c="cliente" value="${esc(p.cliente === 'Sin cliente' ? '' : p.cliente)}" list="fe-clientes" placeholder="Elige o escribe uno nuevo"></label>
          <datalist id="fe-clientes">${D.clientes.filter(c => c.nombre !== 'Sin cliente').map(c => `<option value="${esc(c.nombre)}">`).join('')}</datalist>
          <label>Tipo de proyecto<select data-c="tipo"><option value="">Sin tipo</option>${D.tipos.map(t => `<option value="${t.id}"${p.tipo === t.id ? ' selected' : ''}>${esc(t.nombre)}</option>`).join('')}</select></label>
          <label>Rubro<select data-c="rubro"><option value="">${rubroCli ? 'Del cliente: ' + esc(rubroCli) : 'Del cliente (sin rubro)'}</option>${D.rubros.map(t => `<option value="${t.id}"${p.rubro === t.id ? ' selected' : ''}>${esc(t.nombre)}</option>`).join('')}</select></label>
          <label>Año<input data-c="anio" type="number" min="1900" max="2100" value="${p.anio || ''}"></label>
          <label>Dirección<span class="slug"><span>/proyectos/</span><input data-c="slug" value="${esc(p.slug)}"></span></label>
          <div style="font-size:.82rem;font-weight:500">Ventana automática
            <div class="tamanos" role="group">${['1x1', '2x1', '2x2'].map(t => `<button type="button" data-modulo="${t}" aria-pressed="${p.modulo === t}">${t.replace('x', ' × ')}</button>`).join('')}</div>
            <p class="nota" style="margin:.35rem 0 .8rem;font-weight:400">Tamaño con que aparece en las vistas filtradas.</p></div>
          <p class="nota">${p.serie ? 'Es parte de una serie.' : 'Sin serie.'} Las series se arman en la Lista, arrastrando ediciones.</p>
        </div>
        <div class="fe-gal">
          <p class="nota fe-gal-nota">Galería de la ficha, como se ve en el sitio. Arrastra por el asa para ordenar y desde la esquina para cambiar el ancho (1, 2 o 3 columnas).</p>
          <div class="galeria" id="gal">${F.medios.map(medioHtml).join('')}</div>
          <div class="soltar" id="gal-soltar" tabindex="0" role="button">Suelta imágenes o videos MP4 aquí, o haz clic para elegirlos.<br><span style="font-size:.8rem">Las imágenes se reducen a 2400 px y se optimizan solas; el original no se guarda.</span></div>
          <input type="file" id="gal-arch" multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4" hidden>
        </div>
        <div class="obj texto-ed">
          <p class="etiqueta" id="fe-clasif">${esc(clasif(p)) || '<span style="color:#aaa">Sin tipo ni rubro</span>'}</p>
          ${serie.length > 1 ? `<p class="anios">${serie.join(' · ')}</p>` : ''}
          <h3 class="tit-ficha" contenteditable="true" data-vacio="Título de la ficha (opcional)" id="fe-tit">${esc(p.tituloFicha)}</h3>
          ${HERR}
          <div class="prosa" contenteditable="true" data-vacio="Texto del proyecto" id="fe-prosa">${p.texto || ''}</div>
        </div>
      </div>`;
    actualizarBarra();
    const arch = $('#gal-arch'), sol = $('#gal-soltar');
    sol.addEventListener('click', () => arch.click());
    sol.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); arch.click(); } });
    arch.addEventListener('change', () => { if (arch.files.length) subir([...arch.files]); arch.value = ''; });
    zonaArchivos(sol, subir);
    zonaArchivos($('#gal'), subir);
    const tit = $('#fe-tit');
    const prog = programador(campos => guardarCampos(campos));
    tit.addEventListener('input', () => prog('tituloFicha', tit.textContent));
    tit.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#fe-prosa').focus(); } });
    tit.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); });
    editorTexto($('#fe-prosa'), $('.herr', capa), html => prog('texto', html));
  }

  const HERR = `<div class="herr" role="toolbar" aria-label="Formato">
      <button type="button" data-cmd="bold" title="Negrita"><strong>N</strong></button>
      <button type="button" data-cmd="italic" title="Cursiva"><em>C</em></button>
      <button type="button" data-cmd="h3">Subtítulo</button>
      <button type="button" data-cmd="insertUnorderedList">Lista</button>
      <button type="button" data-cmd="link">Enlace</button>
      <button type="button" data-cmd="limpiar" title="Quitar formato">Limpiar</button>
    </div>`;

  function medioHtml(md) {
    const p = F.proyecto;
    const cuerpo = md.grande
      ? `<img src="${esc(md.grande)}" alt="" draggable="false"${md.w ? ` width="${md.w}" height="${md.h}"` : ''}>`
      : md.video ? `<video src="${esc(md.video)}" muted loop playsinline autoplay></video>` : '';
    return `<div class="obj medio${md.portada ? ' es-portada' : ''}${md.galeria ? '' : ' fuera'}" data-id="${md.id}" data-cols="${md.cols}" style="grid-column:span ${md.cols}">
      <div class="obj-cab">${ASA}<span class="tit">${md.portada ? '<strong>Imagen principal</strong>' : (md.tipo === 'video' ? 'Video' : '')}${md.nuevo ? ' <span class="etq borrador">Nueva</span>' : ''}</span>
        <button type="button" class="x" data-borrar title="Quitar del proyecto">×</button></div>
      <div class="cuerpo${cuerpo ? '' : ' sin-img'}"${md.portada && md.grande ? ' title="Clic para fijar el punto focal"' : ''}>${cuerpo || 'Sin vista previa'}${md.portada && md.grande ? `<span class="foco" style="left:${p.foco[0]}%;top:${p.foco[1]}%"></span>` : ''}</div>
      <div class="medio-pie">${md.portada ? '<span>Clic en la imagen: punto focal</span>' : '<button type="button" data-portada title="La imagen que representa al proyecto en la portada, la lista y los filtros">Usar como imagen principal</button>'}
        <label title="Visible en la galería de la ficha. Desmarcada, la imagen no aparece en la ficha y sirve solo como imagen principal"><input type="checkbox" data-gal${md.galeria ? ' checked' : ''}> Visible</label></div>
      <span class="tirador" title="Arrastra para cambiar el ancho: 1, 2 o 3 columnas"></span></div>`;
  }

  // Guarda campos del proyecto en su borrador
  async function guardarCampos(campos) {
    const j = await api('proyecto_guardar', { id: F.proyecto.id, campos });
    if (j.clienteNuevo) D.clientes.push(j.clienteNuevo);
    tomarProyecto(j.proyecto, j.texto);
    return j;
  }
  function tomarProyecto(p, texto) {
    if (!p || !F || F.tipo !== 'proyecto') return;
    const t = texto !== undefined ? texto : F.proyecto.texto;
    F.proyecto = Object.assign({}, p, { texto: t });
    actualizarProyecto(p);
    actualizarBarra();
  }

  // Galería: subir
  async function subir(archivos) {
    if (!F || F.tipo !== 'proyecto') return;
    const pid = F.proyecto.id;
    const gal = $('#gal');
    const tareas = archivos.map(f => {
      const el = document.createElement('div');
      el.className = 'obj medio subiendo';
      el.style.gridColumn = 'span 3';
      el.innerHTML = `<div class="obj-cab"><span class="tit">${esc(f.name)}</span></div><div class="cuerpo"><span class="msj">En espera…</span><div class="barra-prog"><i></i></div></div>`;
      gal.appendChild(el);
      return { f, el };
    });
    for (const t of tareas) {
      const msj = $('.msj', t.el), barra = $('.barra-prog i', t.el);
      try {
        msj.textContent = esVideo(t.f) ? 'Preparando…' : 'Reduciendo la imagen…';
        const listo = await preparar(t.f);
        msj.textContent = 'Subiendo… ' + mb(listo.size);
        const j = await enviar(pid, listo, k => { barra.style.width = Math.round(k * 92) + '%'; if (k >= 1) msj.textContent = 'Optimizando…'; });
        barra.style.width = '100%';
        if (!F || F.tipo !== 'proyecto' || F.proyecto.id !== pid) continue;
        F.medios.push(j.medio);
        tomarProyecto(j.proyecto);
        F.medios.forEach(x => { x.portada = x.id === F.proyecto.portada; });
        const nuevo = document.createElement('div');
        nuevo.innerHTML = medioHtml(j.medio);
        t.el.replaceWith(nuevo.firstElementChild);
        if (j.aviso) marcar('error', j.aviso);
      } catch (e) {
        t.el.classList.add('error');
        msj.textContent = 'No se subió: ' + e.message;
        barra.parentNode.remove();
        $('.obj-cab', t.el).insertAdjacentHTML('beforeend', '<button type="button" class="x" data-descartar title="Quitar aviso">×</button>');
      }
    }
    if (F && F.tipo === 'proyecto' && F.proyecto.id === pid) refrescarGaleria();
  }
  function refrescarGaleria() {
    const avisos = $$('#gal .subiendo.error');
    $('#gal').innerHTML = F.medios.map(medioHtml).join('');
    avisos.forEach(a => $('#gal').appendChild(a));
  }

  // Ancho de un medio en la galería: 1, 2 o 3 columnas, tirando de la esquina
  function cambiarAncho(e, el) {
    e.preventDefault(); e.stopPropagation();
    const md = F.medios.find(x => x.id === +el.dataset.id);
    const antes = md.cols;
    const gal = $('#gal');
    const g = gal.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(gal).columnGap) || 16;
    const col = (g.width - 2 * gap) / 3;
    const izq = el.getBoundingClientRect().left;
    el.classList.add('redim');
    document.body.classList.add('arrastre');
    const mover = ev => {
      const n = Math.max(1, Math.min(3, Math.round((ev.clientX - izq + gap) / (col + gap))));
      if (n !== md.cols) { md.cols = n; el.dataset.cols = n; el.style.gridColumn = 'span ' + n; }
    };
    const fin = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin);
      document.body.classList.remove('arrastre');
      el.classList.remove('redim');
      if (md.cols !== antes) api('medio_cols', { id: md.id, cols: md.cols }).then(j => tomarProyecto(j.proyecto)).catch(() => {});
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
  }

  capa.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !F) return;
    if (F.tipo !== 'proyecto') return;
    const md = e.target.closest('.medio:not(.subiendo)');
    if (md && e.target.closest('.tirador')) return cambiarAncho(e, md);
    if (md && e.target.closest('.asa')) {
      const gal = $('#gal');
      ordenar(e, md, gal, '.medio', () => {
        const ids = $$('.medio[data-id]', gal).map(x => +x.dataset.id);
        F.medios.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
        api('medios_orden', { proyecto: F.proyecto.id, ids }).then(j => tomarProyecto(j.proyecto)).catch(() => {});
      }, { scroll: capa, grilla: true });
    }
  });

  capa.addEventListener('click', async e => {
    if (!F) return;
    const t = e.target;
    if (t.closest('[data-volver]')) return cerrarFicha();
    if (t.closest('[data-descartar]')) return t.closest('.medio').remove();
    const esP = F.tipo === 'proyecto';
    const id = esP ? F.proyecto.id : F.pagina.id;
    const pre = esP ? 'proyecto' : 'pagina';
    if (t.closest('[data-publicar]')) {
      clearTimeout(tTexto);
      if (guardarTextoPendiente) await guardarTextoPendiente();
      await api(pre + '_publicar', { id });
      F.nuevo = false;
      await recargarFicha();
      $$('.sed-guardado', capa).forEach(el => { el.textContent = 'Publicado'; });
      return;
    }
    if (t.closest('[data-descartar-cambios]')) {
      if (!confirm('¿Descartar los cambios sin publicar? Se vuelve a lo que se ve en el sitio.')) return;
      clearTimeout(tTexto); guardarTextoPendiente = null;
      await api(pre + '_descartar', { id });
      return recargarFicha();
    }
    if (t.closest('[data-ocultar]')) {
      const estado = esP ? F.proyecto.estado : F.pagina.estado;
      const ocultar = estado !== 'oculto';
      if (ocultar && !confirm('¿Ocultar del sitio? Deja de verse de inmediato; se puede volver a mostrar.')) return;
      await api(pre + '_visibilidad', { id, oculto: ocultar ? 1 : 0 });
      return recargarFicha();
    }
    if (t.closest('[data-eliminar]')) {
      const nom = esP ? F.proyecto.titulo : F.pagina.titulo;
      if (!confirm('¿Eliminar «' + nom + '»' + (esP ? ' con todas sus imágenes y sus ventanas de la portada' : '') + '? Se quita del sitio de inmediato y no se puede deshacer.')) return;
      await api(pre + '_eliminar', { id });
      F.nuevo = false;
      return cerrarFicha();
    }
    if (!esP) return;
    const mod = t.closest('[data-modulo]');
    if (mod) {
      await guardarCampos({ modulo: mod.dataset.modulo });
      $$('[data-modulo]', capa).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.modulo === F.proyecto.modulo)));
      return;
    }
    const md = t.closest('.medio[data-id]');
    if (!md) return;
    const mid = +md.dataset.id;
    if (t.closest('[data-borrar]')) {
      if (!confirm('¿Quitar esta imagen del proyecto? Si ya estaba publicada, se quita del sitio al publicar los cambios.')) return;
      const j = await api('medio_borrar', { id: mid });
      F.medios = F.medios.filter(x => x.id !== mid);
      tomarProyecto(j.proyecto);
      F.medios.forEach(x => { x.portada = x.id === F.proyecto.portada; });
      return refrescarGaleria();
    }
    if (t.closest('[data-portada]')) {
      const j = await api('medio_portada', { id: mid, foco: [50, 50] });
      tomarProyecto(j.proyecto);
      F.medios.forEach(x => { x.portada = x.id === mid; });
      return refrescarGaleria();
    }
    const img = t.closest('.es-portada .cuerpo img');
    if (img) {
      const r = img.getBoundingClientRect();
      const foco = [Math.round((e.clientX - r.left) / r.width * 100), Math.round((e.clientY - r.top) / r.height * 100)];
      const j = await api('medio_portada', { id: mid, foco });
      tomarProyecto(j.proyecto);
      const f = $('.foco', md);
      if (f) { f.style.left = foco[0] + '%'; f.style.top = foco[1] + '%'; }
    }
  });

  capa.addEventListener('change', async e => {
    if (!F) return;
    if (F.tipo === 'pagina') {
      const c = e.target.closest('[data-pc]');
      if (!c || c.dataset.pc === 'texto') return;
      try { await guardarPagina({ [c.dataset.pc]: c.value }); }
      catch (err) { c.value = F.pagina[c.dataset.pc] || ''; }
      return;
    }
    const gal = e.target.closest('[data-gal]');
    if (gal) {
      const md = gal.closest('.medio');
      const id = +md.dataset.id;
      const j = await api('medio_galeria', { id, galeria: gal.checked ? 1 : 0 });
      tomarProyecto(j.proyecto);
      const x = F.medios.find(z => z.id === id); if (x) x.galeria = gal.checked ? 1 : 0;
      md.classList.toggle('fuera', !gal.checked);
      return;
    }
    const campo = e.target.closest('[data-c]');
    if (!campo) return;
    const c = campo.dataset.c;
    let valor = campo.value;
    if (c === 'cliente') {
      const n = valor.trim();
      if (!n) { campo.value = F.proyecto.cliente === 'Sin cliente' ? '' : F.proyecto.cliente; return; }
      const ex = D.clientes.find(x => x.nombre.toLowerCase() === n.toLowerCase());
      valor = ex ? ex.id : n;
    }
    try {
      await guardarCampos({ [c]: valor });
    } catch (err) {
      if (c === 'slug' || c === 'titulo') campo.value = F.proyecto[c];
      return;
    }
    if (c === 'slug' || c === 'titulo') $('[data-c="slug"]', capa).value = F.proyecto.slug;
    if (c === 'cliente' || c === 'rubro' || c === 'tipo') {
      $('#fe-clasif').innerHTML = esc(clasif(F.proyecto)) || '<span style="color:#aaa">Sin tipo ni rubro</span>';
      if (c === 'cliente') {
        const cli = D.clientes.find(x => x.id === F.proyecto.clienteId);
        const rc = cli && cli.rubro ? nombreRubro(cli.rubro) : '';
        $('[data-c="rubro"] option[value=""]', capa).textContent = rc ? 'Del cliente: ' + rc : 'Del cliente (sin rubro)';
      }
    }
  });

  /* ---------- Páginas ---------- */
  async function paginaNueva() {
    const j = await api('pagina_crear', {});
    await abrirPagina(j.id, true);
  }
  async function guardarPagina(campos) {
    const j = await api('pagina_guardar', { id: F.pagina.id, campos });
    Object.assign(F.pagina, campos, { cambios: true, slug: j.slug });
    const s = $('[data-pc="slug"]', capa);
    if (s && document.activeElement !== s) s.value = j.slug;
    actualizarBarra();
  }
  function dibujarPagina() {
    const g = F.pagina;
    capa.innerHTML = `
      <div class="barra"></div>
      <div class="fe fe-pagina">
        <div class="obj datos-ed">
          <h3>Página</h3>
          <label>Nombre en el menú<input data-pc="titulo" value="${esc(g.titulo)}" maxlength="160"></label>
          <label>Dirección<span class="slug"><span>/</span><input data-pc="slug" value="${esc(g.slug)}"></span></label>
          <label>Enlace externo <span class="nota">(opcional)</span><input data-pc="enlace" value="${esc(g.enlace)}" placeholder="https://"></label>
          <p class="nota">Mientras la página no tenga texto, el menú lleva a este enlace (por ejemplo, la página en el sitio actual).</p>
          <div class="estado-ed" id="pg-estado"></div>
        </div>
        <div class="pg-centro">
          <div class="obj pg-tit">
            <div class="pg-linea pg-e-ante" contenteditable="true" data-pc-linea="ante" data-vacio="Antetítulo (opcional)">${esc(g.ante || '')}</div>
            <h2 class="tit-pagina" contenteditable="true" id="pg-enc" data-vacio="Sin título visible: escribe para agregar uno">${esc(g.encabezado === null ? g.titulo : g.encabezado)}</h2>
            <div class="pg-linea pg-e-baj" contenteditable="true" data-pc-linea="baj" data-vacio="Bajada (opcional)">${esc(g.baj || '')}</div>
            <p class="enc-nota"><span id="pg-enc-estado"></span> <button type="button" class="enlace" id="pg-enc-menu">Usar el nombre del menú</button></p>
          </div>
          <div class="pg-filas" id="pg-filas"></div>
          <div class="pg-agregar">
            <span class="nota">Fila nueva:</span>
            <button type="button" class="sb" data-nueva-fila="titulo">+ Título</button>
            <button type="button" class="sb" data-nueva-fila="texto">+ Texto</button>
            <button type="button" class="sb" data-nueva-fila="imagen">+ Imagen</button>
            <button type="button" class="sb" data-nueva-fila="espacio">+ Fila en blanco</button>
          </div>
          <p class="nota pg-ayuda">Cada fila tiene 4 columnas. Arrastra los bloques por el asa (también a otra fila) y cambia su ancho desde la esquina. Para un filete, pasa el cursor entre dos filas o entre dos bloques y haz clic.</p>
          <input type="file" id="pg-arch" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
        </div>
      </div>`;
    actualizarBarra();
    const prog = programador(campos => guardarPagina(campos));
    progBloques = () => prog('bloques', F.pagina.bloques);
    dibujarBloques();
    // Título visible: sigue al nombre del menú (encabezado null) hasta que se edita; vacío = sin título visible
    const enc = $('#pg-enc', capa);
    const estadoEnc = () => {
      const g2 = F.pagina;
      $('#pg-enc-estado', capa).textContent = g2.encabezado === null ? 'Título de la página: igual al nombre del menú.'
        : g2.encabezado === '' ? 'Esta página no muestra título (el nombre queda para lectores de pantalla).' : 'Título de la página distinto del nombre del menú.';
      $('#pg-enc-menu', capa).hidden = g2.encabezado === null;
    };
    estadoEnc();
    $('[data-pc="titulo"]', capa).addEventListener('input', e => { if (F.pagina.encabezado === null) enc.textContent = e.target.value; });
    enc.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); enc.blur(); } });
    enc.addEventListener('paste', ev => { ev.preventDefault(); document.execCommand('insertText', false, (ev.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); });
    enc.addEventListener('input', () => {
      const t = enc.textContent.replace(/\s+/g, ' ').trim();
      if (!t) enc.innerHTML = '';
      F.pagina.encabezado = t;
      prog('encabezado', t);
      estadoEnc();
    });
    // Antetítulo y bajada de la página: una línea de texto plano cada uno
    $$('[data-pc-linea]', capa).forEach(ln => {
      ln.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ln.blur(); } });
      ln.addEventListener('paste', ev => { ev.preventDefault(); document.execCommand('insertText', false, (ev.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); });
      ln.addEventListener('input', () => {
        const v = ln.textContent.replace(/\s+/g, ' ').trim();
        if (!v) ln.innerHTML = '';
        F.pagina[ln.dataset.pcLinea] = v;
        prog(ln.dataset.pcLinea, v);
      });
    });
    $('#pg-enc-menu', capa).addEventListener('click', () => {
      F.pagina.encabezado = null;
      enc.textContent = $('[data-pc="titulo"]', capa).value;
      prog('encabezado', null);
      estadoEnc();
    });
  }

  // Estado de la página (en Datos): Publicada o Borrador; los cambios de una página publicada se publican aparte
  function estadoPaginaHtml() {
    const el = $('#pg-estado', capa);
    if (!el) return;
    const g = F.pagina, publicada = g.estado === 'publicado';
    const pub = D.publica;
    el.innerHTML = `<h3>Estado</h3>
      <div class="estado-opc" role="group" aria-label="Estado de la página">
        <button type="button" data-pg-estado="publicado" aria-pressed="${publicada}"${pub ? '' : ' disabled'}>Publicada</button>
        <button type="button" data-pg-estado="borrador" aria-pressed="${!publicada}"${pub ? '' : ' disabled'}>Borrador</button>
      </div>
      <p class="nota">${publicada ? (g.cambios ? 'Se ve en el sitio. Hay cambios guardados en borrador que aún no se publican.' : 'Se ve en el sitio tal como está aquí.')
        : 'No se ve en el sitio. Los cambios se guardan solos en el borrador.'}</p>
      ${pub && publicada && g.cambios ? '<button type="button" class="sb prim" data-pg-estado="publicado">Publicar cambios</button>' : ''}
      ${pub ? '' : '<p class="nota">Solo un socio puede publicar la página o pasarla a borrador.</p>'}`;
  }
  capa.addEventListener('click', async e => {
    const b = e.target.closest('[data-pg-estado]');
    if (!b || !F || F.tipo !== 'pagina' || b.disabled) return;
    const g = F.pagina, quiere = b.dataset.pgEstado;
    if (quiere === 'publicado') {
      if (g.estado === 'publicado' && !g.cambios) return;
      clearTimeout(tTexto);
      if (guardarTextoPendiente) await guardarTextoPendiente();
      await api('pagina_publicar', { id: g.id });
      F.nuevo = false;
    } else {
      if (g.estado !== 'publicado') return;
      if (!confirm('¿Pasar la página a borrador? Deja de verse en el sitio de inmediato; su contenido se conserva.')) return;
      await api('pagina_borrador', { id: g.id });
    }
    await recargarFicha();
    $$('.sed-guardado', capa).forEach(el => { el.textContent = quiere === 'publicado' ? 'Publicada' : 'Pasó a borrador'; });
  });

  /* ---------- Páginas: filas de bloques (texto e imagen) en una grilla de 12 columnas ---------- */
  let progBloques = () => {};
  let prosaActiva = null;
  let bloqueImagen = null;   // [fila, bloque] que espera una imagen del selector de archivos
  const COLS = 4;
  const sumaFila = (f, salvo) => f.b.reduce((s, b) => s + (b === salvo ? 0 : b.w), 0);
  const NOMBRE_B = { texto: 'Texto', imagen: 'Imagen', titulo: 'Título', espacio: 'Espacio' };
  const ESTILOS = {
    titulo: { t1: 'Título', t2: 'Subtítulo' },
    texto: { normal: 'Texto normal', destacado: 'Destacado', nota: 'Nota' },
  };
  const ALTOS = { auto: 'Alto de la fila', s: 'Pequeño', m: 'Mediano', l: 'Grande' };
  const nuevoBloque = (t, w, solo) => t === 'texto' ? { t, w, html: '', e: 'normal' }
    : t === 'titulo' ? { t, w, ante: '', txt: '', baj: '', e: 't1' }
    : t === 'espacio' ? { t, w, a: solo ? 'm' : 'auto' } : { t: 'imagen', w, m: 0, alt: '' };
  const BOTONES_AGREGAR = '<button type="button" data-agregar-bloque="titulo">+ Título</button><button type="button" data-agregar-bloque="texto">+ Texto</button><button type="button" data-agregar-bloque="imagen">+ Imagen</button><button type="button" data-agregar-bloque="espacio">+ Espacio</button>';
  function bloqueHtml(b, fi, bi) {
    const opciones = (o, v) => Object.entries(o).map(([k, n]) => `<option value="${k}"${v === k ? ' selected' : ''}>${n}</option>`).join('');
    const est = ESTILOS[b.t] ? `<select class="pg-estilo" data-estilo aria-label="Estilo">${opciones(ESTILOS[b.t], b.e)}</select>`
      : b.t === 'espacio' ? `<select class="pg-estilo" data-alto aria-label="Alto del espacio">${opciones(ALTOS, b.a)}</select>` : '';
    const cab = `<div class="pg-b-cab">${ASA}<span class="tit">${NOMBRE_B[b.t]} · ${b.w} col</span>${est}
      <button type="button" class="x" data-quitar-bloque title="Quitar el bloque">×</button></div>`;
    let cuerpo;
    if (b.t === 'texto') {
      cuerpo = `${HERR}<div class="prosa pg-e-${b.e || 'normal'}" contenteditable="true" data-vacio="Escribe aquí">${b.html || ''}</div>`;
    } else if (b.t === 'titulo') {
      cuerpo = `<div class="pg-tb">
        <div class="pg-linea pg-e-ante" contenteditable="true" data-campo="ante" data-vacio="Antetítulo (opcional)">${esc(b.ante || '')}</div>
        <div class="pg-linea pg-titulo pg-e-${b.e || 't1'}" contenteditable="true" data-campo="txt" data-vacio="Título">${esc(b.txt || '')}</div>
        <div class="pg-linea pg-e-baj" contenteditable="true" data-campo="baj" data-vacio="Bajada (opcional)">${esc(b.baj || '')}</div></div>`;
    } else if (b.t === 'espacio') {
      cuerpo = `<div class="pg-esp pg-esp-${b.a}">Espacio en blanco</div>`;
    } else {
      const m = b.m && F.pagina.medios[String(b.m)];
      cuerpo = m ? `<div class="pg-img" data-elegir-imagen title="Clic para reemplazar la imagen"><img src="${esc(m.mini)}" alt="" style="aspect-ratio:${m.w}/${m.h};background:${m.color || '#ddd'}"></div>
          <label class="pg-alt">Descripción <span class="nota">(texto alternativo)</span><input data-alt value="${esc(b.alt || '')}" maxlength="255"></label>`
        : `<div class="pg-img vacia" data-elegir-imagen tabindex="0" role="button">Suelta una imagen aquí o haz clic para elegirla</div>`;
    }
    const sepV = bi > 0 ? `<button type="button" class="pg-vsep${b.fi ? ' on' : ''}" data-filete-v title="${b.fi ? 'Quitar el filete vertical' : 'Agregar un filete vertical'}" aria-pressed="${!!b.fi}"></button>` : '';
    return `<div class="pg-b obj${b.t === 'espacio' ? ' es-espacio' : ''}" data-f="${fi}" data-i="${bi}" style="grid-column:span ${b.w}">${sepV}${cab}${cuerpo}<span class="tirador" title="Arrastra para cambiar el ancho"></span></div>`;
  }
  function dibujarBloques() {
    const cont = $('#pg-filas', capa);
    if (!cont) return;
    const filas = F.pagina.bloques;
    cont.innerHTML = filas.map((f, fi) => {
      const libre = COLS - sumaFila(f);
      const sep = fi > 0 ? `<button type="button" class="pg-hsep${f.fh ? ' on' : ''}" data-filete-h="${fi}" title="${f.fh ? 'Quitar el filete' : 'Agregar un filete entre estas filas'}" aria-pressed="${!!f.fh}"><span></span></button>` : '';
      return `${sep}<div class="pg-fila" data-f="${fi}">
        <span class="pg-fila-asa" title="Arrastra para mover la fila">${ASA}</span>
        <div class="pg-grid">
          ${f.b.map((b, bi) => bloqueHtml(b, fi, bi)).join('')}
          ${libre ? `<div class="pg-mas" style="grid-column:span ${libre}">${BOTONES_AGREGAR}</div>` : ''}
        </div></div>`;
    }).join('') || '<p class="nota pg-vacia">La página aún no tiene contenido. Agrega una fila.</p>';
    $$('.pg-b', cont).forEach(el => {
      const b = filas[+el.dataset.f].b[+el.dataset.i];
      const pr = $('.prosa', el);
      if (pr) editorTexto(pr, $('.herr', el), html => { b.html = html; progBloques(); });
      // Título: antetítulo, título y bajada, cada uno en una línea de texto plano (Enter pasa a la siguiente)
      const lineas = $$('.pg-linea', el);
      lineas.forEach((ln, k) => {
        ln.addEventListener('keydown', e => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (lineas[k + 1]) lineas[k + 1].focus(); else ln.blur();
        });
        ln.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ')); });
        ln.addEventListener('input', () => { b[ln.dataset.campo] = ln.textContent.replace(/\s+/g, ' ').trim(); if (!b[ln.dataset.campo]) ln.innerHTML = ''; progBloques(); });
      });
      const ti = $('.pg-titulo', el);
      const st = $('[data-estilo]', el);
      if (st) st.addEventListener('change', () => {
        b.e = st.value;
        const z = pr || ti;
        z.className = z.className.replace(/pg-e-\w+/, 'pg-e-' + b.e);
        progBloques();
      });
      const al = $('[data-alto]', el);
      if (al) al.addEventListener('change', () => { b.a = al.value; $('.pg-esp', el).className = 'pg-esp pg-esp-' + b.a; progBloques(); });
      const alt = $('[data-alt]', el);
      if (alt) alt.addEventListener('input', () => { b.alt = alt.value; progBloques(); });
    });
  }
  function cambiarBloques() { dibujarBloques(); progBloques(); }

  capa.addEventListener('click', e => {
    if (!F || F.tipo !== 'pagina') return;
    const t = e.target;
    const nf = t.closest('[data-nueva-fila]');
    if (nf) {
      F.pagina.bloques.push({ fh: 0, b: [nuevoBloque(nf.dataset.nuevaFila, COLS, true)] });
      cambiarBloques();
      const fs = $$('.pg-fila', capa), ult = fs[fs.length - 1];
      if (ult) { ult.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); const pr = $('.prosa, .pg-titulo', ult); if (pr) pr.focus(); }
      return;
    }
    const hs = t.closest('[data-filete-h]');
    if (hs) {
      const f = F.pagina.bloques[+hs.dataset.fileteH];
      f.fh = f.fh ? 0 : 1;
      return cambiarBloques();
    }
    const fila = t.closest('.pg-fila');
    if (!fila) return;
    const f = F.pagina.bloques[+fila.dataset.f];
    const ab = t.closest('[data-agregar-bloque]');
    if (ab) {
      f.b.push(nuevoBloque(ab.dataset.agregarBloque, COLS - sumaFila(f)));
      cambiarBloques();
      const nb = $$(`.pg-fila[data-f="${fila.dataset.f}"] .pg-b`, capa).pop();
      const pr = nb && $('.prosa, .pg-titulo', nb);
      if (pr) pr.focus();
      return;
    }
    const be = t.closest('.pg-b');
    if (!be) return;
    if (t.closest('[data-filete-v]')) {
      const b = f.b[+be.dataset.i];
      b.fi = b.fi ? 0 : 1;
      return cambiarBloques();
    }
    if (t.closest('[data-quitar-bloque]')) {
      f.b.splice(+be.dataset.i, 1);
      if (!f.b.length) F.pagina.bloques.splice(+fila.dataset.f, 1);
      return cambiarBloques();
    }
    if (t.closest('[data-elegir-imagen]')) {
      bloqueImagen = f.b[+be.dataset.i];
      $('#pg-arch', capa).click();
    }
  });
  capa.addEventListener('change', e => {
    if (e.target.id !== 'pg-arch' || !bloqueImagen) return;
    const arch = e.target.files[0];
    e.target.value = '';
    if (arch) subirImagenBloque(bloqueImagen, arch);
  });
  capa.addEventListener('dragover', e => { const z = e.target.closest && e.target.closest('.pg-img'); if (z && F && F.tipo === 'pagina') { e.preventDefault(); z.classList.add('sobre'); } });
  capa.addEventListener('dragleave', e => { const z = e.target.closest && e.target.closest('.pg-img'); if (z) z.classList.remove('sobre'); });
  capa.addEventListener('drop', e => {
    const z = e.target.closest && e.target.closest('.pg-img');
    if (!z || !F || F.tipo !== 'pagina') return;
    e.preventDefault(); z.classList.remove('sobre');
    const be = z.closest('.pg-b');
    const b = F.pagina.bloques[+be.dataset.f].b[+be.dataset.i];
    if (e.dataTransfer.files[0]) subirImagenBloque(b, e.dataTransfer.files[0]);
  });
  async function subirImagenBloque(b, arch) {
    const marca = $$('.pg-b', capa).find(el => F.pagina.bloques[+el.dataset.f].b[+el.dataset.i] === b);
    const zona = marca && $('.pg-img', marca);
    try {
      if (zona) zona.textContent = 'Subiendo…';
      const f = arch.type === 'image/gif' ? arch : await preparar(arch);
      const fd = new FormData(); fd.append('pagina', F.pagina.id); fd.append('archivo', f);
      const r = await fetch('sitio-api.php?accion=pagina_imagen_subir', { method: 'POST', headers: { 'X-CSRF': CSRF }, body: fd });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || 'No se pudo subir.');
      F.pagina.medios[String(j.id)] = j.medio;
      b.m = j.id;
      cambiarBloques();
    } catch (err) {
      alert(err.message);
      dibujarBloques();
    }
  }

  // Arrastre de filas (asa de la fila) y de bloques (asa del bloque, también a otra fila o a una fila nueva)
  capa.addEventListener('pointerdown', e => {
    if (!F || F.tipo !== 'pagina' || e.button !== 0) return;
    const asa = e.target.closest('.asa');
    const tir = e.target.closest('.pg-b > .tirador');
    if (tir) return anchoBloque(e, tir.closest('.pg-b'));
    if (!asa) return;
    const be = asa.closest('.pg-b');
    if (be) return moverBloque(e, be);
    const fe = asa.closest('.pg-fila');
    if (fe && asa.closest('.pg-fila-asa')) {
      ordenar(e, fe, $('#pg-filas', capa), '.pg-fila', () => {
        const orden = $$('#pg-filas > .pg-fila', capa).map(x => +x.dataset.f);
        F.pagina.bloques = orden.map(i => F.pagina.bloques[i]);
        cambiarBloques();
      }, { scroll: capa });
    }
  });
  function anchoBloque(e, be) {
    e.preventDefault();
    const f = F.pagina.bloques[+be.dataset.f], b = f.b[+be.dataset.i];
    const grid = be.parentElement, gr = grid.getBoundingClientRect();
    const col = (gr.width - (COLS - 1) * parseFloat(getComputedStyle(grid).columnGap || 0)) / COLS;
    const izq = be.getBoundingClientRect().left;
    const max = COLS - sumaFila(f, b);
    const mas = $('.pg-mas', grid);
    grid.classList.add('midiendo');
    const mover = ev => {
      const w = Math.max(1, Math.min(max, Math.round((ev.clientX - izq) / (col + parseFloat(getComputedStyle(grid).columnGap || 0)))));
      if (w === b.w) return;
      b.w = w;
      be.style.gridColumn = 'span ' + w;
      $('.pg-b-cab .tit', be).textContent = NOMBRE_B[b.t] + ' · ' + w + ' col';
      if (mas) { const l = COLS - sumaFila(f); mas.hidden = !l; mas.style.gridColumn = 'span ' + Math.max(1, l); }
    };
    const fin = () => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', fin);
      grid.classList.remove('midiendo');
      cambiarBloques();
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', fin);
  }
  function moverBloque(e, be) {
    const fi = +be.dataset.f, bi = +be.dataset.i;
    const b = F.pagina.bloques[fi].b[bi];
    const hueco = document.createElement('div');
    hueco.className = 'pg-hueco';
    let destino = null;   // {fila: índice o 'nueva', pos, w}
    const nueva = document.createElement('div');
    nueva.className = 'pg-nueva-zona';
    nueva.textContent = 'Suelta aquí para crear una fila nueva';
    $('#pg-filas', capa).after(nueva);
    arrastre(e, {
      origen: be, ocultar: true, scroll: capa,
      mover(x, y) {
        destino = null; hueco.remove(); nueva.classList.remove('sobre');
        const nr = nueva.getBoundingClientRect();
        if (y >= nr.top - 8 && y <= nr.bottom + 8) { nueva.classList.add('sobre'); destino = { fila: 'nueva' }; return; }
        const grids = $$('.pg-grid', capa);
        const g = grids.find(gd => { const r = gd.getBoundingClientRect(); return y >= r.top - 10 && y <= r.bottom + 10; });
        if (!g) return;
        const tfi = +g.closest('.pg-fila').dataset.f, f = F.pagina.bloques[tfi];
        const libre = COLS - sumaFila(f, b);
        if (libre < 1) { g.appendChild(hueco); hueco.className = 'pg-hueco no'; hueco.style.gridColumn = 'span ' + COLS; hueco.textContent = 'Fila completa'; return; }
        const w = Math.min(b.w, libre);
        const otros = $$(':scope > .pg-b', g).filter(x => x !== be);
        let pos = otros.length, antes = $('.pg-mas', g);
        for (let k = 0; k < otros.length; k++) {
          const r = otros[k].getBoundingClientRect();
          if (x < r.left + r.width / 2) { pos = k; antes = otros[k]; break; }
        }
        hueco.className = 'pg-hueco'; hueco.textContent = ''; hueco.style.gridColumn = 'span ' + w;
        if (antes) g.insertBefore(hueco, antes); else g.appendChild(hueco);
        destino = { fila: tfi, pos, w };
      },
      soltar(x) {
        hueco.remove(); nueva.remove();
        if (x === null || !destino) return;
        const filas = F.pagina.bloques;
        filas[fi].b.splice(bi, 1);
        if (destino.fila === 'nueva') {
          b.w = COLS; b.fi = 0;
          filas.push({ fh: 0, b: [b] });
        } else {
          b.w = destino.w;
          filas[destino.fila].b.splice(destino.pos, 0, b);
          filas[destino.fila].b.forEach((x, k) => { if (k === 0) x.fi = 0; });
        }
        F.pagina.bloques = filas.filter(f => f.b.length);
        cambiarBloques();
      },
    });
  }

  /* ---------- Texto: guardado en borrador y edición sobre la ficha ---------- */
  // Agrupa cambios de texto y los guarda en el borrador a los 0,9 s
  function programador(guardarFn) {
    let sucio = {};
    const guardar = async () => {
      const campos = sucio; sucio = {};
      guardarTextoPendiente = null;
      if (Object.keys(campos).length) await guardarFn(campos).catch(() => {});
    };
    return (k, v) => {
      sucio[k] = v;
      guardarTextoPendiente = guardar;
      clearTimeout(tTexto);
      tTexto = setTimeout(guardar, 900);
    };
  }
  function editorTexto(prosa, herr, alCambiar) {
    eventosProsa(prosa, alCambiar);
    barraFormato(herr, () => prosa, () => alCambiar(prosa.innerHTML));
  }
  function eventosProsa(prosa, alCambiar) {
    prosa.addEventListener('focus', () => {
      try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* */ }
      // Texto vacío: se parte con un párrafo, para que lo escrito no quede suelto
      if (!prosa.textContent.trim() && !prosa.querySelector('li')) {
        prosa.innerHTML = '<p><br></p>';
        const r = document.createRange(); r.setStart(prosa.firstChild, 0); r.collapse(true);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      }
    });
    prosa.addEventListener('blur', () => { if (!prosa.textContent.trim() && !prosa.querySelector('li')) prosa.innerHTML = ''; });
    prosa.addEventListener('input', () => alCambiar(prosa.innerHTML));
    prosa.addEventListener('paste', e => {
      e.preventDefault();
      const t = (e.clipboardData || window.clipboardData).getData('text/plain');
      const parr = t.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
      if (parr.length > 1) document.execCommand('insertHTML', false, parr.map(s => '<p>' + esc(s).replace(/\n/g, '<br>') + '</p>').join(''));
      else document.execCommand('insertText', false, t);
    });
  }
  // Barra de formato; actúa sobre la prosa que entrega prosaDe() (en las páginas, el último bloque de texto con foco)
  function barraFormato(herr, prosaDe, avisar) {
    herr.addEventListener('mousedown', e => e.preventDefault());
    herr.addEventListener('click', e => {
      const b = e.target.closest('[data-cmd]');
      const prosa = prosaDe();
      if (!b || !prosa) return;
      prosa.focus();
      const cmd = b.dataset.cmd;
      if (cmd === 'h3') {
        const nodo = document.getSelection().anchorNode || prosa;
        const el = nodo.nodeType === 1 ? nodo : nodo.parentElement;
        document.execCommand('formatBlock', false, el && el.closest('h3') ? 'p' : 'h3');
      } else if (cmd === 'link') {
        const url = prompt('Dirección del enlace (https://…)', 'https://');
        if (url && /^https?:\/\/\S+$/.test(url)) document.execCommand('createLink', false, url);
      } else if (cmd === 'limpiar') {
        document.execCommand('removeFormat'); document.execCommand('unlink'); document.execCommand('formatBlock', false, 'p');
      } else {
        document.execCommand(cmd);
      }
      prosa.dispatchEvent(new Event('input'));
      if (avisar) avisar();
    });
  }

  /* =================================================================================================
     LISTA
     ================================================================================================= */
  let ordenLista = null;   // Map id de proyecto → posición de su fila (para conservar el orden entre cambios)
  let buscaLista = '';
  const abiertas = new Set();

  function filasLista() {
    const grupos = new Map();
    D.proyectos.forEach(p => {
      const k = p.serie ? 's' + p.serie : 'p' + p.id;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(p);
    });
    const portada = new Map();
    D.ventanas.forEach((v, i) => { if (!portada.has(v.p)) portada.set(v.p, i); });
    const filas = [...grupos.entries()].map(([k, eds]) => {
      eds = eds.slice().sort((a, b) => (a.anio || 0) - (b.anio || 0));
      const ultimo = eds[eds.length - 1];
      return {
        k, eds, ultimo,
        ol: Math.max(...eds.map(p => p.ol || 0)),
        pt: Math.min(...eds.map(p => portada.has(p.id) ? portada.get(p.id) : Infinity)),
        prev: ordenLista ? Math.min(...eds.map(p => ordenLista.has(p.id) ? ordenLista.get(p.id) : -1)) : 0,
      };
    });
    const anio = f => f.ultimo.anio || 0;
    if (ordenLista) filas.sort((a, b) => (a.prev - b.prev) || (anio(b) - anio(a)));
    else filas.sort((a, b) => ((a.ol > 0) - (b.ol > 0)) || (a.ol - b.ol) || (a.pt - b.pt) || (anio(b) - anio(a)));
    return filas;
  }

  function renderLista() {
    const filas = filasLista();
    ordenLista = new Map();
    filas.forEach((f, i) => f.eds.forEach(p => ordenLista.set(p.id, i)));
    const sec = $('#v-lista');
    sec.innerHTML = `
      <div class="pt-cab"><span class="estado" id="ls-estado"></span>
        <div class="acc"><button type="button" class="sb" id="ls-descartar">Descartar cambios</button>
        <button type="button" class="sb prim" id="ls-publicar" data-solo-socios>Publicar lista</button></div></div>
      <div class="ls-cab"><p>Es el orden de la vista lista del sitio. Arrastra cada fila por su asa para ordenarla; abre una fila (+) y arrastra una edición a otra fila para unirla a esa serie.</p>
        <input type="search" id="ls-buscar" placeholder="Buscar" value="${esc(buscaLista)}">
        <button type="button" class="sb" id="ls-crono" title="Ordena las filas por año, de la más reciente a la más antigua (queda en borrador)">Restablecer orden cronológico</button>
        <button type="button" class="sb" data-nuevo>+ Proyecto nuevo</button></div>
      <div class="mesa"><div class="ls" id="ls">${filas.map(filaHtml).join('')}</div></div>`;
    $('#ls-buscar').addEventListener('input', e => { buscaLista = e.target.value; filtrarLista(); });
    $('#ls-crono').addEventListener('click', ordenCronologico);
    $('#ls-publicar').addEventListener('click', async () => {
      const j = await api('lista_publicar', {});
      D.proyectos = j.proyectos; P = new Map(D.proyectos.map(p => [p.id, p])); D.listaCambios = false;
      ordenLista = null; renderLista();
    });
    $('#ls-descartar').addEventListener('click', async () => {
      if (!confirm('¿Descartar los cambios de la lista (orden y series) y volver a la versión publicada?')) return;
      const j = await api('lista_descartar', {});
      D.proyectos = j.proyectos; P = new Map(D.proyectos.map(p => [p.id, p])); D.listaCambios = false;
      ordenLista = null; renderLista();
    });
    estadoLista();
    filtrarLista();
  }
  function estadoLista() {
    const e = $('#ls-estado');
    if (!e) return;
    e.textContent = D.listaCambios ? 'Hay cambios sin publicar en la lista (orden o series)' : 'Lista publicada: es la que se ve en el sitio';
    e.classList.toggle('cambios', !!D.listaCambios);
    $('#ls-publicar').disabled = !D.listaCambios;
    $('#ls-descartar').hidden = !D.listaCambios;
  }
  function filtrarLista() {
    const q = buscaLista.trim().toLowerCase();
    $$('#ls .lf').forEach(el => { el.hidden = !!q && !el.dataset.busca.includes(q); });
  }

  function filaHtml(f) {
    const p = f.ultimo;
    const anios = f.eds.map(e => e.anio).filter(Boolean);
    const busca = f.eds.map(e => e.titulo + ' ' + e.cliente + ' ' + (e.anio || '')).join(' ').toLowerCase();
    const unico = f.eds.length === 1;
    const abierta = abiertas.has(f.k);
    return `<div class="obj lf" data-k="${f.k}" data-ids="${f.eds.map(e => e.id).join(',')}" data-busca="${esc(busca)}">
      <div class="linea">${ASA}<div class="mini img-fondo" data-abrir="${p.id}" style="${fondo(p.mini, p.foco, p.color)};cursor:pointer"></div>
        <div class="nom" data-abrir="${p.id}">${esc(p.titulo)} <span>/ ${esc(p.cliente)}</span></div>
        <div class="clas">${esc(clasif(p))}</div>
        <div class="anios">${anios.join(' · ')}</div>
        <div>${unico ? etqEstado(p) + (p.cambios ? ' <span class="etq borrador">Cambios sin publicar</span>' : '') : `<span class="nota" style="font-size:.82rem">${f.eds.length} ediciones</span>`}</div>
        <button type="button" class="abrir" data-plegar aria-expanded="${abierta}" title="${abierta ? 'Cerrar' : 'Ver ediciones'}">${abierta ? '−' : '+'}</button></div>
      <div class="eds"${abierta ? '' : ' hidden'}>${f.eds.map(e => `<div class="obj ed" data-id="${e.id}">
          <div class="obj-cab">${ASA}<span class="tit">${e.anio || esc(e.titulo)}</span>${etqEstado(e)}</div>
          <div class="mini img-fondo" data-abrir="${e.id}" style="${fondo(e.mini, e.foco, e.color)}" title="Abrir la ficha"></div></div>`).join('')}
        <div class="soltar">${unico ? 'Arrastra aquí una edición de otra fila para formar una serie' : 'Suelta aquí una edición para unirla a esta serie'}</div></div></div>`;
  }

  // Orden cronológico: cada fila por el año de su edición más reciente, de la más nueva a la más antigua;
  // sin año al final; a igual año, por título. Queda en el borrador de la lista, como cualquier cambio de orden.
  function ordenCronologico() {
    const ls = $('#ls');
    const filas = $$('#ls .lf').map(el => {
      const eds = el.dataset.ids.split(',').map(id => P.get(+id)).filter(Boolean);
      const anio = Math.max(0, ...eds.map(p => p.anio || 0));
      return { el, anio, tit: (eds[0] && eds[0].titulo || '').toLowerCase() };
    });
    filas.sort((a, b) => ((a.anio === 0) - (b.anio === 0)) || (b.anio - a.anio) || a.tit.localeCompare(b.tit, 'es'));
    filas.forEach(f => ls.appendChild(f.el));
    guardarOrdenLista();
  }

  function guardarOrdenLista() {
    const filas = $$('#ls .lf').map(el => el.dataset.ids.split(',').map(Number));
    ordenLista = new Map();
    filas.forEach((ids, i) => ids.forEach(id => {
      ordenLista.set(id, i);
      const p = P.get(id); if (p) p.ol = i + 1;
    }));
    D.listaCambios = true; estadoLista();
    return api('lista_orden', { filas }).catch(() => {});
  }

  function arrastrarEdicion(e, el) {
    const id = +el.dataset.id;
    const fila = el.closest('.lf');
    const enSerie = fila.dataset.ids.split(',').length > 1;
    let zona = null;
    if (enSerie) {
      zona = document.createElement('div');
      zona.className = 'separar';
      zona.textContent = 'Suelta aquí para separarla de la serie';
      document.body.appendChild(zona);
    }
    const destinoEn = (x, y) => {
      const bajo = document.elementFromPoint(x, y);
      const f = bajo && bajo.closest('#ls .lf');
      return f && f !== fila ? f : null;
    };
    const sobreZona = (x, y) => { if (!zona) return false; const r = zona.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
    arrastre(e, {
      origen: el,
      mover(x, y) {
        const d = destinoEn(x, y);
        $$('#ls .lf.destino').forEach(f => { if (f !== d) f.classList.remove('destino'); });
        if (d) d.classList.add('destino');
        if (zona) zona.classList.toggle('encima', sobreZona(x, y));
      },
      async soltar(x, y) {
        $$('#ls .lf.destino').forEach(f => f.classList.remove('destino'));
        const sep = x !== null && sobreZona(x, y);
        if (zona) zona.remove();
        if (x === null) return;
        const d = destinoEn(x, y);
        let j = null;
        if (d) {
          j = await api('serie_unir', { id, destino: +d.dataset.ids.split(',')[0] });
          abiertas.add(d.dataset.k);
        } else if (sep) {
          j = await api('serie_separar', { id });
        }
        if (!j) return;
        D.listaCambios = true;
        D.proyectos = j.proyectos;
        P = new Map(D.proyectos.map(p => [p.id, p]));
        // Las claves de fila cambian con la serie: se abren las filas que contienen al proyecto movido
        const fs = filasLista();
        fs.forEach(f => { if (f.eds.some(p => p.id === id) && f.eds.length > 1) abiertas.add(f.k); });
        renderLista();
        guardarOrdenLista();
      },
    });
  }

  $('#v-lista').addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.target.closest('.asa')) return;
    const ed = e.target.closest('.ed');
    if (ed) return arrastrarEdicion(e, ed);
    const fila = e.target.closest('.lf');
    if (fila) ordenar(e, fila, $('#ls'), '.lf', guardarOrdenLista);
  });
  $('#v-lista').addEventListener('click', e => {
    const pl = e.target.closest('[data-plegar]');
    if (pl) {
      const fila = pl.closest('.lf');
      const abrir = pl.getAttribute('aria-expanded') !== 'true';
      pl.setAttribute('aria-expanded', String(abrir));
      pl.textContent = abrir ? '−' : '+';
      $('.eds', fila).hidden = !abrir;
      if (abrir) abiertas.add(fila.dataset.k); else abiertas.delete(fila.dataset.k);
      return;
    }
    const a = e.target.closest('[data-abrir]');
    if (a) abrirFicha(+a.dataset.abrir);
  });
  /* =================================================================================================
     LISTAS: tipos de proyecto, rubros y clientes
     Se editan en una copia local y se aplican todas juntas con «Guardar y publicar» (sin guardado automático).
     Arrastrar por el asa ordena (tipos y rubros: es el orden de la frase de filtros); soltar un elemento sobre
     otro de la misma lista los fusiona (los proyectos pasan al de destino).
     ================================================================================================= */
  let LS = null;           // {tipos, rubros, clientes}: [{id, nombre, n, rubro?, fijo?}]
  let FUS = null;          // fusiones pendientes: {tipos: {de: a}, …}
  let lsSucio = false;
  const LISTAS = {
    tipos: ['Tipos de proyecto', 'El orden es el de la frase de filtros del sitio.'],
    rubros: ['Rubros', 'El orden es el de la frase de filtros del sitio.'],
    clientes: ['Clientes', 'Orden alfabético. El rubro del cliente lo heredan sus proyectos.'],
  };

  async function cargarListas() {
    const j = await api('listas');
    LS = { tipos: j.tipos, rubros: j.rubros, clientes: j.clientes };
    FUS = { tipos: {}, rubros: {}, clientes: {} };
    lsSucio = false;
  }
  async function renderListas() {
    if (!LS) await cargarListas();
    const sec = $('#v-listas');
    sec.innerHTML = `
      <div class="pt-cab"><span class="estado" id="li-estado"></span>
        <div class="acc"><button type="button" class="sb" id="li-descartar">Descartar cambios</button>
        <button type="button" class="sb prim" id="li-guardar" data-solo-socios>Guardar y publicar</button></div></div>
      <p class="nota li-ayuda">Escribe sobre un nombre para cambiarlo. Arrastra por el asa para ordenar; suelta un elemento sobre otro para fusionarlos. Solo se puede eliminar lo que ningún proyecto usa.</p>
      <div class="li-cols">${Object.keys(LISTAS).map(k => `<section class="li-col" data-k="${k}">
          <h2>${LISTAS[k][0]}</h2><p class="nota">${LISTAS[k][1]}</p>
          <div class="li-lista" id="li-${k}">${LS[k].map((it, i) => itemHtml(k, it, i)).join('')}</div>
          <button type="button" class="sb chico" data-agregar="${k}">+ Agregar</button></section>`).join('')}</div>`;
    estadoListas();
  }
  function itemHtml(k, it, i) {
    const rubros = k === 'clientes' ? `<select data-li-rubro aria-label="Rubro del cliente"><option value="">Sin rubro</option>${LS.rubros.filter(r => r.id).map(r => `<option value="${r.id}"${it.rubro === r.id ? ' selected' : ''}>${esc(r.nombre)}</option>`).join('')}</select>` : '';
    return `<div class="obj li-it" data-k="${k}" data-i="${i}">
      <div class="obj-cab">${it.fijo ? '<span class="asa" style="visibility:hidden"></span>' : ASA}
        <input class="li-nom" data-li-nom value="${esc(it.nombre)}" placeholder="Nombre"${it.fijo ? ' readonly title="Cliente provisorio de los proyectos nuevos"' : ''}>
        <span class="li-n" title="Proyectos que lo usan">${it.n ? it.n + ' proy.' : (it.id ? 'sin uso' : 'nuevo')}</span>
        ${it.fijo ? '' : `<button type="button" class="x" data-li-borrar${it.n ? ' disabled title="En uso: para quitarlo, fusiónalo con otro arrastrándolo encima"' : ' title="Eliminar"'}>×</button>`}</div>
      ${rubros ? `<div class="li-rubro">${rubros}</div>` : ''}</div>`;
  }
  function estadoListas() {
    const e = $('#li-estado');
    if (!e) return;
    e.textContent = lsSucio ? 'Hay cambios sin guardar en los filtros' : 'Filtros al día con el sitio';
    e.classList.toggle('cambios', lsSucio);
    $('#li-guardar').disabled = !lsSucio;
    $('#li-descartar').hidden = !lsSucio;
  }
  function tocar() { lsSucio = true; estadoListas(); }
  addEventListener('beforeunload', e => { if (lsSucio) { e.preventDefault(); e.returnValue = ''; } });

  $('#v-listas').addEventListener('input', e => {
    const n = e.target.closest('[data-li-nom]');
    if (!n) return;
    const it = n.closest('.li-it');
    LS[it.dataset.k][+it.dataset.i].nombre = n.value;
    tocar();
  });
  $('#v-listas').addEventListener('change', e => {
    const s = e.target.closest('[data-li-rubro]');
    if (!s) return;
    const it = s.closest('.li-it');
    LS.clientes[+it.dataset.i].rubro = s.value ? +s.value : null;
    tocar();
  });
  $('#v-listas').addEventListener('click', async e => {
    const ag = e.target.closest('[data-agregar]');
    if (ag) {
      const k = ag.dataset.agregar;
      LS[k].push({ id: 0, nombre: '', n: 0, rubro: null });
      tocar(); await renderListas();
      const ult = $$(`#li-${k} .li-nom`).pop(); if (ult) ult.focus();
      return;
    }
    const b = e.target.closest('[data-li-borrar]');
    if (b && !b.disabled) {
      const it = b.closest('.li-it');
      LS[it.dataset.k].splice(+it.dataset.i, 1);
      tocar(); renderListas();
      return;
    }
    if (e.target.closest('#li-descartar')) {
      if (!confirm('¿Descartar los cambios de las listas?')) return;
      await cargarListas(); renderListas();
      return;
    }
    if (e.target.closest('#li-guardar')) {
      const datos = {
        tipos: LS.tipos.map(x => ({ id: x.id, nombre: x.nombre })),
        rubros: LS.rubros.map(x => ({ id: x.id, nombre: x.nombre })),
        clientes: LS.clientes.map(x => ({ id: x.id, nombre: x.nombre, rubro: x.rubro || 0 })),
        fusiones: FUS,
      };
      const j = await api('listas_guardar', datos);
      LS = { tipos: j.tipos, rubros: j.rubros, clientes: j.clientes };
      FUS = { tipos: {}, rubros: {}, clientes: {} };
      lsSucio = false;
      await cargar();
      renderListas();
      $$('.sed-guardado').forEach(el => { el.textContent = 'Listas publicadas'; });
    }
  });
  $('#v-listas').addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.target.closest('.asa')) return;
    const el = e.target.closest('.li-it');
    if (!el) return;
    const k = el.dataset.k;
    const cont = $('#li-' + k);
    let destino = null;
    const bajo = (x, y) => {
      const n = document.elementFromPoint(x, y);
      const d = n && n.closest('.li-it');
      if (!d || d === el || d.dataset.k !== k) return null;
      const r = d.getBoundingClientRect();
      // Fusión: el puntero en la franja central del otro elemento (en clientes, en cualquier parte)
      return (k === 'clientes' || (y > r.top + r.height * .25 && y < r.bottom - r.height * .25)) ? d : null;
    };
    ordenar(e, el, cont, '.li-it', () => {
      const orden = $$('.li-it', cont).map(x => LS[k][+x.dataset.i]);
      LS[k] = orden;
      tocar(); renderListas();
    }, {
      mover(x, y) {
        const d = bajo(x, y);
        if (destino && destino !== d) destino.classList.remove('fusion');
        destino = d;
        if (d) d.classList.add('fusion');
        return !!d || k === 'clientes';
      },
      soltar(x, y) {
        const d = bajo(x, y);
        if (destino) destino.classList.remove('fusion');
        if (!d) return k === 'clientes';
        const de = LS[k][+el.dataset.i], a = LS[k][+d.dataset.i];
        if (de.fijo || a.fijo) { alert('El cliente provisorio no se fusiona.'); return true; }
        const msg = de.n
          ? `¿Fusionar «${de.nombre}» en «${a.nombre}»? Sus ${de.n} proyectos pasan a «${a.nombre}» y «${de.nombre}» se elimina.`
          : `¿Fusionar «${de.nombre}» en «${a.nombre}»? «${de.nombre}» se elimina.`;
        setTimeout(() => {
          if (!confirm(msg)) return;
          if (de.id && a.id) FUS[k][de.id] = a.id;
          a.n += de.n;
          LS[k].splice(LS[k].indexOf(de), 1);
          tocar(); renderListas();
        }, 0);
        return true;
      },
    });
  });

  /* ---------- Inicio ---------- */
  (async function () {
    try { await cargar(); } catch (e) { $('#v-portada').innerHTML = '<p class="aviso aviso-error">' + esc(e.message) + '</p>'; return; }
    let v = 'portada';
    try { v = localStorage.getItem('sitio-vista'); } catch (e) { /* */ }
    if (!['portada', 'lista', 'listas'].includes(v)) v = 'portada';
    cambiarVista(v);
    const mm = location.hash.match(/^#proyecto-(\d+)$/), mg = location.hash.match(/^#pagina-(\d+)$/);
    if (mm) abrirFicha(+mm[1]); else if (mg) abrirPagina(+mg[1]);
  })();
})();
