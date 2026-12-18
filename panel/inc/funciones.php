<?php
// Funciones comunes del panel. No depende de config.php (lo usa también el instalador).

define('RAIZ', dirname(__DIR__, 2));
define('ARCHIVO_CONFIG', RAIZ . '/config.php');

const ROLES = [
    'admin'       => 'Administrador',
    'socio'       => 'Socio',
    'editor'      => 'Editor del sitio',
    'colaborador' => 'Colaborador de gráficos',
];

// Módulos del panel y roles con acceso.
const MODULOS = [
    // en_desarrollo: solo el administrador ve el contenido; los demás roles con acceso ven «Módulo en desarrollo»
    'sitio'    => ['nombre' => 'Sitio',    'url' => 'sitio.php',    'roles' => ['admin', 'socio', 'editor'],
                   'descripcion' => 'Proyectos, clientes y contenidos de negro.cl.', 'en_desarrollo' => true],
    'graficos' => ['nombre' => 'Gráficos', 'url' => 'graficos.php', 'roles' => ['admin', 'socio', 'colaborador'],
                   'descripcion' => 'Generador de gráficos para memorias y reportes.'],
    'usuarios' => ['nombre' => 'Usuarios', 'url' => 'usuarios.php', 'roles' => ['admin', 'socio'],
                   'descripcion' => 'Cuentas, roles y accesos del panel.'],
];

// Roles con acceso a todo el panel (administración y socios de Negro).
const ROLES_TOTALES = ['admin', 'socio'];

function acceso_total(array $u): bool
{
    return in_array($u['rol'], ROLES_TOTALES, true);
}

// URL de un recurso de panel/ con su fecha de modificación, para que el navegador no use una copia vieja
function recurso(string $ruta): string
{
    $archivo = dirname(__DIR__) . '/' . $ruta;
    return $ruta . (is_file($archivo) ? '?v=' . filemtime($archivo) : '');
}

function e($texto): string
{
    return htmlspecialchars((string) $texto, ENT_QUOTES, 'UTF-8');
}

function iniciar_sesion(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    session_name('negro_panel');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => $https,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function conectar(string $host, string $nombre, string $usuario, string $clave): PDO
{
    $dsn = "mysql:host={$host};dbname={$nombre};charset=utf8mb4";
    return new PDO($dsn, $usuario, $clave, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_campo(): string
{
    return '<input type="hidden" name="csrf" value="' . e(csrf_token()) . '">';
}

function csrf_verificar(): void
{
    $enviado = $_POST['csrf'] ?? '';
    if (!is_string($enviado) || !hash_equals(csrf_token(), $enviado)) {
        http_response_code(400);
        exit('Solicitud no válida. Vuelve atrás y recarga la página.');
    }
}

function redirigir(string $url): void
{
    header('Location: ' . $url);
    exit;
}

function aviso(string $texto, string $tipo = 'ok'): void
{
    $_SESSION['aviso'] = ['texto' => $texto, 'tipo' => $tipo];
}

function tomar_aviso(): ?array
{
    $a = $_SESSION['aviso'] ?? null;
    unset($_SESSION['aviso']);
    return $a;
}

function email_valido(string $email): bool
{
    return (bool) filter_var($email, FILTER_VALIDATE_EMAIL);
}

const CLAVE_MINIMA = 10;

// Logo de Negro (tomado del sitio actual). El original es blanco sobre transparente; para la barra clara
// se usa una versión en tinta oscura con la misma silueta. Reemplazar por SVG cuando Negro lo entregue.
const LOGO_URL = 'assets/img/logo-negro.png';

function logo_html(): string
{
    return '<img src="' . e(LOGO_URL) . '" alt="Negro" onerror="this.replaceWith(document.createTextNode(\'Negro\'))">';
}

// Aplica las migraciones pendientes de inc/migraciones.php. Se ejecuta en cada página del panel y del
// sitio público, pero solo hace algo cuando hay una migración nueva.
function migrar(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS esquema (version INT NOT NULL) ENGINE=InnoDB');
    $v = $pdo->query('SELECT version FROM esquema LIMIT 1')->fetchColumn();
    if ($v === false) {
        $pdo->exec('INSERT INTO esquema (version) VALUES (0)');
        $v = 0;
    }
    $migraciones = require __DIR__ . '/migraciones.php';
    foreach ($migraciones as $n => $sentencias) {
        if ($n <= (int) $v) {
            continue;
        }
        try {
            foreach ($sentencias as $sql) {
                $pdo->exec($sql);
            }
        } catch (PDOException $e) {
            throw new RuntimeException('Falló la migración ' . $n . ' (' . $e->getCode() . ').', 0, $e);
        }
        $pdo->prepare('UPDATE esquema SET version = ?')->execute([$n]);
    }
}
