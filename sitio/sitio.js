/* Sitio público de Negro: filtros, grilla modular, lista y ficha como capa. Datos en window.NEGRO (index.php). */
(function () {
  'use strict';
  const D = window.NEGRO;
  const B = D.base;
  const $ = (s, r) => (r || document).querySelector(s);
  const res = $('#resultado');
  const selTipo = $('#f-tipo'), selRubro = $('#f-rubro');
  const capa = $('#capa'), capaCont = $('#capa-contenido');
  const tituloBase = 'Negro — Estudio de diseño y comunicaciones';

  const porId = new Map(D.proyectos.map(p => [p.id, p]));
  const nombreTipo = Object.fromEntries(D.tipos.map(t => [t.slug, t.nombre]));
  const nombreRubro = Object.fromEntries(D.rubros.map(r => [r.slug, r.nombre]));
  // Orden de la portada: posición de la primera ventana de cada proyecto
  const ordenPortada = new Map();
  D.ventanas.forEach((v, i) => { if (!ordenPortada.has(v.p)) ordenPortada.set(v.p, i); });

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const urlFicha = slug => B + 'proyectos/' + slug;

  /* ---------- Estado (en la URL: ?tipo=&rubro=&vista=lista) ---------- */
  const q = new URLSearchParams(location.search);
  const estado = {
    tipo: D.tipos.some(t => t.slug === q.get('tipo')) ? q.get('tipo') : '',
    rubro: D.rubros.some(r => r.slug === q.get('rubro')) ? q.get('rubro') : '',
    vista: q.get('vista') === 'lista' ? 'lista' : 'grilla',
  };
  selTipo.value = estado.tipo;
  selRubro.value = estado.rubro;

  function consulta() {
    const p = new URLSearchParams();
    if (estado.tipo) p.set('tipo', estado.tipo);
    if (estado.rubro) p.set('rubro', estado.rubro);
    if (estado.vista === 'lista') p.set('vista', 'lista');
    const s = p.toString();
    return s ? '?' + s : '';
  }

  const filtrando = () => !!(estado.tipo || estado.rubro);
  const calza = p => (!estado.tipo || p.tipo === estado.tipo) && (!estado.rubro || p.rubro === estado.rubro);

  /* ---------- Imágenes ---------- */
  function imgHtml(img, foco, sizes, lazy) {
    if (!img) return '';
    const pos = foco ? ' style="object-position:' + foco[0] + '% ' + foco[1] + '%"' : '';
    const srcset = img.srcset ? ' srcset="' + esc(img.srcset.split(', ').map(s => B + s).join(', ')) + '" sizes="' + sizes + '"' : '';
    return '<img src="' + esc(B + img.src) + '"' + srcset + ' alt="' + esc(img.alt) + '"' + pos + (lazy ? ' loading="lazy"' : '') + ' decoding="async">';
  }
  const sizesDe = w => w >= 2 ? '(min-width: 760px) 50vw, 100vw' : '(min-width: 760px) 25vw, 50vw';

  function rotulo(p) {
    return esc(p.titulo) + ' / ' + esc(p.cliente) + (p.anio ? ' <span class="anio">' + p.anio + '</span>' : '');
  }

  function ventanaHtml(p, v, n, conRotulo) {
    const w = v.w, h = v.h;
    const vars = '--w:' + w + ';--h:' + h + (v.c ? ';--c:' + v.c + ';--r:' + v.r : '');
    return '<a class="v" href="' + esc(urlFicha(p.slug)) + '" data-ficha="' + esc(p.slug) + '" data-p="' + p.id + '" style="' + vars + '"' +
      ' aria-label="' + esc(p.titulo + ' / ' + p.cliente + (p.anio ? ' ' + p.anio : '')) + '">' +
      imgHtml(v.img || p.img, v.foco || p.foco, sizesDe(w), n > 3) +
      (conRotulo ? '<span class="rotulo">' + rotulo(p) + '</span>' : '') + '</a>';
  }

  /* Una sola edición por serie: la más reciente entre las que calzan (los proyectos vienen por año descendente) */
  function unaPorSerie(lista) {
    const vistas = new Set();
    return lista.filter(p => {
      if (!p.serie) return true;
      if (vistas.has(p.serie)) return false;
      vistas.add(p.serie);
      return true;
    });
  }

  /* ---------- Grilla ---------- */
  function grilla() {
    if (!filtrando()) {
      // Portada compuesta: ventanas en su celda (4 × 6); el rótulo va en la primera ventana de cada proyecto
      const con = new Set();
      const html = D.ventanas.map((v, i) => {
        const p = porId.get(v.p);
        if (!p) return '';
        const primera = !con.has(p.id);
        con.add(p.id);
        return ventanaHtml(p, v, i, primera);
      }).join('');
      return html ? '<div class="grilla compuesta">' + html + '</div>' : '';
    }
    // Con filtros: ventanas de la portada que calzan (en su orden y tamaño, juntas por proyecto)
    // y después los demás proyectos que calzan, con su ventana automática
    const candidatos = unaPorSerie(D.proyectos.filter(calza));
    const ids = new Set(candidatos.map(p => p.id));
    const enPortada = candidatos.filter(p => ordenPortada.has(p.id)).sort((a, b) => ordenPortada.get(a.id) - ordenPortada.get(b.id));
    const resto = candidatos.filter(p => !ordenPortada.has(p.id));
    let n = 0;
    let html = '';
    enPortada.forEach(p => {
      D.ventanas.filter(v => v.p === p.id).forEach((v, i) => { html += ventanaHtml(p, { w: v.w, h: v.h, img: v.img, foco: v.foco }, n++, i === 0); });
    });
    resto.forEach(p => {
      const [w, h] = (p.modulo || '1x1').split('x').map(Number);
      html += ventanaHtml(p, { w: w || 1, h: h || 1 }, n++, true);
    });
    return ids.size ? '<div class="grilla">' + html + '</div>' : '';
  }

  /* ---------- Lista ---------- */
  function lista() {
    const candidatos = D.proyectos.filter(calza);
    // Agrupa por serie: una fila con todos sus años
    const grupos = new Map();
    candidatos.forEach(p => {
      const k = p.serie ? 's' + p.serie : 'p' + p.id;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(p);
    });
    const filas = [...grupos.values()].map(eds => {
      const ultimo = eds[0];
      const orden = Math.min(...eds.map(p => ordenPortada.has(p.id) ? ordenPortada.get(p.id) : Infinity));
      return { ultimo, eds: eds.slice().sort((a, b) => (a.anio || 0) - (b.anio || 0)), orden };
    });
    filas.sort((a, b) => (a.orden - b.orden) || ((b.ultimo.anio || 0) - (a.ultimo.anio || 0)));
    if (!filas.length) return '';
    return '<ul class="lista">' + filas.map((f, i) => {
      const p = f.ultimo;
      const anios = f.eds.filter(e => e.anio).map(e => e.anio);
      const etq = [nombreTipo[p.tipo], nombreRubro[p.rubro]].filter(Boolean).join(' · ');
      const eds = f.eds.length > 1 ? '<nav class="ediciones" aria-label="Ediciones">' + f.eds.map(e =>
        '<a href="' + esc(urlFicha(e.slug)) + '" data-ficha="' + esc(e.slug) + '">' + (e.anio || e.titulo) + '</a>').join('') + '</nav>' : '';
      return '<li><button type="button" class="lista-fila" aria-expanded="false" aria-controls="ld' + i + '">' +
        '<span class="nombre">' + esc(p.titulo) + ' / ' + esc(p.cliente) + '</span>' +
        '<span class="anios">' + anios.map(a => '<span>' + a + '</span>').join('') + '</span><span class="mas" aria-hidden="true">+</span></button>' +
        '<div class="lista-det" id="ld' + i + '" hidden>' +
          '<a class="img" href="' + esc(urlFicha(p.slug)) + '" data-ficha="' + esc(p.slug) + '" tabindex="-1">' + imgHtml(p.img, p.foco, '(min-width: 760px) 50vw, 100vw', true) + '</a>' +
          '<div class="meta">' + (etq ? '<p class="etq">' + esc(etq) + '</p>' : '') + eds +
            (p.resumen ? '<p>' + esc(p.resumen) + '</p>' : '') +
            '<a class="ver" href="' + esc(urlFicha(p.slug)) + '" data-ficha="' + esc(p.slug) + '">Ver proyecto →</a></div>' +
        '</div></li>';
    }).join('') + '</ul>';
  }

  function mensajeVacio() {
    const t = estado.tipo ? nombreTipo[estado.tipo] : 'proyectos';
    const r = estado.rubro ? ' en ' + nombreRubro[estado.rubro] : '';
    return '<p class="vacio">No hay ' + esc(t) + esc(r) + ' publicados por ahora.</p>';
  }

  function render() {
    document.querySelectorAll('.vistas button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === estado.vista)));
    const html = estado.vista === 'lista' ? lista() : grilla();
    res.innerHTML = html || (D.proyectos.length ? mensajeVacio() : '');
  }

  function cambiar() {
    estado.tipo = selTipo.value;
    estado.rubro = selRubro.value;
    history.replaceState(history.state, '', (capa.hidden ? B : location.pathname) + consulta());
    render();
  }
  selTipo.addEventListener('change', cambiar);
  selRubro.addEventListener('change', cambiar);
  document.querySelectorAll('.vistas button').forEach(b => b.addEventListener('click', () => { estado.vista = b.dataset.vista; cambiar(); }));

  /* Acordeón de la lista */
  res.addEventListener('click', e => {
    const fila = e.target.closest('.lista-fila');
    if (!fila) return;
    const abierta = fila.getAttribute('aria-expanded') === 'true';
    fila.setAttribute('aria-expanded', String(!abierta));
    fila.querySelector('.mas').textContent = abierta ? '+' : '−';
    $('#' + fila.getAttribute('aria-controls')).hidden = abierta;
  });

  /* Al pasar sobre una ventana se destacan todas las del mismo proyecto */
  res.addEventListener('mouseover', e => {
    const v = e.target.closest('.v');
    const g = e.target.closest('.grilla');
    if (!g) return;
    g.classList.toggle('foco', !!v);
    g.querySelectorAll('.v.activa').forEach(x => { if (!v || x.dataset.p !== v.dataset.p) x.classList.remove('activa'); });
    if (v) g.querySelectorAll('.v[data-p="' + v.dataset.p + '"]').forEach(x => x.classList.add('activa'));
  });
  res.addEventListener('mouseleave', () => {
    res.querySelectorAll('.grilla').forEach(g => { g.classList.remove('foco'); g.querySelectorAll('.activa').forEach(x => x.classList.remove('activa')); });
  });

  /* ---------- Ficha como capa ---------- */
  let abiertaDesdeHome = false; // si la abrió el home (pushState), cerrar vuelve atrás en el historial
  let pedido = 0;

  async function abrirFicha(slug, empujar) {
    const n = ++pedido;
    let html;
    try {
      const r = await fetch(B + '?p=' + encodeURIComponent(slug) + '&parcial=1');
      if (!r.ok) throw new Error(r.status);
      html = await r.text();
    } catch (e) {
      location.href = urlFicha(slug); // sin conexión con el servidor: carga normal
      return;
    }
    if (n !== pedido) return;
    capaCont.innerHTML = html;
    mostrarCapa();
    capa.scrollTop = 0;
    const h = $('#ficha-tit', capaCont);
    document.title = (h ? h.textContent.replace(/\s+/g, ' ').trim() : 'Proyecto') + ' — Negro';
    if (empujar) {
      history.pushState({ ficha: slug }, '', urlFicha(slug) + consulta());
      abiertaDesdeHome = true;
    }
  }

  function mostrarCapa() {
    capa.hidden = false;
    document.body.classList.add('capa-abierta');
    const v = $('.ficha-volver', capa); if (v) v.focus({ preventScroll: true });
  }

  function ocultarCapa() {
    capa.hidden = true;
    capaCont.innerHTML = '';
    document.body.classList.remove('capa-abierta', 'con-ficha');
    document.title = tituloBase;
  }

  function cerrarFicha() {
    if (abiertaDesdeHome && history.state && history.state.ficha) {
      history.back();
    } else {
      history.replaceState(null, '', B + consulta());
      ocultarCapa();
    }
    abiertaDesdeHome = false;
  }

  window.addEventListener('popstate', e => {
    const m = location.pathname.match(/\/proyectos\/([a-z0-9-]+)\/?$/);
    if (m) abrirFicha(m[1], false);
    else { ocultarCapa(); abiertaDesdeHome = false; }
  });

  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('[data-ficha], [data-cerrar], [data-inicio], [data-contacto]');
    if (!a) return;
    if (a.hasAttribute('data-ficha')) {
      e.preventDefault();
      const slug = a.dataset.ficha;
      if (!capa.hidden) {
        // Cambio de edición dentro de la ficha: reemplaza sin acumular historial
        abrirFicha(slug, false).then(() => history.replaceState({ ficha: slug }, '', urlFicha(slug) + consulta()));
      } else {
        abrirFicha(slug, true);
      }
    } else if (a.hasAttribute('data-cerrar')) {
      e.preventDefault();
      cerrarFicha();
    } else if (a.hasAttribute('data-contacto')) {
      if (!capa.hidden) { e.preventDefault(); cerrarFicha(); setTimeout(() => $('#contacto').scrollIntoView(), 50); }
    } else if (a.hasAttribute('data-inicio')) {
      e.preventDefault();
      if (!capa.hidden) cerrarFicha();
      selTipo.value = ''; selRubro.value = '';
      cambiar();
      window.scrollTo({ top: 0 });
    }
  });

  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !capa.hidden) cerrarFicha(); });

  // Carga directa de /proyectos/<slug>: la ficha ya viene abierta desde el servidor
  if (!capa.hidden) {
    document.body.classList.add('capa-abierta');
    const f = capaCont.querySelector('.ficha');
    history.replaceState({ ficha: f ? f.dataset.slug : null }, '', location.href);
  }

  render();
})();
