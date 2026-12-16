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

  /* ---------- Imágenes: carga progresiva ----------
     Cada imagen se muestra primero como su miniatura difusa (lqip, ~20 px) sobre su color promedio; la imagen
     real aparece encima con un fundido desde el desenfoque. Los GIF y videos se cargan solo cuando están a la
     vista y después de que la página terminó de cargar sus imágenes fijas. */
  const conB = set => set.split(', ').map(s => B + s).join(', ');
  function estiloCarga(img, foco) {
    let s = '';
    if (img && img.color) s += '--color:' + img.color + ';';
    if (img && img.lqip) s += "--lqip:url('" + img.lqip + "');";
    if (foco) s += '--pos:' + foco[0] + '% ' + foco[1] + '%;';
    return s;
  }
  function imgHtml(img, foco, sizes, n) {
    if (!img) return '';
    let h = '';
    if (img.src) {
      const pos = foco ? ' style="object-position:' + foco[0] + '% ' + foco[1] + '%"' : '';
      const prio = n < 2 ? ' fetchpriority="high"' : (n > 5 ? ' loading="lazy"' : '');
      h += '<picture>' + (img.webp ? '<source type="image/webp" srcset="' + esc(conB(img.webp)) + '" sizes="' + sizes + '">' : '') +
        '<img src="' + esc(B + img.src) + '"' + (img.srcset ? ' srcset="' + esc(conB(img.srcset)) + '" sizes="' + sizes + '"' : '') +
        ' alt="' + esc(img.alt) + '"' + pos + prio + ' decoding="async"></picture>';
    }
    if (img.anim) h += '<span hidden data-anim="' + esc(B + img.anim) + '" data-anim-tipo="' + img.animTipo + '"></span>';
    return h;
  }
  const sizesDe = w => w >= 2 ? '(min-width: 760px) 50vw, 100vw' : '(min-width: 760px) 25vw, 50vw';

  function rotulo(p) {
    return esc(p.titulo) + ' / ' + esc(p.cliente) + (p.anio ? ' <span class="anio">' + p.anio + '</span>' : '');
  }

  function ventanaHtml(p, v, n, conRotulo) {
    const w = v.w, h = v.h;
    const vars = '--w:' + w + ';--h:' + h + (v.c ? ';--c:' + v.c + ';--r:' + v.r : '');
    const img = v.img || p.img, foco = v.foco || p.foco;
    return '<a class="v carga' + (img && img.lqip ? ' con-lqip' : '') + '" href="' + esc(urlFicha(p.slug)) + '" data-ficha="' + esc(p.slug) + '" data-p="' + p.id + '" style="' + vars + ';' + estiloCarga(img, foco) + '"' +
      ' aria-label="' + esc(p.titulo + ' / ' + p.cliente + (p.anio ? ' ' + p.anio : '')) + '">' +
      imgHtml(img, foco, sizesDe(w), n) +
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


  const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paginaCargada = document.readyState === 'complete';
  const animPendientes = new Set();
  window.addEventListener('load', () => { paginaCargada = true; animPendientes.forEach(el => observador.observe(el)); animPendientes.clear(); });

  // Muestra cada imagen al terminar de cargar: de inmediato si fue rápido; con fundido corto si demoró
  function activarCarga(raiz) {
    const t0 = performance.now();
    raiz.querySelectorAll('.carga').forEach(c => {
      const img = c.querySelector('img');
      const mostrar = () => {
        if (performance.now() - t0 > 250) { c.classList.add('fundido'); void c.offsetWidth; }
        c.classList.add('lista');
      };
      if (!img || (img.complete && img.naturalWidth)) c.classList.add('lista');
      else {
        img.addEventListener('load', mostrar, { once: true });
        img.addEventListener('error', mostrar, { once: true });
      }
      if (c.querySelector('[data-anim]')) {
        if (paginaCargada) observador.observe(c); else animPendientes.add(c);
      }
    });
  }

  // GIF y videos: se cargan al entrar en pantalla; los videos se pausan al salir
  const observador = new IntersectionObserver(entradas => {
    entradas.forEach(en => {
      const c = en.target;
      const vid = c.querySelector('video');
      if (vid) {
        if (en.isIntersecting) { const r = vid.play(); if (r && r.catch) r.catch(() => {}); } else vid.pause();
        return;
      }
      if (!en.isIntersecting) return;
      const s = c.querySelector('[data-anim]');
      if (!s || s.dataset.cargando) return;
      s.dataset.cargando = '1';
      const url = s.dataset.anim;
      const enFicha = !!c.closest('.ficha');
      if (s.dataset.animTipo === 'mp4') {
        if (sinMovimiento && !enFicha) return;
        const v = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', '');
        v.preload = 'auto';
        if (sinMovimiento) v.controls = true; else v.autoplay = true;
        v.className = 'anim';
        v.addEventListener('loadeddata', () => { v.classList.add('on'); c.classList.add('lista'); }, { once: true });
        v.src = url;
        c.appendChild(v);
      } else {
        if (sinMovimiento) return;
        const pre = new Image();
        pre.onload = () => {
          const img = c.querySelector('img');
          if (!img) return;
          const pic = img.closest('picture');
          if (pic) pic.querySelectorAll('source').forEach(x => x.remove());
          img.removeAttribute('srcset');
          img.src = url;
        };
        pre.src = url;
      }
    });
  }, { rootMargin: '150px 0px' });

  /* ---------- Grilla (vista Imágenes) ---------- */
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
      const ol = Math.max(...eds.map(p => p.ol || 0));
      return { ultimo, eds: eds.slice().sort((a, b) => (a.anio || 0) - (b.anio || 0)), orden, ol };
    });
    // Orden manual del panel (ol); las filas sin orden manual (proyectos nuevos) van primero, por portada y año
    filas.sort((a, b) => ((a.ol > 0) - (b.ol > 0)) || (a.ol - b.ol) || (a.orden - b.orden) || ((b.ultimo.anio || 0) - (a.ultimo.anio || 0)));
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
          '<a class="img carga' + (p.img && p.img.lqip ? ' con-lqip' : '') + '" href="' + esc(urlFicha(p.slug)) + '" data-ficha="' + esc(p.slug) + '" tabindex="-1" style="' + estiloCarga(p.img, p.foco) + '">' + imgHtml(p.img, p.foco, '(min-width: 760px) 50vw, 100vw', 9) + '</a>' +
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

  /* Opciones sin proyectos según el otro filtro: apagadas (como el prototipo) */
  function disponibles() {
    const pub = D.proyectos;
    [...selRubro.options].forEach(o => { if (o.value) o.disabled = !pub.some(p => p.rubro === o.value && (!estado.tipo || p.tipo === estado.tipo)); });
    [...selTipo.options].forEach(o => { if (o.value) o.disabled = !pub.some(p => p.tipo === o.value && (!estado.rubro || p.rubro === estado.rubro)); });
    $('#limpiar').hidden = !filtrando();
  }

  /* Cada combo toma el ancho de la opción elegida */
  const medidor = document.createElement('span');
  medidor.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-9999px';
  document.body.appendChild(medidor);
  function ajustarCombo(sel) {
    const cs = getComputedStyle(sel);
    medidor.style.font = cs.font;
    medidor.style.letterSpacing = cs.letterSpacing;
    medidor.textContent = sel.options[sel.selectedIndex].text;
    sel.style.width = Math.ceil(medidor.getBoundingClientRect().width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 2) + 'px';
  }
  const ajustarCombos = () => { ajustarCombo(selTipo); ajustarCombo(selRubro); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajustarCombos);

  /* Transición al cambiar de vista o de filtro: el resultado se desvanece y el nuevo entra
     pieza por pieza (ventanas o filas), subiendo levemente. */
  let transicion = 0;
  function poner(html) {
    res.innerHTML = html || (D.proyectos.length ? mensajeVacio() : '');
    activarCarga(res);
  }
  function render(animado) {
    disponibles();
    ajustarCombos();
    document.querySelectorAll('.vistas button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === estado.vista)));
    const html = estado.vista === 'lista' ? lista() : grilla();
    if (!animado || sinMovimiento || !res.firstElementChild) { poner(html); return; }
    const n = ++transicion;
    res.style.minHeight = res.offsetHeight + 'px';   // evita que la página salte durante el cambio
    res.classList.remove('entra');
    res.classList.add('sale');
    setTimeout(() => {
      if (n !== transicion) return;
      poner(html);
      res.querySelectorAll('.v, .lista > li, .vacio').forEach((el, i) => el.style.setProperty('--i', Math.min(i, 14)));
      res.classList.remove('sale');
      res.classList.add('entra');
      setTimeout(() => {
        if (n !== transicion) return;
        res.classList.remove('entra');
        res.style.minHeight = '';
      }, 1100);
    }, 220);
  }

  function cambiar() {
    estado.tipo = selTipo.value;
    estado.rubro = selRubro.value;
    history.replaceState(history.state, '', (capa.hidden ? B : location.pathname) + consulta());
    render(true);
  }
  $('#limpiar').addEventListener('click', () => { selTipo.value = ''; selRubro.value = ''; cambiar(); });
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
    activarCarga(capaCont);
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
    capaCont.querySelectorAll('video').forEach(v => v.pause());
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
    activarCarga(capaCont);
    const f = capaCont.querySelector('.ficha');
    history.replaceState({ ficha: f ? f.dataset.slug : null }, '', location.href);
  }

  // Alto de la cabecera fija, para fijar debajo la línea de filtros
  const cab = $('.cab');
  const medirCab = () => document.documentElement.style.setProperty('--alto-cab', cab.offsetHeight + 'px');
  medirCab();
  window.addEventListener('resize', medirCab);

  render();
})();
