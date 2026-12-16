<?php
require __DIR__ . '/inc/bootstrap.php';
require_once __DIR__ . '/inc/actividad.php';
$yo = requerir_modulo('usuarios');

$errores = [];
$editar_id = (int) ($_GET['editar'] ?? 0);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_verificar();
    $id     = (int) ($_POST['id'] ?? 0);
    $nombre = trim($_POST['nombre'] ?? '');
    $email  = mb_strtolower(trim($_POST['email'] ?? ''));
    $rol    = $_POST['rol'] ?? '';
    $activo = isset($_POST['activo']) ? 1 : 0;
    $clave  = $_POST['clave'] ?? '';

    if ($nombre === '') $errores[] = 'Falta el nombre.';
    if (!email_valido($email)) $errores[] = 'El correo no es válido.';
    if (!isset(ROLES[$rol])) $errores[] = 'Rol no válido.';
    if ($id === 0 && mb_strlen($clave) < CLAVE_MINIMA) $errores[] = 'La clave debe tener al menos ' . CLAVE_MINIMA . ' caracteres.';
    if ($id !== 0 && $clave !== '' && mb_strlen($clave) < CLAVE_MINIMA) $errores[] = 'La clave nueva debe tener al menos ' . CLAVE_MINIMA . ' caracteres.';
    if ($id === (int) $yo['id'] && (!in_array($rol, ROLES_TOTALES, true) || !$activo)) $errores[] = 'No puedes quitarte el acceso total (administrador o socio) ni desactivar tu propia cuenta.';

    $st = db()->prepare('SELECT id FROM usuarios WHERE email = ? AND id <> ?');
    $st->execute([$email, $id]);
    if ($st->fetch()) $errores[] = 'Ya existe una cuenta con ese correo.';

    if (!$errores) {
        if ($id === 0) {
            db()->prepare('INSERT INTO usuarios (nombre, email, clave_hash, rol, activo) VALUES (?, ?, ?, ?, ?)')
                ->execute([$nombre, $email, password_hash($clave, PASSWORD_DEFAULT), $rol, $activo]);
            aviso('Cuenta creada: ' . $nombre . '.');
        } else {
            db()->prepare('UPDATE usuarios SET nombre = ?, email = ?, rol = ?, activo = ? WHERE id = ?')
                ->execute([$nombre, $email, $rol, $activo, $id]);
            if ($clave !== '') {
                db()->prepare('UPDATE usuarios SET clave_hash = ? WHERE id = ?')
                    ->execute([password_hash($clave, PASSWORD_DEFAULT), $id]);
            }
            aviso('Cuenta actualizada: ' . $nombre . '.');
        }
        redirigir('usuarios.php');
    }
    $editar_id = $id;
    $form = compact('id', 'nombre', 'email', 'rol', 'activo');
}

$usuarios = db()->query('SELECT id, nombre, email, rol, activo, ultimo_acceso FROM usuarios ORDER BY activo DESC, nombre')->fetchAll();
$actividad = act_lista();

if (!isset($form)) {
    $form = ['id' => 0, 'nombre' => '', 'email' => '', 'rol' => 'editor', 'activo' => 1];
    foreach ($usuarios as $fila) {
        if ((int) $fila['id'] === $editar_id) {
            $form = $fila;
        }
    }
}
$es_nuevo = (int) $form['id'] === 0;

$titulo = 'Usuarios';
$actual = 'usuarios';
require __DIR__ . '/inc/cabecera.php';
?>
<h1>Usuarios</h1>

<table class="tabla">
  <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Actividad</th><th>Último ingreso</th><th></th></tr></thead>
  <tbody>
  <?php foreach ($usuarios as $fila): ?>
    <tr<?= (int) $fila['activo'] ? '' : ' class="inactivo"' ?>>
      <td><?= e($fila['nombre']) ?></td>
      <td><?= e($fila['email']) ?></td>
      <td><?= e(ROLES[$fila['rol']] ?? $fila['rol']) ?></td>
      <td><?= (int) $fila['activo'] ? 'Activa' : 'Desactivada' ?></td>
      <td class="act" data-act="<?= (int) $fila['id'] ?>"><?php $f = $actividad[(int) $fila['id']] ?? null;
        if (!$f || $f['seg'] === null): ?><span class="act-nada"><?= $f ? 'Sin actividad registrada' : '—' ?></span><?php
        else: ?><?= $f['conectado'] ? '<span class="act-estado act-on"><span class="activos-punto"></span>Conectado ahora</span>' : '<span class="act-estado">Última actividad: ' . e(act_hace($f['seg'])) . '</span>' ?><span class="act-lugar"><?= e($f['lugar']) ?><?= $f['conectado'] && !$f['visible'] ? ' · en segundo plano' : '' ?></span><?php endif; ?></td>
      <td class="mono"><?= $fila['ultimo_acceso'] ? e(date('d-m-Y H:i', strtotime($fila['ultimo_acceso']))) : '—' ?></td>
      <td><a href="usuarios.php?editar=<?= (int) $fila['id'] ?>">Editar</a></td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>

<h2><?= $es_nuevo ? 'Nueva cuenta' : 'Editar cuenta' ?></h2>
<?php foreach ($errores as $err): ?>
  <p class="aviso aviso-error"><?= e($err) ?></p>
<?php endforeach; ?>
<form method="post" class="formulario" autocomplete="off">
  <?= csrf_campo() ?>
  <input type="hidden" name="id" value="<?= (int) $form['id'] ?>">
  <label>Nombre <input name="nombre" value="<?= e($form['nombre']) ?>" required></label>
  <label>Correo <input type="email" name="email" value="<?= e($form['email']) ?>" required></label>
  <label>Rol
    <select name="rol">
      <?php foreach (ROLES as $clave => $nombre_rol): ?>
        <option value="<?= e($clave) ?>"<?= $form['rol'] === $clave ? ' selected' : '' ?>><?= e($nombre_rol) ?></option>
      <?php endforeach; ?>
    </select>
  </label>
  <label><?= $es_nuevo ? 'Clave' : 'Clave nueva' ?>
    <small><?= $es_nuevo ? 'mínimo ' . CLAVE_MINIMA . ' caracteres' : 'dejar en blanco para no cambiarla' ?></small>
    <input type="password" name="clave" <?= $es_nuevo ? 'required minlength="' . CLAVE_MINIMA . '"' : '' ?> autocomplete="new-password">
  </label>
  <label class="check"><input type="checkbox" name="activo" value="1"<?= (int) $form['activo'] ? ' checked' : '' ?>> Cuenta activa</label>
  <div class="acciones">
    <button class="boton" type="submit"><?= $es_nuevo ? 'Crear cuenta' : 'Guardar cambios' ?></button>
    <?php if (!$es_nuevo): ?><a href="usuarios.php">Cancelar</a><?php endif; ?>
  </div>
</form>

<p class="nota act-nota">Actividad: «Conectado ahora» indica que la persona tiene abierta una página del panel (pulso en los últimos 3 minutos). Antes de publicar cambios, conviene que nadie esté en Gráficos.</p>

<dl class="roles">
  <dt>Socio</dt><dd>Acceso a todos los módulos y a la gestión de usuarios.</dd>
  <dt>Editor del sitio</dt><dd>Acceso al módulo Sitio.</dd>
  <dt>Colaborador de gráficos</dt><dd>Acceso al módulo Gráficos.</dd>
</dl>
<?php require __DIR__ . '/inc/pie.php';
