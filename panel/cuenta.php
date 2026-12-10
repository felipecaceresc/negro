<?php
require __DIR__ . '/inc/bootstrap.php';
$yo = requerir_sesion();

$errores = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_verificar();
    $nombre = trim($_POST['nombre'] ?? '');
    $actual_clave = $_POST['clave_actual'] ?? '';
    $nueva = $_POST['clave'] ?? '';
    $nueva2 = $_POST['clave2'] ?? '';

    if ($nombre === '') $errores[] = 'Falta el nombre.';
    if ($nueva !== '') {
        $st = db()->prepare('SELECT clave_hash FROM usuarios WHERE id = ?');
        $st->execute([$yo['id']]);
        if (!password_verify($actual_clave, (string) $st->fetchColumn())) $errores[] = 'La clave actual no es correcta.';
        if (mb_strlen($nueva) < CLAVE_MINIMA) $errores[] = 'La clave nueva debe tener al menos ' . CLAVE_MINIMA . ' caracteres.';
        if ($nueva !== $nueva2) $errores[] = 'Las claves nuevas no coinciden.';
    }

    if (!$errores) {
        db()->prepare('UPDATE usuarios SET nombre = ? WHERE id = ?')->execute([$nombre, $yo['id']]);
        if ($nueva !== '') {
            db()->prepare('UPDATE usuarios SET clave_hash = ? WHERE id = ?')
                ->execute([password_hash($nueva, PASSWORD_DEFAULT), $yo['id']]);
        }
        aviso('Datos guardados.');
        redirigir('cuenta.php');
    }
}

$titulo = 'Mi cuenta';
$actual = '';
require __DIR__ . '/inc/cabecera.php';
?>
<h1>Mi cuenta</h1>
<?php foreach ($errores as $err): ?>
  <p class="aviso aviso-error"><?= e($err) ?></p>
<?php endforeach; ?>
<form method="post" class="formulario">
  <?= csrf_campo() ?>
  <label>Nombre <input name="nombre" value="<?= e($_POST['nombre'] ?? $yo['nombre']) ?>" required></label>
  <label>Correo <input value="<?= e($yo['email']) ?>" disabled></label>
  <fieldset>
    <legend>Cambiar clave <small>opcional</small></legend>
    <label>Clave actual <input type="password" name="clave_actual" autocomplete="current-password"></label>
    <label>Clave nueva <small>mínimo <?= CLAVE_MINIMA ?> caracteres</small>
      <input type="password" name="clave" autocomplete="new-password"></label>
    <label>Repetir clave nueva <input type="password" name="clave2" autocomplete="new-password"></label>
  </fieldset>
  <div class="acciones"><button class="boton" type="submit">Guardar</button></div>
</form>
<?php require __DIR__ . '/inc/pie.php';
