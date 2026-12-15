<?php
// Instalador: guarda la conexión a la base de datos, crea las tablas y la primera cuenta de administrador.
// Se bloquea solo una vez que existe al menos un usuario.

require __DIR__ . '/inc/funciones.php';
iniciar_sesion();

$errores = [];
$bloqueado = false;

// ¿Ya está instalado?
if (is_file(ARCHIVO_CONFIG)) {
    require ARCHIVO_CONFIG;
    try {
        $pdo = conectar(DB_HOST, DB_NAME, DB_USER, DB_PASS);
        $n = (int) $pdo->query('SELECT COUNT(*) FROM usuarios')->fetchColumn();
        $bloqueado = $n > 0;
    } catch (Throwable $ex) {
        $bloqueado = false; // config incompleta o tablas sin crear: se permite reinstalar
    }
}

$v = [
    'db_host'   => $_POST['db_host'] ?? 'localhost',
    'db_name'   => $_POST['db_name'] ?? 'choikecl_negro',
    'db_user'   => $_POST['db_user'] ?? 'choikecl_negro',
    'nombre'    => trim($_POST['nombre'] ?? ''),
    'email'     => trim($_POST['email'] ?? ''),
];

if (!$bloqueado && $_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_verificar();
    $db_pass = $_POST['db_pass'] ?? '';
    $clave   = $_POST['clave'] ?? '';
    $clave2  = $_POST['clave2'] ?? '';

    if ($v['nombre'] === '') $errores[] = 'Falta tu nombre.';
    if (!email_valido($v['email'])) $errores[] = 'El correo no es válido.';
    if (mb_strlen($clave) < CLAVE_MINIMA) $errores[] = 'La clave del panel debe tener al menos ' . CLAVE_MINIMA . ' caracteres.';
    if ($clave !== $clave2) $errores[] = 'Las claves del panel no coinciden.';

    if (!$errores) {
        try {
            $pdo = conectar($v['db_host'], $v['db_name'], $v['db_user'], $db_pass);
        } catch (Throwable $ex) {
            $errores[] = 'No se pudo conectar a la base de datos. Revisa nombre, usuario y contraseña.';
        }
    }

    if (!$errores) {
        $pdo->exec("CREATE TABLE IF NOT EXISTS usuarios (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(120) NOT NULL,
            email VARCHAR(190) NOT NULL UNIQUE,
            clave_hash VARCHAR(255) NOT NULL,
            rol ENUM('admin','socio','editor','colaborador') NOT NULL DEFAULT 'editor',
            activo TINYINT(1) NOT NULL DEFAULT 1,
            ultimo_acceso DATETIME NULL,
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

        $config = "<?php\n// Generado por el instalador. No subir a GitHub.\n"
            . 'const DB_HOST = ' . var_export($v['db_host'], true) . ";\n"
            . 'const DB_NAME = ' . var_export($v['db_name'], true) . ";\n"
            . 'const DB_USER = ' . var_export($v['db_user'], true) . ";\n"
            . 'const DB_PASS = ' . var_export($db_pass, true) . ";\n";

        if (@file_put_contents(ARCHIVO_CONFIG, $config) === false) {
            $errores[] = 'Las tablas se crearon, pero no se pudo escribir config.php en la carpeta raíz del sitio. Revisa los permisos de escritura de esa carpeta.';
        } else {
            $st = $pdo->prepare('INSERT INTO usuarios (nombre, email, clave_hash, rol) VALUES (?, ?, ?, ?)');
            $st->execute([$v['nombre'], mb_strtolower($v['email']), password_hash($clave, PASSWORD_DEFAULT), 'admin']);
            aviso('Instalación completa. Entra con tu correo y la clave que definiste.');
            redirigir('login.php');
        }
    }
}
?><!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Instalación · Panel Negro</title>
<link rel="stylesheet" href="assets/panel.css?v=<?= filemtime(__DIR__ . (basename(__DIR__) === 'inc' ? '/..' : '') . '/assets/panel.css') ?>">
</head>
<body class="solo">
<main class="caja">
  <p class="marca">Negro<span>panel</span></p>
  <h1>Instalación</h1>

<?php if ($bloqueado): ?>
  <p>El panel ya está instalado.</p>
  <p><a class="boton" href="login.php">Ir al inicio de sesión</a></p>
<?php else: ?>
  <?php foreach ($errores as $err): ?>
    <p class="aviso aviso-error"><?= e($err) ?></p>
  <?php endforeach; ?>

  <form method="post" autocomplete="off">
    <?= csrf_campo() ?>
    <fieldset>
      <legend>Base de datos</legend>
      <label>Servidor <input name="db_host" value="<?= e($v['db_host']) ?>" required></label>
      <label>Nombre de la base <input name="db_name" value="<?= e($v['db_name']) ?>" required></label>
      <label>Usuario de la base <input name="db_user" value="<?= e($v['db_user']) ?>" required></label>
      <label>Contraseña de la base <input type="password" name="db_pass" required></label>
    </fieldset>
    <fieldset>
      <legend>Primera cuenta (administrador)</legend>
      <label>Nombre <input name="nombre" value="<?= e($v['nombre']) ?>" required></label>
      <label>Correo <input type="email" name="email" value="<?= e($v['email']) ?>" required></label>
      <label>Clave del panel <small>mínimo <?= CLAVE_MINIMA ?> caracteres</small>
        <input type="password" name="clave" minlength="<?= CLAVE_MINIMA ?>" required></label>
      <label>Repetir clave <input type="password" name="clave2" minlength="<?= CLAVE_MINIMA ?>" required></label>
    </fieldset>
    <button class="boton" type="submit">Instalar</button>
  </form>
<?php endif; ?>
</main>
</body>
</html>
