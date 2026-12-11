<?php
// Generador de gráficos — API JSON del editor. Todas las respuestas son JSON.
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/graficos.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

const BLOQUEO_MINUTOS = 3;      // sin latido durante este tiempo, el bloqueo se libera
const VERSION_MINUTOS = 5;      // como máximo una versión guardada por gráfico en este intervalo

function responder($datos, int $codigo = 200): void
{
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

function fallar(string $mensaje, int $codigo = 400): void
{
    responder(['ok' => false, 'error' => $mensaje], $codigo);
}

$u = usuario_actual();
if (!$u) fallar('La sesión expiró. Vuelve a entrar al panel.', 401);
if (!puede('graficos', $u)) fallar('Sin acceso al módulo de gráficos.', 403);

$accion = $_GET['accion'] ?? '';
$entrada = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $token = $_SERVER['HTTP_X_CSRF'] ?? '';
    if (!hash_equals(csrf_token(), $token)) fallar('Solicitud no válida. Recarga la página.', 400);
    $cuerpo = file_get_contents('php://input');
    $entrada = json_decode($cuerpo, true) ?: [];
    // Copia con objetos: conserva {} vacíos en estilo y opciones (json_decode con arrays los convierte en [])
    $crudo = json_decode($cuerpo) ?: new stdClass();
}

function proyecto_o_fallar(array $u, int $id): array
{
    $p = g_proyecto($id);
    if (!$p || !g_puede_ver_proyecto($u, $id)) fallar('Proyecto no disponible.', 404);
    return $p;
}

function grafico_o_fallar(array $u, int $id): array
{
    $st = db()->prepare('SELECT *, TIMESTAMPDIFF(SECOND, bloqueado_en, NOW()) AS bloqueo_seg FROM g_graficos WHERE id = ? AND eliminado IS NULL');
    $st->execute([$id]);
    $g = $st->fetch();
    if (!$g || !g_puede_ver_proyecto($u, (int) $g['proyecto_id'])) fallar('Gráfico no disponible.', 404);
    return $g;
}

function bloqueo_ajeno(array $g, array $u): ?array
{
    if (!$g['bloqueado_por'] || (int) $g['bloqueado_por'] === (int) $u['id']) return null;
    // Se calcula en la base de datos para no depender de la zona horaria de PHP
    $seg = (int) $g['bloqueo_seg'];
    if ($seg >= BLOQUEO_MINUTOS * 60) return null;
    $st = db()->prepare('SELECT nombre FROM usuarios WHERE id = ?');
    $st->execute([$g['bloqueado_por']]);
    return ['nombre' => $st->fetchColumn() ?: 'Otra persona', 'min' => max(1, (int) round($seg / 60))];
}

function grafico_json(array $g, array $u): array
{
    $datos = json_decode($g['datos'] ?? '', true) ?: ['series' => ['Serie 1'], 'rows' => []];
    $b = bloqueo_ajeno($g, $u);
    return [
        'id' => (int) $g['id'],
        'code' => $g['codigo'],
        'name' => $g['nombre'],
        'type' => $g['tipo'],
        'series' => $datos['series'] ?? [],
        'rows' => $datos['rows'] ?? [],
        'opts' => json_decode($g['opciones'] ?? '') ?: new stdClass(),
        'sheet' => $g['hoja'] === null ? null : (int) $g['hoja'],
        'px' => $g['px'] === null ? null : (float) $g['px'],
        'py' => $g['py'] === null ? null : (float) $g['py'],
        'review' => (bool) $g['por_revisar'],
        'lockedBy' => $b['nombre'] ?? null,
        'lockedMin' => $b ? $b['min'] : null,
    ];
}

function guardar_version(int $grafico_id, array $u, bool $forzar = false): void
{
    if (!$forzar) {
        $st = db()->prepare('SELECT TIMESTAMPDIFF(SECOND, MAX(creado), NOW()) FROM g_versiones WHERE grafico_id = ?');
        $st->execute([$grafico_id]);
        $seg = $st->fetchColumn();
        if ($seg !== null && (int) $seg < VERSION_MINUTOS * 60) return;
    }
    $st = db()->prepare('SELECT codigo, nombre, tipo, datos, opciones, hoja, px, py, por_revisar FROM g_graficos WHERE id = ?');
    $st->execute([$grafico_id]);
    $fila = $st->fetch();
    if ($fila) {
        db()->prepare('INSERT INTO g_versiones (grafico_id, contenido, usuario_id) VALUES (?, ?, ?)')
            ->execute([$grafico_id, json_encode($fila, JSON_UNESCAPED_UNICODE), $u['id']]);
    }
}

