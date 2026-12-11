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

// Aplica las migraciones pendientes de inc/migraciones.php. Se ejecuta en cada página,
// pero solo hace algo cuando hay una migración nueva.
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
        foreach ($sentencias as $sql) {
            $pdo->exec($sql);
        }
        $pdo->prepare('UPDATE esquema SET version = ?')->execute([$n]);
    }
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
    return $u;
}
