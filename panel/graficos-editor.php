<?php
// Generador de gráficos — editor de un proyecto (memoria o reporte).
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/graficos.php';
$u = requerir_modulo('graficos');

$id = (int) ($_GET['id'] ?? 0);
$p = g_proyecto($id);
if (!$p || !g_puede_ver_proyecto($u, $id)) {
    aviso('El proyecto no existe o no tienes acceso.', 'error');
    redirigir('graficos.php');
}

$titulo = g_nombre_proyecto($p) . ' · ' . $p['cliente'];
$actual = 'graficos';
$pantalla = true;
$cabeza_extra = '<link rel="stylesheet" href="' . recurso('assets/graficos/editor.css') . '">'
    . g_adobe_cabeza();
require __DIR__ . '/inc/cabecera.php';
?>
<div class="gen" id="gen" data-proyecto="<?= (int) $id ?>" data-grafico="<?= (int) ($_GET['g'] ?? 0) ?>" data-nuevo="<?= !empty($_GET['nuevo']) ? 1 : 0 ?>">
<div class="gbar">
  <span class="crumb"><a href="graficos.php?lista=1&amp;c=<?= (int) $p['cliente_id'] ?>&amp;p=<?= (int) $id ?>">Biblioteca</a> › <?= e($p['cliente']) ?> › <a href="graficos-proyecto.php?id=<?= (int) $id ?>"><?= e(g_nombre_proyecto($p)) ?></a></span>
  <span id="save">Cargando…</span>
</div>

