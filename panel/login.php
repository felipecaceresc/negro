<?php
require __DIR__ . '/inc/bootstrap.php';

if (usuario_actual()) {
    redirigir('index.php');
}

$error = '';
$email = trim($_POST['email'] ?? '');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_verificar();
    $clave = $_POST['clave'] ?? '';
    $st = db()->prepare('SELECT id, clave_hash, activo FROM usuarios WHERE email = ?');
    $st->execute([mb_strtolower($email)]);
    $fila = $st->fetch();

    if ($fila && (int) $fila['activo'] === 1 && password_verify($clave, $fila['clave_hash'])) {
        session_regenerate_id(true);
        $_SESSION['usuario_id'] = (int) $fila['id'];
        if (password_needs_rehash($fila['clave_hash'], PASSWORD_DEFAULT)) {
            db()->prepare('UPDATE usuarios SET clave_hash = ? WHERE id = ?')
                ->execute([password_hash($clave, PASSWORD_DEFAULT), $fila['id']]);
        }
        db()->prepare('UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = ?')->execute([$fila['id']]);
        redirigir('index.php');
    }
    sleep(1); // frena intentos repetidos
    $error = 'Correo o clave incorrectos.';
}
?><!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Entrar · Panel Negro</title>
<link rel="stylesheet" href="assets/panel.css?v=<?= filemtime(__DIR__ . (basename(__DIR__) === 'inc' ? '/..' : '') . '/assets/panel.css') ?>">
</head>
<body class="solo">
<main class="caja caja-angosta">
  <p class="marca">Negro<span>panel</span></p>
  <?php if ($a = tomar_aviso()): ?>
    <p class="aviso aviso-<?= e($a['tipo']) ?>"><?= e($a['texto']) ?></p>
  <?php endif; ?>
  <?php if ($error): ?>
    <p class="aviso aviso-error"><?= e($error) ?></p>
  <?php endif; ?>
  <form method="post">
    <?= csrf_campo() ?>
    <label>Correo <input type="email" name="email" value="<?= e($email) ?>" required autofocus></label>
    <label>Clave <input type="password" name="clave" required></label>
    <button class="boton" type="submit">Entrar</button>
  </form>
</main>
</body>
</html>
