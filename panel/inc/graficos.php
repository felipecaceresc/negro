<?php
// Funciones del módulo Gráficos.

const G_UNIDADES = ['mm' => 'Milímetros', 'cm' => 'Centímetros', 'pt' => 'Puntos', 'pc' => 'Picas', 'in' => 'Pulgadas'];
const G_TIPOS_PROYECTO = ['m' => 'Memoria', 'r' => 'Reporte'];

function g_slug(string $s): string
{
    $s = mb_strtolower(trim($s));
    $s = strtr($s, ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n']);
    $s = preg_replace('/[^a-z0-9-]+/', '', $s);
    return substr($s, 0, 60);
}

function g_nombre_proyecto(array $p): string
{
    return ($p['nombre'] ?? '') !== '' ? $p['nombre'] : ((G_TIPOS_PROYECTO[$p['tipo'] ?? 'm'] ?? 'Proyecto') . ' ' . ($p['anio'] ?? ''));
}

function g_prefijo(array $p, string $slug_cliente): string
{
    $codigo = ($p['codigo'] ?? '') !== '' ? $p['codigo'] : (($p['tipo'] ?? 'm') . ($p['anio'] ?? ''));
    return $slug_cliente . '_' . $codigo;
}

// Código para archivos: minúsculas, números y guion
function g_codigo(string $s): string
{
    return substr(g_slug($s), 0, 40);
}

// Socios ven todo; colaboradores, solo los proyectos asignados.
function g_ve_todo(array $u): bool
{
    return $u['rol'] === 'socio';
}

function g_puede_ver_proyecto(array $u, int $proyecto_id): bool
{
    if (g_ve_todo($u)) {
        return true;
    }
    $st = db()->prepare('SELECT 1 FROM g_asignaciones WHERE usuario_id = ? AND proyecto_id = ?');
    $st->execute([$u['id'], $proyecto_id]);
    return (bool) $st->fetchColumn();
}

function g_proyecto(int $id): ?array
{
    $st = db()->prepare('SELECT p.*, c.nombre AS cliente, c.slug FROM g_proyectos p JOIN g_clientes c ON c.id = p.cliente_id WHERE p.id = ?');
    $st->execute([$id]);
    return $st->fetch() ?: null;
}