<div class="app" id="app">
  <nav class="lista" id="nav"></nav>

  <div class="ws" id="work">
    <div class="wbar">
      <div class="idr" id="idr"><input id="gCode" aria-label="Código"><input id="gName" aria-label="Nombre descriptivo"></div>
      <div class="idr" id="stTitle" hidden><span style="font-size:17px;font-weight:600">Estilo del proyecto</span><button class="link" id="stBack">← Volver al gráfico</button></div>
      <div class="switch" id="sw"><button id="tChart" class="on">Gráfico</button><button id="tPage">Página</button></div>
    </div>

    <div class="stage" id="chartview">
      <div class="mcol">
        <div class="tools">
          <div class="types" id="types"></div>
          <div class="ur"><button id="uUndo" title="Deshacer (⌘Z)" aria-label="Deshacer"><svg viewBox="0 0 16 16" width="15" height="15"><path d="M5.5 3 2.5 6l3 3M2.5 6h7a4 4 0 0 1 0 8h-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button id="uRedo" title="Rehacer (⌘⇧Z)" aria-label="Rehacer"><svg viewBox="0 0 16 16" width="15" height="15"><path d="M10.5 3l3 3-3 3M13.5 6h-7a4 4 0 0 0 0 8h3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
          <div class="zm"><button id="zOut" title="Alejar">−</button><span id="zPct">100 %</span><button id="zIn" title="Acercar">+</button><button id="zFit">Ajustar</button><button id="z100">100 %</button></div><label class="uSel" title="Unidad de medida (solo para ti)"><select id="uSel"><option value="mm">mm</option><option value="cm">cm</option><option value="pt">pt</option><option value="pc">pc</option><option value="in">in</option></select></label>
          <button class="btn pri" id="expOne">Exportar gráfico</button>
        </div>
        <div class="mesa" id="mesa">
          <div class="sbox"><div class="sheet" id="sheet"><div class="cw"><span id="cwT"></span></div><div class="ch"><span id="chT"></span></div><svg id="chart" xmlns="http://www.w3.org/2000/svg"></svg></div></div>
          <div class="mstat" id="mstat" hidden></div>
        </div>
      </div>
      <div class="insp" id="local"></div>
      <div class="flota" id="flota" hidden role="dialog" aria-label="Ajustes del elemento seleccionado"><div class="fl-cab"><b id="flT"></b><button class="fl-x" id="flX" title="Cerrar (Esc)">×</button></div><div class="fl-b" id="flB"></div></div>
    </div>

    <div id="pageview" hidden>
      <div class="pagewrap" id="sheets"></div>
      <div class="insp" id="pinsp"></div>
    </div>

    <div id="emptyview" class="mesa" hidden>
      <div class="empty">
        <p style="font-size:17px;font-weight:600;margin:0 0 6px">Este proyecto aún no tiene gráficos</p>
        <p class="note">Crea uno nuevo, o importa todos los Excel de la memoria de una vez desde «Nuevo gráfico». Antes, conviene definir el estilo del proyecto.</p>
        <div class="btns" style="justify-content:center"><button class="btn pri" data-act="new">+ Nuevo gráfico</button><button class="btn" data-act="style">Estilo del proyecto</button></div>
      </div>
    </div>

    <div id="styleview" class="full" hidden>
      <p class="note">Lo comparten todos los gráficos de este proyecto. Cada gráfico puede tener ajustes locales que no modifican este estilo.</p>
      <div class="btns"><label class="field" style="grid-auto-flow:column;align-items:center;gap:8px">Unidad por defecto <select id="unit"><option value="mm">Milímetros</option><option value="cm">Centímetros</option><option value="pt">Puntos</option><option value="pc">Picas</option><option value="in">Pulgadas</option></select></label>
        <span style="flex:1"></span><select id="sFrom"></select><button class="btn sm" id="sCopy">Copiar estilo</button></div>
      <details class="sec" open><summary><h3>Rellenos</h3><span class="flecha" aria-hidden="true"></span></summary><div class="sec-c">
        <p class="note">Se asignan en orden a las series, o a las categorías en tortas, donas y barras coloreadas por categoría.</p>
        <div id="fills"></div><div class="btns" style="margin-top:8px"><button class="btn sm" id="addFill">+ Relleno</button><label class="field" style="grid-auto-flow:column;align-items:center;gap:8px;margin-left:auto">Pista de fondo <input type="color" id="trackC"></label></div>
      </div></details>
      <details class="sec" open><summary><h3>Tipografía</h3><span class="flecha" aria-hidden="true"></span></summary><div class="sec-c">
        <div class="fonts"><label class="field">Familia principal <input type="text" id="sFont"><span id="fm1"></span></label><label class="field">Familia secundaria <input type="text" id="sFont2" placeholder="Opcional"><span id="fm2"></span></label><label class="field">Familia terciaria <input type="text" id="sFont3" placeholder="Opcional"><span id="fm3"></span></label></div>
        <div class="scroll"><table class="roles" id="roles"></table></div>
        <p class="note" id="fontNote" style="margin-top:16px"></p>
      </div></details>
      <details class="sec" open><summary><h3>Líneas</h3><span class="flecha" aria-hidden="true"></span></summary><div class="sec-c">
        <div class="lgrid" id="lines"></div>
      </div></details>
      <details class="sec" open><summary><h3>Medidas</h3><span class="flecha" aria-hidden="true"></span></summary><div class="sec-c">
        <p class="note">Automático: proporcional al tamaño de cada gráfico. Fijo: la misma medida en todos los gráficos del proyecto, aunque sean de distinto tamaño; si no cabe, se achica y avisa. Cada gráfico puede cambiarlas localmente.</p>
        <div id="medidas"></div>
      </div></details>
    </div>

    <section id="dock">
      <div class="rz" id="rz" title="Arrastra para ajustar la altura"></div>
      <div class="dhead">
        <button id="dTog" title="Plegar o desplegar">▾</button><b>Datos</b><span id="dataNote"></span>
        <div class="btns"><button class="btn sm" id="addRow">+ Fila</button><button class="btn sm" id="addSer">+ Serie</button><button class="btn sm" id="sortD">Ordenar de mayor a menor</button><span class="ur"><button id="dUndo" title="Deshacer (⌘Z)" aria-label="Deshacer"><svg viewBox="0 0 16 16" width="15" height="15"><path d="M5.5 3 2.5 6l3 3M2.5 6h7a4 4 0 0 1 0 8h-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button id="dRedo" title="Rehacer (⌘⇧Z)" aria-label="Rehacer"><svg viewBox="0 0 16 16" width="15" height="15"><path d="M10.5 3l3 3-3 3M13.5 6h-7a4 4 0 0 0 0 8h3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span></div>
      </div>
      <div class="dbody">
        <div class="tw"><table class="dt" id="tbl"></table></div>
        <div class="dimp">
          <p class="h">Pegar desde Excel</p>
          <textarea id="paste" placeholder="Selecciona las celdas en Excel, copia y pega aquí"></textarea>
          <div class="btns" style="margin-top:6px"><button class="btn sm pri" id="applyPaste">Reemplazar datos</button></div>
          <p class="h" style="margin-top:14px">Reemplazar desde archivo</p>
          <p class="note">Excel o CSV, primera hoja.</p>
          <input type="file" id="oneFile" accept=".xlsx,.xls,.csv" style="font-size:12px;max-width:100%">
        </div>
      </div>
    </section>
  </div>
</div>

<div class="ov" id="modal" hidden><div class="dlg" id="dlg"></div></div>
</div>
<script src="assets/vendor/d3.min.js"></script>
<script src="assets/vendor/xlsx.full.min.js"></script>
<script src="<?= recurso('assets/graficos/render.js') ?>"></script>
<script src="<?= recurso('assets/graficos/fuentes.js') ?>"></script>
<script src="assets/vendor/opentype.min.js"></script>
<script src="assets/vendor/jspdf.umd.min.js"></script>
<script src="assets/vendor/svg2pdf.umd.min.js"></script>
<script src="<?= recurso('assets/graficos/color.js') ?>"></script>
<script src="<?= recurso('assets/graficos/exportar.js') ?>"></script>
<script src="<?= recurso('assets/graficos/editor.js') ?>"></script>
<?php require __DIR__ . '/inc/pie.php';
