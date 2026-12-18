<?php
// Carga de cada página del panel: configuración, base de datos y sesión.

require __DIR__ . '/funciones.php';

if (!is_file(ARCHIVO_CONFIG)) {
    redirigir('instalar.php');
}
require ARCHIVO_CONFIG;

iniciar_sesion();

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        try {
            $pdo = conectar(DB_HOST, DB_NAME, DB_USER, DB_PASS);
            migrar($pdo);
        } catch (Throwable $e) {
            error_falla_db($e);
        }
    }
    return $pdo;
}

// Si la base de datos no responde o una migración falla, se muestra un aviso con la causa (sin datos de acceso)
// en lugar de un error 500 en blanco.
function error_falla_db(Throwable $e): void
{
    error_log('Panel Negro: ' . get_class($e) . ' ' . $e->getMessage());
    $codigo = (string) ($e instanceof PDOException ? ($e->errorInfo[1] ?? $e->getCode()) : $e->getCode());
    $causas = [
        '1045' => 'El servidor de base de datos rechazó el usuario o la clave guardados en config.php.',
        '1044' => 'El usuario de la base de datos no tiene permiso sobre la base.',
        '1049' => 'La base de datos indicada en config.php no existe.',
        '2002' => 'El servidor de base de datos no responde.',
        '2003' => 'El servidor de base de datos no responde.',
        '2006' => 'Se perdió la conexión con el servidor de base de datos.',
        '1040' => 'El servidor de base de datos tiene demasiadas conexiones abiertas.',
        '1203' => 'Se alcanzó el límite de conexiones del usuario de la base de datos.',
        '1226' => 'Se alcanzó un límite de uso del usuario de la base de datos.',
    ];
    $texto = !($e instanceof PDOException) ? $e->getMessage() : ($causas[$codigo] ?? 'No se pudo conectar con la base de datos.');
    $previo = $e->getPrevious();
    if (!extension_loaded('pdo_mysql')) {
        $texto = 'Falta la extensión pdo_mysql de PHP. Actívala en cPanel → Seleccionar versión de PHP → Extensiones (pdo_mysql y mysqlnd).';
    }
    if ($previo instanceof PDOException) $codigo = (string) ($previo->errorInfo[1] ?? $previo->getCode());
    // Detalle técnico sin datos de acceso (se ocultan los textos entre comillas: usuario, servidor, base)
    $detalle = preg_replace("/'[^']*'/", "'…'", $previo ? $previo->getMessage() : $e->getMessage());
    $detalle .= ' · PHP ' . PHP_VERSION . ' · pdo_mysql: ' . (extension_loaded('pdo_mysql') ? 'sí' : 'no');
    http_response_code(503);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="es"><meta charset="utf-8"><title>Panel no disponible</title>'
        . '<body style="font:16px/1.5 system-ui,sans-serif;max-width:560px;margin:12vh auto;padding:0 1.5rem;color:#222">'
        . '<h1 style="font-size:1.4rem">El panel no está disponible por ahora</h1>'
        . '<p>' . htmlspecialchars($texto) . '</p>'
        . '<p style="color:#666;font-size:14px">' . htmlspecialchars($detalle) . '</p>'
        . '<p style="color:#666">Código: ' . htmlspecialchars($codigo ?: 'sin código') . ' · ' . date('Y-m-d H:i') . '</p></body></html>';
    exit;
}

function usuario_actual(): ?array
{
    static $usuario = false;
    if ($usuario !== false) {
        return $usuario;
    }
    $usuario = null;
    if (!empty($_SESSION['usuario_id'])) {
        $st = db()->prepare('SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = ?');
        $st->execute([$_SESSION['usuario_id']]);
        $fila = $st->fetch();
        if ($fila && (int) $fila['activo'] === 1) {
            $usuario = $fila;
        } else {
            unset($_SESSION['usuario_id']);
        }
    }
    return $usuario;
}

function requerir_sesion(): array
{
    $u = usuario_actual();
    if (!$u) {
        redirigir('login.php');
    }
    return $u;
}

function puede(string $modulo, ?array $u = null): bool
{
    $u = $u ?? usuario_actual();
    return $u && isset(MODULOS[$modulo]) && in_array($u['rol'], MODULOS[$modulo]['roles'], true);
}

function requerir_modulo(string $modulo): array
{
    $u = requerir_sesion();
    if (!puede($modulo, $u)) {
        http_response_code(403);
        require __DIR__ . '/cabecera.php';
        echo '<h1>Sin acceso</h1><p>Tu rol no tiene acceso a este módulo.</p>';
        require __DIR__ . '/pie.php';
        exit;
    }
    // Módulo en desarrollo: solo el administrador ve su contenido
    if (!empty(MODULOS[$modulo]['en_desarrollo']) && $u['rol'] !== 'admin') {
        $titulo = MODULOS[$modulo]['nombre'];
        $actual = $modulo;
        require __DIR__ . '/cabecera.php';
        echo '<h1>' . e(MODULOS[$modulo]['nombre']) . '</h1><p class="nota">Módulo en desarrollo.</p>';
        require __DIR__ . '/pie.php';
        exit;
    }
    return $u;
}
