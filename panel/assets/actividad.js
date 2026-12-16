/* Pulso de actividad del panel (ver inc/actividad.php).
   Cada pestaña envía cada 60 s: sección, y en el editor de gráficos el proyecto y el gráfico abiertos.
   Es independiente del guardado y del bloqueo de gráficos; si falla, no muestra nada.
   Para administrador y socios, la respuesta trae la actividad de todos: actualiza el indicador de la
   barra superior y la columna Actividad de Usuarios. */
(function () {
  const s = document.currentScript;
  if (!s || !window.fetch) return;
  const SECCION = s.dataset.seccion, VER = s.dataset.ver === '1', YO = +s.dataset.yo;
  const meta = document.querySelector('meta[name=csrf]');
  const CSRF = meta ? meta.content : '';
  const PULSO = 60000;
  const nuevaId = () => Math.random().toString(36).slice(2, 12);
  const TAB = (() => { try { let t = sessionStorage.getItem('act-tab'); if (!t) { t = nuevaId(); sessionStorage.setItem('act-tab', t); } return t; } catch (e) { return nuevaId(); } })();
  const esc = t => String(t).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  let ultimo = 0, temporizador = null, enCurso = false, enviado = '', repetir = false;

  // El editor de gráficos publica window.actividadDetalle() → {proyecto, grafico}
  function detalle() {
    try { return typeof window.actividadDetalle === 'function' ? (window.actividadDetalle() || {}) : {}; } catch (e) { return {}; }
  }

  async function pulso() {
    clearTimeout(temporizador);
    temporizador = setTimeout(pulso, PULSO);
    if (enCurso) { repetir = true; return; }
    enCurso = true; ultimo = Date.now();
    const d = detalle();
    enviado = (d.proyecto || '') + ':' + (d.grafico || '');
    const ctrl = window.AbortController ? new AbortController() : null;
    const corte = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
    try {
      const r = await fetch('actividad.php', {
        method: 'POST', credentials: 'same-origin', signal: ctrl ? ctrl.signal : undefined,
        headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF },
        body: JSON.stringify({ tab: TAB, seccion: SECCION, proyecto: d.proyecto || null, grafico: d.grafico || null, visible: !document.hidden })
      });
      if (r.ok && VER) {
        const j = await r.json();
        if (j && Array.isArray(j.usuarios)) mostrar(j.usuarios);
      }
    } catch (e) { /* en silencio */ }
    if (corte) clearTimeout(corte);
    enCurso = false;
    if (repetir) { repetir = false; pulso(); }
  }

  // Al cambiar de gráfico se avisa de inmediato; al volver a la pestaña, máx. un pulso extra cada 15 s
  window.actividadPulso = () => {
    const d = detalle();
    if ((d.proyecto || '') + ':' + (d.grafico || '') !== enviado || Date.now() - ultimo > 15000) pulso();
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) window.actividadPulso(); });

  /* ---------- vista (solo administrador y socios) ---------- */
  function hace(seg) {
    if (seg < 60) return 'hace menos de un minuto';
    const m = Math.floor(seg / 60); if (m < 60) return 'hace ' + m + (m === 1 ? ' minuto' : ' minutos');
    const h = Math.floor(m / 60); if (h < 24) return 'hace ' + h + (h === 1 ? ' hora' : ' horas');
    const d = Math.floor(h / 24); return 'hace ' + d + (d === 1 ? ' día' : ' días');
  }

  function mostrar(lista) {
    const con = lista.filter(f => f.conectado);
    const box = document.getElementById('activos');
    if (box) {
      const otros = con.filter(f => f.id !== YO).length;
      box.querySelector('.activos-btn').classList.toggle('hay-otros', otros > 0);
      box.querySelector('.activos-n').textContent = 'En línea: ' + Math.max(1, con.length);
      box.querySelector('ul').innerHTML = con.map(f =>
        `<li><strong>${esc(f.nombre)}</strong>${f.id === YO ? ' <span class="activos-tu">(tú)</span>' : ''}
        <span>${esc(f.lugar)}${f.visible ? '' : ' · en segundo plano'}</span></li>`).join('');
    }
    // Columna Actividad en Usuarios
    lista.forEach(f => {
      const td = document.querySelector(`td[data-act="${f.id}"]`);
      if (td) td.innerHTML = celda(f);
    });
  }

  function celda(f) {
    if (f.seg === null) return '<span class="act-nada">Sin actividad registrada</span>';
    const estado = f.conectado
      ? '<span class="act-estado act-on"><span class="activos-punto"></span>Conectado ahora</span>'
      : `<span class="act-estado">Última actividad: ${hace(f.seg)}</span>`;
    return estado + `<span class="act-lugar">${esc(f.lugar)}${f.conectado && !f.visible ? ' · en segundo plano' : ''}</span>`;
  }

  // Menú del indicador: se ve al pasar el cursor; un clic lo deja abierto hasta clic afuera o Escape
  const box = document.getElementById('activos');
  if (box) {
    const btn = box.querySelector('.activos-btn');
    const fijar = v => { box.classList.toggle('abierto', v); btn.setAttribute('aria-expanded', v ? 'true' : 'false'); };
    btn.addEventListener('click', e => { e.stopPropagation(); fijar(!box.classList.contains('abierto')); });
    document.addEventListener('click', e => { if (!box.contains(e.target)) fijar(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') fijar(false); });
  }

  pulso();
})();
