<?php
// Cabecera y barra de navegación superior del panel. Usa $titulo y $actual si están definidos.
require_once __DIR__ . '/actividad.php';
$u = usuario_actual();
$titulo = $titulo ?? 'Panel';
$actual = $actual ?? '';
// Indicador de personas conectadas: solo administrador y socios
$act_ver = act_puede_ver($u);
$act_lista = $act_ver ? array_filter(act_lista(), function ($f) { return $f['conectado']; }) : [];
?><!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?= e($titulo) ?> · Panel Negro</title>
<?php if ($u): ?><meta name="csrf" content="<?= e(csrf_token()) ?>"><?php endif; ?>
<link rel="stylesheet" href="assets/panel.css?v=<?= filemtime(__DIR__ . (basename(__DIR__) === 'inc' ? '/..' : '') . '/assets/panel.css') ?>">
<?= $cabeza_extra ?? '' ?>
</head>
<body<?= !empty($pantalla) ? ' class="pantalla"' : '' ?>>
<div class="marco">
  <nav class="nav">
    <a class="marca" href="index.php"><?= logo_html() ?></a>
    <ul>
      <li><a href="index.php"<?= $actual === 'inicio' ? ' class="activo"' : '' ?>>Inicio</a></li>
      <?php foreach (MODULOS as $clave => $m): if (puede($clave, $u)): ?>
      <li><a href="<?= e($m['url']) ?>"<?= $actual === $clave ? ' class="activo"' : '' ?>><?= e($m['nombre']) ?></a></li>
      <?php endif; endforeach; ?>
    </ul>
    <?php if ($u): ?>
    <div class="cuenta">
      <?php if ($act_ver): $act_otros = count($act_lista) - (isset($act_lista[(int) $u['id']]) ? 1 : 0); ?>
      <div class="activos" id="activos">
        <button type="button" class="activos-btn<?= $act_otros > 0 ? ' hay-otros' : '' ?>" aria-expanded="false" aria-controls="activos-lista" title="Personas con el panel abierto">
          <span class="activos-punto" aria-hidden="true"></span><span class="activos-n">En línea: <?= max(1, count($act_lista)) ?></span>
        </button>
        <div class="activos-lista" id="activos-lista"><div class="activos-caja">
          <p class="activos-tit">Conectados ahora</p>
          <ul><?php foreach ($act_lista as $f): ?><li><strong><?= e($f['nombre']) ?></strong><?= (int) $f['id'] === (int) $u['id'] ? ' <span class="activos-tu">(tú)</span>' : '' ?>
              <span><?= e($f['lugar']) ?><?= $f['visible'] ? '' : ' · en segundo plano' ?></span></li><?php endforeach; ?></ul>
          <a href="usuarios.php">Actividad de todas las cuentas</a>
        </div></div>
      </div>
      <?php endif; ?>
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
