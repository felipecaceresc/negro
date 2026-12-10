<?php
require __DIR__ . '/inc/bootstrap.php';
$u = requerir_sesion();
$titulo = 'Escritorio';
$actual = 'inicio';
require __DIR__ . '/inc/cabecera.php';
?>
<h1>Escritorio</h1>
<div class="modulos">
<?php foreach (MODULOS as $clave => $m): if (puede($clave, $u)): ?>
  <a class="modulo" href="<?= e($m['url']) ?>">
    <strong><?= e($m['nombre']) ?></strong>
    <span><?= e($m['descripcion']) ?></span>
  </a>
<?php endif; endforeach; ?>
</div>
<?php require __DIR__ . '/inc/pie.php';
