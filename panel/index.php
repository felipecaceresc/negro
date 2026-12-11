<?php
require __DIR__ . '/inc/bootstrap.php';
$u = requerir_sesion();

// Saludo: 70 % "¡Hola, Nombre!"; 30 % según la hora de Santiago.
$nombre = explode(' ', trim($u['nombre']))[0];
$hora = (int) (new DateTime('now', new DateTimeZone('America/Santiago')))->format('G');
if (mt_rand(1, 100) <= 70) {
    $saludo = "¡Hola, {$nombre}!";
} elseif ($hora < 6) {
    $saludo = "Trabajando de madrugada, {$nombre}.";
} elseif ($hora < 12) {
    $saludo = "Buenos días, {$nombre}.";
} elseif ($hora < 20) {
    $saludo = "Buenas tardes, {$nombre}.";
} else {
    $saludo = "Buenas noches, {$nombre}.";
}

$opciones = [
    'sitio'    => ['titulo' => 'Administrar el sitio web', 'texto' => 'Proyectos, clientes y contenidos de negro.cl.'],
    'graficos' => ['titulo' => 'Generador de gráficos',    'texto' => "Gráficos para memorias y reportes, listos para\u{00A0}InDesign."],
];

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
<?php require __DIR__ . '/inc/pie.php';
