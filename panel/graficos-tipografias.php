<?php
// Generador de gráficos — tipografías de Adobe Fonts (proyecto web). Solo socios.
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/graficos.php';
$u = requerir_modulo('graficos');
if (!g_ve_todo($u)) {
    aviso('Solo los socios pueden configurar las tipografías.', 'error');
    redirigir('graficos.php');
}

$adobe = ajuste('adobe_fonts');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_verificar();
    $accion = $_POST['accion'] ?? '';

    if ($accion === 'quitar') {
        guardar_ajuste('adobe_fonts', null);
        aviso('Proyecto web de Adobe Fonts desconectado.');
        redirigir('graficos-tipografias.php');
    }

    if ($accion === 'conectar' || $accion === 'actualizar') {
        $kit = $accion === 'conectar' ? g_adobe_id($_POST['codigo'] ?? '') : ($adobe['kit'] ?? null);
        if (!$kit) {
            aviso('No se reconoce el código. Pega la línea que entrega Adobe o solo el identificador del proyecto web.', 'error');
            redirigir('graficos-tipografias.php');
        }
        $css = g_adobe_descargar($kit);
        if ($css === null) {
            aviso('No se pudo leer el proyecto web desde Adobe. Revisa el código o inténtalo más tarde.', 'error');
            redirigir('graficos-tipografias.php');
        }
        $familias = g_adobe_leer($css, ($adobe['kit'] ?? '') === $kit ? ($adobe['familias'] ?? []) : []);
        if (!$familias) {
            aviso('El proyecto web no tiene fuentes. Agrégalas en fonts.adobe.com y vuelve a intentarlo.', 'error');
            redirigir('graficos-tipografias.php');
        }
        guardar_ajuste('adobe_fonts', ['kit' => $kit, 'actualizado' => date('Y-m-d H:i'), 'familias' => $familias]);
        aviso(count($familias) === 1 ? 'Proyecto web leído: 1 familia.' : 'Proyecto web leído: ' . count($familias) . ' familias.');
        redirigir('graficos-tipografias.php');
    }

    if ($accion === 'nombres' && $adobe) {
        $nuevos = $_POST['nombre'] ?? [];
        foreach ($adobe['familias'] as &$f) {
            $n = trim((string) ($nuevos[$f['web']] ?? ''));
            $n = preg_replace('/["\'<>\\\\]/', '', $n);
            $f['nombre'] = $n !== '' ? mb_substr($n, 0, 80) : g_adobe_nombre($f['web']);
        }
        unset($f);
        guardar_ajuste('adobe_fonts', $adobe);
        aviso('Nombres guardados.');
        redirigir('graficos-tipografias.php');
    }
}

$titulo = 'Tipografías Adobe Fonts';
$actual = 'graficos';
$cabeza_extra = g_adobe_cabeza();
require __DIR__ . '/inc/cabecera.php';
$estilos = fn($f) => implode(' · ', array_map(fn($c) => $c['peso'] . ($c['estilo'] === 'italic' ? ' cursiva' : ''), $f['caras']));
?>
<p><a href="graficos.php?lista=1">← Biblioteca</a></p>
<h1>Tipografías Adobe Fonts</h1>
<p class="nota">El navegador no puede usar las fuentes que Creative Cloud activa en el computador. Para que el generador las muestre, se conecta un proyecto web de Adobe Fonts de la cuenta de Negro: las fuentes del proyecto quedan disponibles para todas las personas que usan el generador, tengan o no cuenta de Adobe. Las fuentes instaladas en el computador se siguen usando como hasta ahora.</p>

<?php if (!$adobe): ?>
<h2>Conectar proyecto web</h2>
<form method="post" class="formulario" id="fConectar">
  <?= csrf_campo() ?>
  <input type="hidden" name="accion" value="conectar">
  <label>Código del proyecto web <small>la línea que entrega fonts.adobe.com › Proyectos web, o solo el identificador</small>
    <input name="codigo" placeholder='<link rel="stylesheet" href="https://use.typekit.net/…css">' required>
  </label>
  <div class="acciones"><button class="boton" type="submit">Conectar</button></div>
</form>
<script>
// El firewall del servidor rechaza formularios con etiquetas HTML: se envía solo el identificador.
document.getElementById('fConectar').addEventListener('submit', function () {
  var c = this.elements.codigo, m = c.value.match(/use\.typekit\.net\/([a-z0-9]+)\.css/i);
  if (m) c.value = m[1];
});
</script>
<?php else: ?>
<p>Proyecto web <span class="mono"><?= e($adobe['kit']) ?></span> · leído el <?= e(date('d-m-Y H:i', strtotime($adobe['actualizado']))) ?>.</p>

<h2>Familias</h2>
<p class="nota">Escribe cada familia con el nombre que tiene en el computador (el que aparece en InDesign). Ese nombre se usa en el estilo del proyecto y en los archivos SVG exportados.</p>
<form method="post">
  <?= csrf_campo() ?>
  <input type="hidden" name="accion" value="nombres">
  <table class="tabla">
    <thead><tr><th>Nombre en el computador</th><th>Nombre web</th><th>Variantes</th><th>Muestra</th></tr></thead>
    <tbody>
    <?php foreach ($adobe['familias'] as $f): ?>
      <tr>
        <td><input name="nombre[<?= e($f['web']) ?>]" value="<?= e($f['nombre']) ?>" style="width:100%"></td>
        <td class="mono"><?= e($f['web']) ?></td>
        <td><?= e($estilos($f)) ?></td>
        <td style="font-family:'<?= e($f['web']) ?>', sans-serif;font-size:1.3rem">Memoria 2025 · 12,5 %</td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table>
  <div class="acciones" style="margin-top:1rem"><button class="boton" type="submit">Guardar nombres</button></div>
</form>

<h2>Proyecto web</h2>
<p class="nota">Después de agregar o quitar fuentes en fonts.adobe.com, actualiza para que el generador las reconozca. Adobe puede tardar unos minutos en publicar los cambios.</p>
<form method="post" style="display:inline">
  <?= csrf_campo() ?>
  <input type="hidden" name="accion" value="actualizar">
  <button class="boton" type="submit">Actualizar desde Adobe</button>
</form>
<form method="post" style="display:inline;margin-left:1rem" onsubmit="return confirm('¿Desconectar el proyecto web? Los gráficos que usan estas fuentes se verán con fuente de reemplazo, salvo en computadores que las tengan instaladas.')">
  <?= csrf_campo() ?>
  <input type="hidden" name="accion" value="quitar">
  <button type="submit" style="background:none;border:0;padding:0;font:inherit;color:#b3261e;text-decoration:underline;cursor:pointer">Desconectar</button>
</form>
<?php endif; ?>
<?php require __DIR__ . '/inc/pie.php';
