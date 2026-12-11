<?php
// Cabecera y barra de navegación superior del panel. Usa $titulo y $actual si están definidos.
$u = usuario_actual();
$titulo = $titulo ?? 'Panel';
$actual = $actual ?? '';
?><!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?= e($titulo) ?> · Panel Negro</title>
<link rel="stylesheet" href="assets/panel.css?v=<?= filemtime(__DIR__ . (basename(__DIR__) === 'inc' ? '/..' : '') . '/assets/panel.css') ?>">
<?= $cabeza_extra ?? '' ?>
</head>
<body<?= !empty($pantalla) ? ' class="pantalla"' : '' ?>>
<div class="marco">
  <nav class="nav">
    <a class="marca" href="index.php">Negro<span>panel</span></a>
    <ul>
      <li><a href="index.php"<?= $actual === 'inicio' ? ' class="activo"' : '' ?>>Inicio</a></li>
      <?php foreach (MODULOS as $clave => $m): if (puede($clave, $u)): ?>
      <li><a href="<?= e($m['url']) ?>"<?= $actual === $clave ? ' class="activo"' : '' ?>><?= e($m['nombre']) ?></a></li>
      <?php endif; endforeach; ?>
    </ul>
    <?php if ($u): ?>
    <div class="cuenta">
      <span class="cuenta-nombre"><?= e($u['nombre']) ?></span>
      <span class="cuenta-rol"><?= e(ROLES[$u['rol']] ?? $u['rol']) ?></span>
      <a href="cuenta.php">Mi cuenta</a>
      <a href="salir.php">Salir</a>
    </div>
    <?php endif; ?>
  </nav>
  <main class="contenido">
  <?php if ($a = tomar_aviso()): ?>
    <p class="aviso aviso-<?= e($a['tipo']) ?>"><?= e($a['texto']) ?></p>
  <?php endif; ?>
