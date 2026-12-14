/* Exportación avanzada del generador: textos a contornos (SVG y PDF) y PDF con tintas planas.
   Los degradados quedan en RGB dentro del PDF (jsPDF los guarda como muestreo RGB).
   Usa opentype.js (lee la fuente y dibuja cada letra), jsPDF + svg2pdf.js (SVG → PDF) y, al final,
   reescribe los colores del PDF: las muestras marcadas como tinta plana salen como /Separation con
   su nombre (InDesign las asocia por nombre a su propia muestra) y el resto, en CMYK. */

/* ---------- archivos de fuente ---------- */
const _archivos = {};
// El primer url de src con el formato pedido (opentype o woff; opentype.js no lee woff2)
function urlFormato(src, formato) {
  const re = /url\(\s*["']?([^"')]+)["']?\s*\)\s*format\(\s*["']?([a-z0-9-]+)/gi; let m;
  while ((m = re.exec(src))) if (m[2].toLowerCase() === formato) return m[1];
  return null;
}
// Colección TrueType (.ttc): deja como fuente sola la que tiene ese nombre PostScript
function deColeccion(buf, postscript) {
  const dv = new DataView(buf), n = dv.getUint32(8);
  for (let i = 0; i < n; i++) {
    const off = dv.getUint32(12 + i * 4), tablas = dv.getUint16(off + 4), largo = 12 + tablas * 16;
    const copia = new Uint8Array(buf.slice(0));
    copia.set(new Uint8Array(buf, off, largo), 0);
    try { const f = opentype.parse(copia.buffer); if (!postscript || f.names.postScriptName?.en === postscript || n === 1) return f; } catch (e) {}
  }
  return null;
}
// Fuente (opentype.Font) para una familia y un peso, o null si el navegador no da acceso al archivo
async function archivoFuente(fam, peso) {
  const real = pesoReal(fam, peso), clave = `${String(fam).toLowerCase()}|${real}`;
  if (clave in _archivos) return _archivos[clave];
  _archivos[clave] = (async () => {
    const a = adobeDe(fam);
    if (a) {
      const caras = a.caras.filter(c => c.estilo !== 'italic');
      const c = caras.find(x => x.peso === real) || caras[0];
      const url = c && (urlFormato(c.src, 'opentype') || urlFormato(c.src, 'woff'));
      if (!url) return null;
      const r = await fetch(url, {mode: 'cors', credentials: 'omit'});
      if (!r.ok) return null;
      return opentype.parse(await r.arrayBuffer());
    }
    const v = _variantesEquipo && _variantesEquipo[String(fam).trim().toLowerCase()];
    if (!v) return null;
    const x = v.find(y => y.estilo !== 'italic' && y.peso === real) || v.find(y => y.estilo !== 'italic') || v[0];
    if (!x || !x.fd) return null;
    const buf = await (await x.fd.blob()).arrayBuffer();
    const tag = new TextDecoder().decode(new Uint8Array(buf, 0, 4));
    return tag === 'ttcf' ? deColeccion(buf, x.fd.postscriptName) : opentype.parse(buf);
  })().catch(() => null);
  return _archivos[clave];
}
// ¿Se puede convertir a contornos esta familia? (sin descargar nada)
function contornoPosible(fam) {
  if (adobeDe(fam)) return 'si';
  if (!window.queryLocalFonts) return 'navegador';
  if (!_variantesEquipo) return 'permiso';
  return _variantesEquipo[String(fam).trim().toLowerCase()] ? 'si' : 'falta';
}

/* ---------- textos a contornos ---------- */
function mapaSustitucion(font, rasgos) {
  const m = new Map();
  for (const r of rasgos) for (const sc of ['latn', 'DFLT']) {
    try { for (const s of font.substitution.getSingle(r, sc, 'dflt') || []) if (!m.has(s.sub)) m.set(s.sub, s.by); } catch (e) {}
  }
  return m;
}
// Reemplaza cada <text> del SVG por un <path>. Devuelve las familias que no se pudieron convertir.
async function contornos(svgEl) {
  const faltan = new Set();
  for (const t of [...svgEl.querySelectorAll('text')]) {
    const fam = (t.getAttribute('font-family') || '').split(',')[0].replace(/['"]/g, '').trim();
    const font = await archivoFuente(fam, +t.getAttribute('font-weight') || 400);
    if (!font) { faltan.add(fam); continue; }
    const size = +t.getAttribute('font-size') || 10, ls = +t.getAttribute('letter-spacing') || 0, esc = size / font.unitsPerEm;
    let glifos = font.stringToGlyphs(t.textContent);
    if (/small-caps/.test(t.getAttribute('style') || '')) {
      const sub = mapaSustitucion(font, ['smcp', 'c2sc']);
      if (sub.size) glifos = glifos.map(g => sub.has(g.index) ? font.glyphs.get(sub.get(g.index)) : g);
    }
    const avances = glifos.map((g, i) => (g.advanceWidth || 0) * esc + (glifos[i + 1] ? font.getKerningValue(g, glifos[i + 1]) * esc : 0) + ls);
    const ancho = avances.reduce((a, b) => a + b, 0), anc = t.getAttribute('text-anchor');
    let x = (+t.getAttribute('x') || 0) - (anc === 'middle' ? ancho / 2 : anc === 'end' ? ancho : 0);
    const y = +t.getAttribute('y') || 0, camino = new opentype.Path();
    glifos.forEach((g, i) => { camino.extend(g.getPath(x, y, size)); x += avances[i]; });
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', camino.toPathData(3) || 'M0 0');
    for (const a of ['fill', 'fill-opacity', 'opacity', 'transform', 'class']) if (t.hasAttribute(a)) p.setAttribute(a, t.getAttribute(a));
    if (!p.hasAttribute('fill')) p.setAttribute('fill', '#000000');
    t.replaceWith(p);
  }
  return faltan;
}

/* ---------- PDF ---------- */
const nombrePdf = s => '/' + [...new TextEncoder().encode(s)].map(b => (b > 32 && b < 127 && !'#()<>[]{}/%'.includes(String.fromCharCode(b))) ? String.fromCharCode(b) : '#' + b.toString(16).padStart(2, '0')).join('');
const n4 = v => (+v).toFixed(4).replace(/\.?0+$/, '') || '0';
const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(Math.min(1, Math.max(0, +v)) * 255).toString(16).padStart(2, '0')).join('');

// Reescribe colores del PDF sin comprimir de jsPDF y rehace la tabla de referencias
function tintasPdf(pdf) {
  const pal = paleta(), planas = pal.filter(m => m.plana && m.nombre);
  // jsPDF redondea los colores a dos decimales: se busca la muestra de la paleta más cercana (±2 de 255)
  const cercana = hex => { const [r, g, b] = hexARgb(hex); let mejor = null, dm = 3;
    for (const m of pal) { const [R, G, B] = hexARgb(m.hex), d = Math.max(Math.abs(R - r), Math.abs(G - g), Math.abs(B - b)); if (d < dm) { dm = d; mejor = m; } }
    return mejor; };
  const cs = hex => { const m = cercana(hex); const i = m ? planas.indexOf(m) : -1; return i >= 0 ? {id: 'CS' + i} : null; };
  const cmyk4 = hex => { const m = cercana(hex); return (m && m.cmyk ? m.cmyk : cmykDe(hex)).map(v => n4(v / 100)).join(' '); };
  const NUM = '(-?(?:\\d+\\.?\\d*|\\.\\d+))';
  const colores = txt => txt
    .replace(new RegExp(`(^|\\s)${NUM}\\s+${NUM}\\s+${NUM}\\s+(rg|RG)(?=\\s)`, 'g'), (t, pre, r, g, b, op) => {
      const hex = rgbHex(r, g, b), s = cs(hex), relleno = op === 'rg';
      return pre + (s ? `/${s.id} ${relleno ? 'cs' : 'CS'} 1 ${relleno ? 'scn' : 'SCN'}` : `${cmyk4(hex)} ${relleno ? 'k' : 'K'}`);
    })
    .replace(new RegExp(`(^|\\s)${NUM}\\s+(g|G)(?=\\s)`, 'g'), (t, pre, v, op) => {
      const hex = rgbHex(v, v, v), s = cs(hex), relleno = op === 'g';
      return pre + (s ? `/${s.id} ${relleno ? 'cs' : 'CS'} 1 ${relleno ? 'scn' : 'SCN'}` : `${cmyk4(hex)} ${relleno ? 'k' : 'K'}`);
    });
  const espacios = planas.length ? `/ColorSpace <<${planas.map((m, i) => `/CS${i} [/Separation ${nombrePdf(m.nombre)} /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [${(m.cmyk || cmykDe(m.hex)).map(v => n4(v / 100)).join(' ')}] /N 1 >>]`).join(' ')}>>\n` : '';

  const ini = pdf.search(/\d+ 0 obj/), cab = pdf.slice(0, ini);
  const objs = [], re = /(\d+) 0 obj\s*([\s\S]*?)endobj/g; let m;
  while ((m = re.exec(pdf))) objs.push({n: +m[1], c: m[2]});
  const tr = pdf.match(/trailer\s*(<<[\s\S]*?>>)\s*startxref/);
  for (const o of objs) {
    let c = o.c;
    const s = c.match(/^([\s\S]*?)stream\r?\n([\s\S]*?)\r?\nendstream/);
    if (s) {
      let dic = s[1], cuerpo = s[2];
      if (!/\/Filter/.test(dic)) cuerpo = colores(cuerpo);
      if (espacios && /\/Resources\s*<</.test(dic)) dic = dic.replace(/\/Resources\s*<</, '/Resources <<' + espacios);
      dic = dic.replace(/\/Length\s+\d+/, '/Length ' + cuerpo.length);
      c = `${dic}stream\n${cuerpo}\nendstream\n`;
    } else {
      if (espacios && /\/ProcSet/.test(c) && !/\/ColorSpace/.test(c)) c = c.replace('<<', '<<\n' + espacios);
    }
    o.c = c;
  }
  let out = cab;
  const pos = {};
  const largo = t => t.length; // el PDF es una cadena binaria: un carácter por byte
  let bytes = largo(cab);
  for (const o of objs) { pos[o.n] = bytes; const t = `${o.n} 0 obj\n${o.c.replace(/^\s+/, '')}endobj\n`; out += t; bytes += largo(t); }
  const max = Math.max(...objs.map(o => o.n));
  let xref = `xref\n0 ${max + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= max; i++) xref += pos[i] != null ? String(pos[i]).padStart(10, '0') + ' 00000 n \n' : '0000000000 65535 f \n';
  return out + xref + `trailer\n${tr ? tr[1] : `<< /Size ${max + 1} >>`}\nstartxref\n${bytes}\n%%EOF\n`;
}

// PDF vectorial de un SVG (en mm), con textos en contornos. Devuelve {blob} o {faltan:[familias]}.
async function pdfDeSvg(svgTexto, wmm, hmm) {
  const el = new DOMParser().parseFromString(svgTexto, 'image/svg+xml').documentElement;
  const faltan = await contornos(el);
  if (faltan.size) return {faltan: [...faltan]};
  const caja = document.createElement('div');
  caja.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden';
  caja.appendChild(document.importNode(el, true)); document.body.appendChild(caja);
  try {
    const doc = new jspdf.jsPDF({unit: 'mm', format: [wmm, hmm], orientation: wmm > hmm ? 'l' : 'p', compress: false});
    await doc.svg(caja.firstChild, {x: 0, y: 0, width: wmm, height: hmm});
    const txt = tintasPdf(doc.output());
    const u8 = new Uint8Array(txt.length); for (let i = 0; i < txt.length; i++) u8[i] = txt.charCodeAt(i) & 255;
    return {blob: new Blob([u8], {type: 'application/pdf'})};
  } finally { caja.remove(); }
}
async function svgConContornos(svgTexto) {
  const el = new DOMParser().parseFromString(svgTexto, 'image/svg+xml').documentElement;
  const faltan = await contornos(el);
  return {svg: new XMLSerializer().serializeToString(el), faltan: [...faltan]};
}
