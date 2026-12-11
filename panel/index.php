<?php
require __DIR__ . '/inc/bootstrap.php';
$u = requerir_sesion();

// Saludo: 7 de 10 veces "Hola, Nombre"; 3 de 10 según la hora de Santiago.
$nombre = explode(' ', trim($u['nombre']))[0];
$hora = (int) (new DateTime('now', new DateTimeZone('America/Santiago')))->format('G');
if (mt_rand(1, 10) <= 7) {
    $saludo = "Hola, {$nombre}";
} elseif ($hora >= 6 && $hora < 12) {
    $saludo = "Buenos días, {$nombre}";
} elseif ($hora >= 12 && $hora < 20) {
    $saludo = "Buenas tardes, {$nombre}";
} else {
    $saludo = "Buenas noches, {$nombre}";
}

$opciones = [
    'sitio'    => ['titulo' => 'Administrar el sitio web', 'texto' => 'Proyectos, clientes y contenidos de negro.cl.'],
    'graficos' => ['titulo' => 'Generador de gráficos',    'texto' => "Gráficos para memorias y reportes, listos para\u{00A0}InDesign."],
];

// Colaborador con un solo proyecto: la tarjeta nombra ese proyecto
if ($u['rol'] === 'colaborador') {
    $st = db()->prepare('SELECT c.nombre AS cliente, p.nombre, p.tipo, p.anio FROM g_asignaciones a JOIN g_proyectos p ON p.id = a.proyecto_id
                         JOIN g_clientes c ON c.id = p.cliente_id WHERE a.usuario_id = ? AND p.archivado = 0');
    $st->execute([$u['id']]);
    $mios = $st->fetchAll();
    if (count($mios) === 1) {
        $m = $mios[0];
        $opciones['graficos']['texto'] = $m['cliente'] . ' · ' . ($m['nombre'] !== '' ? $m['nombre'] : $m['tipo'] . $m['anio']);
    } elseif (count($mios) > 1) {
        $opciones['graficos']['texto'] = count($mios) . ' proyectos asignados.';
    }
}

// Gráficos editados recientemente (los que este usuario puede ver)
$recientes = [];
if (puede('graficos', $u)) {
    $sql = 'SELECT g.id, g.proyecto_id, g.codigo, g.nombre, g.actualizado, us.nombre AS editor, p.nombre AS proyecto, p.tipo, p.anio, c.nombre AS cliente
            FROM g_graficos g JOIN g_proyectos p ON p.id = g.proyecto_id JOIN g_clientes c ON c.id = p.cliente_id
            LEFT JOIN usuarios us ON us.id = g.actualizado_por
            WHERE g.eliminado IS NULL AND p.archivado = 0';
    $params = [];
    if ($u['rol'] !== 'socio') {
        $sql .= ' AND EXISTS (SELECT 1 FROM g_asignaciones a WHERE a.proyecto_id = p.id AND a.usuario_id = ?)';
        $params[] = $u['id'];
    }
    $st = db()->prepare($sql . ' ORDER BY g.actualizado DESC LIMIT 8');
    $st->execute($params);
    $recientes = $st->fetchAll();
}

$titulo = 'Inicio';
$actual = 'inicio';
require __DIR__ . '/inc/cabecera.php';
?>
<section class="bienvenida">
  <h1 class="saludo"><?= e($saludo) ?></h1>
  <div class="opciones">
  <?php foreach ($opciones as $clave => $o): if (puede($clave, $u)): ?>
    <a class="opcion" href="<?= e(MODULOS[$clave]['url']) ?>">
      <strong><?= e($o['titulo']) ?></strong>
      <span><?= e($o['texto']) ?></span>
      <em aria-hidden="true">→</em>
    </a>
  <?php endif; endforeach; ?>
  </div>
</section>
<?php if ($recientes): ?>
<section class="recientes-inicio">
  <div class="encabezado"><h2>Gráficos recientes</h2><a href="graficos.php">Ir a la biblioteca</a></div>
  <div class="rec-grid">
  <?php foreach ($recientes as $r): ?>
    <a class="rec-tarjeta" href="graficos-editor.php?id=<?= (int) $r['proyecto_id'] ?>&amp;g=<?= (int) $r['id'] ?>">
      <span class="rec-mini" data-p="<?= (int) $r['proyecto_id'] ?>" data-g="<?= (int) $r['id'] ?>"></span>
      <strong><?= e($r['nombre'] ?: 'Sin nombre') ?></strong>
      <span><?= e($r['cliente']) ?> · <?= e($r['proyecto'] !== '' ? $r['proyecto'] : $r['tipo'] . $r['anio']) ?></span>
      <small class="mono"><?= e(date('d-m-Y H:i', strtotime($r['actualizado']))) ?><?= $r['editor'] ? ' · ' . e($r['editor']) : '' ?></small>
    </a>
  <?php endforeach; ?>
  </div>
</section>
<script src="assets/vendor/d3.min.js"></script>
<script src="assets/graficos/render.js?v=<?= filemtime(__DIR__ . '/assets/graficos/render.js') ?>"></script>
<script>
// Miniaturas dibujadas: un pedido por proyecto
(() => {
  const porProyecto = {};
  document.querySelectorAll('.rec-mini').forEach(el => (porProyecto[el.dataset.p] = porProyecto[el.dataset.p] || []).push(el));
  Object.entries(porProyecto).forEach(async ([pid, els]) => {
    try {
      const d = await (await fetch('graficos-api.php?accion=otro&id=' + pid, {credentials: 'same-origin'})).json();
      els.forEach(el => { const g = (d.charts || []).find(x => x.id === +el.dataset.g); if (g) dibujarGrafico(el, g, d.style); });
    } catch (e) {}
  });
})();
</script>
<?php endif; ?>
<?php require __DIR__ . '/inc/pie.php';
