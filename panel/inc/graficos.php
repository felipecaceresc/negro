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

// Administradores y socios ven todo; colaboradores, solo los proyectos asignados.
function g_ve_todo(array $u): bool
{
    return acceso_total($u);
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

/* ---------- Adobe Fonts (proyecto web) ----------
   Se guarda en ajustes['adobe_fonts'] como JSON:
   {kit, actualizado, familias:[{web, nombre, caras:[{peso, estilo, src}]}]}
   «web» es el nombre que Adobe usa en CSS (p. ej. proxima-nova); «nombre» es el de la fuente
   en el computador (p. ej. Proxima Nova), que es el que se escribe en el estilo y sale en el SVG. */

function ajuste(string $clave)
{
    $st = db()->prepare('SELECT valor FROM ajustes WHERE clave = ?');
    $st->execute([$clave]);
    $v = $st->fetchColumn();
    return $v === false || $v === null ? null : json_decode($v, true);
}

function guardar_ajuste(string $clave, $valor): void
{
    if ($valor === null) {
        db()->prepare('DELETE FROM ajustes WHERE clave = ?')->execute([$clave]);
        return;
    }
    db()->prepare('INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)')
        ->execute([$clave, json_encode($valor, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
}

// Acepta el código <link> completo, la URL o solo el identificador del proyecto web.
function g_adobe_id(string $texto): ?string
{
    $texto = trim($texto);
    if (preg_match('~use\.typekit\.net/([a-z0-9]+)\.css~i', $texto, $m)) $texto = $m[1];
    $texto = strtolower($texto);
    return preg_match('/^[a-z0-9]{5,16}$/', $texto) ? $texto : null;
}

function g_adobe_descargar(string $kit, int $espera = 15): ?string
{
    $url = 'https://use.typekit.net/' . $kit . '.css';
    if (function_exists('curl_init')) {
        $c = curl_init($url);
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => $espera, CURLOPT_CONNECTTIMEOUT => min(3, $espera),
            CURLOPT_HTTPHEADER => ['Referer: ' . (isset($_SERVER['HTTP_HOST']) ? 'https://' . $_SERVER['HTTP_HOST'] . '/' : '')]]);
        $css = curl_exec($c);
        $ok = curl_getinfo($c, CURLINFO_HTTP_CODE) === 200;
        curl_close($c);
        return $ok && is_string($css) ? $css : null;
    }
    $css = @file_get_contents($url, false, stream_context_create(['http' => ['timeout' => $espera]]));
    return is_string($css) && $css !== '' ? $css : null;
}

// Nombre probable en el computador a partir del nombre web: proxima-nova → Proxima Nova
function g_adobe_nombre(string $web): string
{
    return implode(' ', array_map(fn($p) => mb_strtoupper(mb_substr($p, 0, 1)) . mb_substr($p, 1), explode('-', $web)));
}

// Lee las @font-face del CSS. Conserva los nombres ya corregidos a mano ($antes).
function g_adobe_leer(string $css, array $antes = []): array
{
    $nombres = [];
    foreach ($antes as $f) $nombres[$f['web']] = $f['nombre'];
    $familias = [];
    preg_match_all('/@font-face\s*\{([^}]*)\}/i', $css, $bloques);
    foreach ($bloques[1] as $b) {
        if (!preg_match('/font-family\s*:\s*["\']?([^;"\']+)["\']?\s*;/i', $b, $f)) continue;
        if (!preg_match('/src\s*:\s*([^;]+);/i', $b, $s)) continue;
        $src = trim($s[1]);
        // Solo direcciones de Adobe
        preg_match_all('/url\(\s*["\']?([^"\')]+)["\']?\s*\)/i', $src, $urls);
        if (!$urls[1]) continue;
        foreach ($urls[1] as $u) if (!preg_match('~^https://use\.typekit\.net/~', $u)) continue 2;
        $web = trim($f[1]);
        $peso = preg_match('/font-weight\s*:\s*(\d+)/i', $b, $p) ? (int) $p[1] : 400;
        $estilo = preg_match('/font-style\s*:\s*(italic|oblique)/i', $b) ? 'italic' : 'normal';
        if (!isset($familias[$web])) $familias[$web] = ['web' => $web, 'nombre' => $nombres[$web] ?? g_adobe_nombre($web), 'caras' => []];
        $familias[$web]['caras'][] = ['peso' => $peso, 'estilo' => $estilo, 'src' => $src];
    }
    foreach ($familias as &$fa) usort($fa['caras'], fn($a, $b) => [$a['peso'], $a['estilo']] <=> [$b['peso'], $b['estilo']]);
    return array_values($familias);
}

// Vuelve a leer el proyecto web en cada carga de página: una fuente agregada en Adobe aparece al recargar.
// Si Adobe no responde, se usa la última lista guardada.
function g_adobe_refrescar(): ?array
{
    $a = ajuste('adobe_fonts');
    if (!$a || empty($a['kit'])) return null;
    $css = g_adobe_descargar($a['kit'], 4);
    if ($css === null) return $a;
    $familias = g_adobe_leer($css, $a['familias'] ?? []);
    if ($familias && json_encode($familias) !== json_encode($a['familias'] ?? [])) {
        $a['familias'] = $familias;
        $a['actualizado'] = date('Y-m-d H:i');
        guardar_ajuste('adobe_fonts', $a);
    }
    return $a;
}

// Etiquetas para <head> de la biblioteca y del editor
function g_adobe_cabeza(): string
{
    $a = g_adobe_refrescar();
    if (!$a) return '';
    $datos = ['familias' => array_map(fn($f) => ['nombre' => $f['nombre'], 'web' => $f['web'], 'caras' => $f['caras']], $a['familias'] ?? [])];
    return '<link rel="stylesheet" href="https://use.typekit.net/' . e($a['kit']) . '.css">'
        . '<script>window.ADOBE_FONTS = ' . json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) . ';</script>';
}
