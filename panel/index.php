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

// Fecha en español, sin depender de la extensión intl
$ahora = new DateTime('now', new DateTimeZone('America/Santiago'));
$dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
$meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
$fecha = ucfirst($dias[(int) $ahora->format('w')]) . ' ' . $ahora->format('j') . ' de ' . $meses[(int) $ahora->format('n') - 1] . ' de ' . $ahora->format('Y');

$opciones = [
    'sitio'    => ['titulo' => 'Administrar el sitio web', 'texto' => 'Actualizar el portafolio, editar contenidos y ajustes.', 'icono' => 'web'],
    'graficos' => ['titulo' => 'Crear gráficos',           'texto' => "Diseñar y exportar gráficos para memorias y\u{00A0}reportes.", 'icono' => 'graficos'],
];

$iconos = [
    'web' => '<svg class="ico ico-web" viewBox="0 0 48 40" aria-hidden="true"><rect x="1.5" y="1.5" width="45" height="37" rx="3"/><path d="M1.5 10h45"/><circle cx="7" cy="6" r="1.2"/><circle cx="11" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><path class="l l1" d="M8 18h22"/><path class="l l2" d="M8 24h32"/><path class="l l3" d="M8 30h16"/></svg>',
    'graficos' => '<svg class="ico ico-graf" viewBox="0 0 48 40" aria-hidden="true"><path d="M3 38.5h42"/><rect class="b b1" x="8" y="20" width="8" height="18"/><rect class="b b2" x="20" y="10" width="8" height="28"/><rect class="b b3" x="32" y="4" width="8" height="34"/></svg>',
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

$titulo = 'Inicio';
$actual = 'inicio';
require __DIR__ . '/inc/cabecera.php';
?>
<section class="bienvenida">
  <h1 class="saludo"><?= e($saludo) ?></h1>
  <p class="fecha"><?= e($fecha) ?></p>
  <h2 class="pregunta">¿Qué quieres hacer?</h2>
  <div class="opciones">
  <?php foreach ($opciones as $clave => $o): if (puede($clave, $u)): ?>
    <a class="opcion" href="<?= e(MODULOS[$clave]['url']) ?>">
      <?= $iconos[$o['icono']] ?>
      <strong><?= e($o['titulo']) ?></strong>
      <span><?= e($o['texto']) ?></span>
      <em aria-hidden="true">→</em>
    </a>
  <?php endif; endforeach; ?>
  </div>
</section>
<?php require __DIR__ . '/inc/pie.php';
