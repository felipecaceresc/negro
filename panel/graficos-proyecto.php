<?php
// Generador de gráficos — ficha de un proyecto (memoria o reporte).
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/graficos.php';
$u = requerir_modulo('graficos');
$socio = g_ve_todo($u);

$id = (int) ($_GET['id'] ?? 0);
$p = g_proyecto($id);
if (!$p || !g_puede_ver_proyecto($u, $id)) {
    aviso('El proyecto no existe o no tienes acceso.', 'error');
    redirigir('graficos.php');
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $socio) {
    csrf_verificar();
    if (($_POST['accion'] ?? '') === 'asignar') {
        $elegidos = array_map('intval', (array) ($_POST['colaboradores'] ?? []));
        db()->prepare('DELETE FROM g_asignaciones WHERE proyecto_id = ?')->execute([$id]);
        $ins = db()->prepare('INSERT INTO g_asignaciones (usuario_id, proyecto_id) SELECT id, ? FROM usuarios WHERE id = ? AND rol = \'colaborador\'');
        foreach ($elegidos as $uid) {
            $ins->execute([$id, $uid]);
        }
        aviso('Accesos actualizados.');
        redirigir('graficos-proyecto.php?id=' . $id);
    }
}

$st = db()->prepare('SELECT g.id, g.codigo, g.nombre, g.tipo, g.por_revisar, g.actualizado, us.nombre AS editor
                     FROM g_graficos g LEFT JOIN usuarios us ON us.id = g.actualizado_por
                     WHERE g.proyecto_id = ? AND g.eliminado IS NULL ORDER BY g.codigo');
$st->execute([$id]);
$graficos = $st->fetchAll();

$colaboradores = [];
if ($socio) {
    $st = db()->prepare("SELECT us.id, us.nombre, us.email, us.activo, (a.usuario_id IS NOT NULL) AS asignado
                         FROM usuarios us LEFT JOIN g_asignaciones a ON a.usuario_id = us.id AND a.proyecto_id = ?
                         WHERE us.rol = 'colaborador' ORDER BY us.activo DESC, us.nombre");
    $st->execute([$id]);
    $colaboradores = $st->fetchAll();
}

$titulo = g_nombre_proyecto($p) . ' · ' . $p['cliente'];
$actual = 'graficos';
require __DIR__ . '/inc/cabecera.php';
?>
<p class="migas"><a href="graficos.php">Biblioteca</a> › <?= e($p['cliente']) ?> › <?= e(g_nombre_proyecto($p)) ?></p>
<h1><?= e($p['cliente']) ?> · <?= e(g_nombre_proyecto($p)) ?></h1>

<dl class="datos">
  <dt>Prefijo de archivos</dt><dd class="mono"><?= e(g_prefijo($p, $p['slug'])) ?>_G01</dd>
  <dt>Unidad de medida</dt><dd><?= e(G_UNIDADES[$p['unidad']] ?? $p['unidad']) ?></dd>
  <dt>Estilo general</dt><dd><?= $p['estilo'] ? 'Definido' : 'En blanco (valores por defecto)' ?></dd>
  <?php if ($p['archivado']): ?><dt>Estado</dt><dd>Archivado</dd><?php endif; ?>
</dl>

<div class="encabezado"><h2>Gráficos</h2><a class="boton" href="graficos-editor.php?id=<?= (int) $id ?>">Abrir editor</a></div>
<?php if ($graficos): ?>
<table class="tabla">
  <thead><tr><th>Código</th><th>Nombre</th><th>Tipo</th><th>Última edición</th></tr></thead>
  <tbody>
  <?php foreach ($graficos as $g): ?>
    <tr>
      <td class="mono"><?= e($g['codigo']) ?></td>
      <td><a href="graficos-editor.php?id=<?= (int) $id ?>&amp;g=<?= (int) $g['id'] ?>"><?= e($g['nombre'] ?: 'Sin nombre') ?></a><?= $g['por_revisar'] ? ' <span class="marca-revisar">por revisar</span>' : '' ?></td>
      <td><?= e($g['tipo']) ?></td>
      <td class="mono"><?= e(date('d-m-Y H:i', strtotime($g['actualizado']))) ?><?= $g['editor'] ? ' · ' . e($g['editor']) : '' ?></td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
<?php else: ?>
  <p class="nota">Este proyecto aún no tiene gráficos.</p>
<?php endif; ?>

<?php if ($socio): ?>
<h2>Colaboradores con acceso</h2>
<?php if ($colaboradores): ?>
<form method="post" class="formulario">
  <?= csrf_campo() ?><input type="hidden" name="accion" value="asignar">
  <?php foreach ($colaboradores as $c): ?>
    <label class="check"><input type="checkbox" name="colaboradores[]" value="<?= (int) $c['id'] ?>"<?= $c['asignado'] ? ' checked' : '' ?>>
      <?= e($c['nombre']) ?> <small><?= e($c['email']) ?><?= $c['activo'] ? '' : ' · cuenta desactivada' ?></small></label>
  <?php endforeach; ?>
  <div class="acciones"><button class="boton" type="submit">Guardar accesos</button></div>
</form>
<?php else: ?>
  <p class="nota">No hay cuentas con rol de colaborador de gráficos. Créalas en <a href="usuarios.php">Usuarios</a>.</p>
<?php endif; ?>
<p class="nota">Administradores y socios tienen acceso a todos los proyectos.</p>
<?php endif; ?>
<?php require __DIR__ . '/inc/pie.php';