function valores_grafico(array $e, $opts_crudo = null): array
{
    $tipos = ['columnas', 'columnas apiladas', 'barras', 'barras apiladas', 'lineas', 'areas', 'torta'];
    $tipo = in_array($e['type'] ?? '', $tipos, true) ? $e['type'] : 'columnas';
    return [
        'codigo' => mb_substr(trim((string) ($e['code'] ?? '')), 0, 20) ?: 'G00',
        'nombre' => mb_substr((string) ($e['name'] ?? ''), 0, 200),
        'tipo' => $tipo,
        'datos' => json_encode(['series' => array_values((array) ($e['series'] ?? [])), 'rows' => array_values((array) ($e['rows'] ?? []))], JSON_UNESCAPED_UNICODE),
        'opciones' => json_encode($opts_crudo ?? new stdClass(), JSON_UNESCAPED_UNICODE),
        'hoja' => isset($e['sheet']) && $e['sheet'] !== null ? (int) $e['sheet'] : null,
        'px' => isset($e['px']) && $e['px'] !== null ? round((float) $e['px'], 2) : null,
        'py' => isset($e['py']) && $e['py'] !== null ? round((float) $e['py'], 2) : null,
        'por_revisar' => !empty($e['review']) ? 1 : 0,
    ];
}

switch ($accion) {

    case 'proyecto': {
        $p = proyecto_o_fallar($u, (int) ($_GET['id'] ?? 0));
        $st = db()->prepare('SELECT *, TIMESTAMPDIFF(SECOND, bloqueado_en, NOW()) AS bloqueo_seg FROM g_graficos WHERE proyecto_id = ? AND eliminado IS NULL ORDER BY codigo');
        $st->execute([$p['id']]);
        $graficos = array_map(fn($g) => grafico_json($g, $u), $st->fetchAll());
        // Otros proyectos del mismo cliente que este usuario puede ver (para duplicar y copiar estilo)
        $st = db()->prepare('SELECT id, tipo, anio FROM g_proyectos WHERE cliente_id = ? AND id <> ? ORDER BY anio DESC');
        $st->execute([$p['cliente_id'], $p['id']]);
        $otros = [];
        foreach ($st->fetchAll() as $o) {
            if (g_puede_ver_proyecto($u, (int) $o['id'])) {
                $otros[] = ['id' => (int) $o['id'], 'nombre' => g_nombre_proyecto($o), 'kind' => $o['tipo'], 'year' => (int) $o['anio']];
            }
        }
        responder(['ok' => true,
            'cliente' => ['id' => (int) $p['cliente_id'], 'nombre' => $p['cliente'], 'slug' => $p['slug']],
            'proyecto' => ['id' => (int) $p['id'], 'kind' => $p['tipo'], 'year' => (int) $p['anio'], 'unit' => $p['unidad'],
                'style' => json_decode($p['estilo'] ?? ''), 'layout' => json_decode($p['pagina'] ?? '')],
            'charts' => $graficos, 'otros' => $otros, 'yo' => $u['nombre']]);
    }

    case 'otro': {
        // Gráficos y estilo de otro proyecto (solo lectura)
        $p = proyecto_o_fallar($u, (int) ($_GET['id'] ?? 0));
        $st = db()->prepare('SELECT *, TIMESTAMPDIFF(SECOND, bloqueado_en, NOW()) AS bloqueo_seg FROM g_graficos WHERE proyecto_id = ? AND eliminado IS NULL ORDER BY codigo');
        $st->execute([$p['id']]);
        responder(['ok' => true, 'style' => json_decode($p['estilo'] ?? ''),
            'charts' => array_map(fn($g) => grafico_json($g, $u), $st->fetchAll())]);
    }

    case 'estado': {
        // Bloqueos actuales de los gráficos del proyecto (para refrescar la lista)
        $p = proyecto_o_fallar($u, (int) ($_GET['id'] ?? 0));
        $st = db()->prepare('SELECT *, TIMESTAMPDIFF(SECOND, bloqueado_en, NOW()) AS bloqueo_seg FROM g_graficos WHERE proyecto_id = ? AND eliminado IS NULL');
        $st->execute([$p['id']]);
        $out = [];
        foreach ($st->fetchAll() as $g) {
            $b = bloqueo_ajeno($g, $u);
            $out[$g['id']] = $b ? ['por' => $b['nombre'], 'min' => $b['min']] : null;
        }
        responder(['ok' => true, 'bloqueos' => $out]);
    }

    case 'bloquear': {
        $g = grafico_o_fallar($u, (int) ($entrada['id'] ?? 0));
        if ($b = bloqueo_ajeno($g, $u)) {
            responder(['ok' => false, 'lockedBy' => $b['nombre'], 'lockedMin' => $b['min']]);
        }
        db()->prepare('UPDATE g_graficos SET bloqueado_por = ?, bloqueado_en = NOW(), bloqueo_token = ?, actualizado = actualizado WHERE id = ?')
            ->execute([$u['id'], substr((string) ($entrada['tab'] ?? ''), 0, 20), $g['id']]);
        responder(['ok' => true]);
    }

    case 'liberar': {
        $id = (int) ($entrada['id'] ?? $_GET['id'] ?? 0);
        // Solo libera si el bloqueo sigue siendo de esta misma pestaña
        db()->prepare('UPDATE g_graficos SET bloqueado_por = NULL, bloqueado_en = NULL, bloqueo_token = NULL, actualizado = actualizado WHERE id = ? AND bloqueado_por = ? AND bloqueo_token = ?')
            ->execute([$id, $u['id'], substr((string) ($entrada['tab'] ?? ''), 0, 20)]);
        responder(['ok' => true]);
    }

    case 'guardar_grafico': {
        $g = grafico_o_fallar($u, (int) ($entrada['id'] ?? 0));
        if ($b = bloqueo_ajeno($g, $u)) fallar("Lo está editando {$b['nombre']}. Tus cambios no se guardaron.", 409);
        $v = valores_grafico($entrada, $crudo->opts ?? null);
        guardar_version((int) $g['id'], $u);
        db()->prepare('UPDATE g_graficos SET codigo = ?, nombre = ?, tipo = ?, datos = ?, opciones = ?, hoja = ?, px = ?, py = ?, por_revisar = ?,
                       actualizado_por = ?, bloqueado_por = ?, bloqueado_en = NOW(), bloqueo_token = ? WHERE id = ?')
            ->execute([$v['codigo'], $v['nombre'], $v['tipo'], $v['datos'], $v['opciones'], $v['hoja'], $v['px'], $v['py'], $v['por_revisar'], $u['id'], $u['id'], substr((string) ($entrada['tab'] ?? ''), 0, 20), $g['id']]);
        responder(['ok' => true]);
    }

    case 'posiciones': {
        // Vista de página: hoja y posición de varios gráficos a la vez (no toma bloqueo)
        $p = proyecto_o_fallar($u, (int) ($entrada['proyecto'] ?? 0));
        $up = db()->prepare('UPDATE g_graficos SET hoja = ?, px = ?, py = ?, actualizado = actualizado WHERE id = ? AND proyecto_id = ?');
        foreach ((array) ($entrada['items'] ?? []) as $it) {
            $up->execute([(int) $it['sheet'], round((float) $it['px'], 2), round((float) $it['py'], 2), (int) $it['id'], $p['id']]);
        }
        responder(['ok' => true]);
    }

    case 'crear_graficos': {
        $p = proyecto_o_fallar($u, (int) ($entrada['proyecto'] ?? 0));
        $ids = [];
        $ins = db()->prepare('INSERT INTO g_graficos (proyecto_id, codigo, nombre, tipo, datos, opciones, hoja, px, py, por_revisar, actualizado_por)
                              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        foreach ((array) ($entrada['charts'] ?? []) as $k => $e) {
            $v = valores_grafico($e, $crudo->charts[$k]->opts ?? null);
            $ins->execute([$p['id'], $v['codigo'], $v['nombre'], $v['tipo'], $v['datos'], $v['opciones'], $v['hoja'], $v['px'], $v['py'], $v['por_revisar'], $u['id']]);
            $ids[] = (int) db()->lastInsertId();
        }
        responder(['ok' => true, 'ids' => $ids]);
    }

    case 'eliminar_grafico': {
        $g = grafico_o_fallar($u, (int) ($entrada['id'] ?? 0));
        if ($b = bloqueo_ajeno($g, $u)) fallar("Lo está editando {$b['nombre']}.", 409);
        guardar_version((int) $g['id'], $u, true);
        db()->prepare('UPDATE g_graficos SET eliminado = NOW(), bloqueado_por = NULL, actualizado_por = ? WHERE id = ?')->execute([$u['id'], $g['id']]);
        responder(['ok' => true]);
    }

    case 'guardar_proyecto': {
        // Estilo general, unidad de medida y diagramación de página del proyecto
        $p = proyecto_o_fallar($u, (int) ($entrada['proyecto'] ?? 0));
        $unidad = array_key_exists($entrada['unit'] ?? '', G_UNIDADES) ? $entrada['unit'] : $p['unidad'];
        db()->prepare('UPDATE g_proyectos SET estilo = ?, pagina = ?, unidad = ? WHERE id = ?')->execute([
            json_encode($crudo->style ?? null, JSON_UNESCAPED_UNICODE),
            json_encode($crudo->layout ?? null, JSON_UNESCAPED_UNICODE),
            $unidad, $p['id']]);
        responder(['ok' => true]);
    }

    default:
        fallar('Acción desconocida.', 404);
}
