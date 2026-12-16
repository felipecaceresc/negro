<?php
require __DIR__ . '/inc/bootstrap.php';
requerir_modulo('sitio');
$yo = usuario_actual();
$pdo = db();
$n = [
    'publicados' => (int) $pdo->query("SELECT COUNT(*) FROM s_proyectos WHERE estado = 'publicado'")->fetchColumn(),
    'borradores' => (int) $pdo->query("SELECT COUNT(*) FROM s_proyectos WHERE estado = 'borrador'")->fetchColumn(),
    'clientes'   => (int) $pdo->query('SELECT COUNT(*) FROM s_clientes')->fetchColumn(),
    'ventanas'   => (int) $pdo->query('SELECT COUNT(*) FROM s_ventanas')->fetchColumn(),
];
$titulo = 'Sitio';
$actual = 'sitio';
require __DIR__ . '/inc/cabecera.php';
?>
<h1>Sitio</h1>
<p>Proyectos publicados: <?= $n['publicados'] ?> · borradores: <?= $n['borradores'] ?> · clientes: <?= $n['clientes'] ?> · ventanas en la portada: <?= $n['ventanas'] ?>.</p>
<p><a href="../" target="_blank">Ver el sitio</a></p>
<p class="nota">La administración de proyectos, clientes, clasificación y portada está en desarrollo.</p>
<?php if ($yo['rol'] === 'admin'): ?>
<p><a href="sitio-ejemplos.php">Ejemplos del sitio</a> <span class="nota">(solo administrador): importar proyectos reales de negro.cl para pruebas.</span></p>
<?php endif; ?>
<?php require __DIR__ . '/inc/pie.php';
