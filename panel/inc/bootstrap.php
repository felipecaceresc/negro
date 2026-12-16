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
        $pdo = conectar(DB_HOST, DB_NAME, DB_USER, DB_PASS);
        migrar($pdo);
    }
    return $pdo;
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
