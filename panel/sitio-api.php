<?php
// Módulo Sitio — API JSON del editor visual (portada, fichas, medios, lista y series).
// Lecturas por GET; escrituras por POST con JSON (o multipart en la subida de archivos) y CSRF en la cabecera X-CSRF.
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/sitio.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function responder($datos, int $codigo = 200): void
{
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fallar(string $mensaje, int $codigo = 400): void
{
    responder(['ok' => false, 'error' => $mensaje], $codigo);
}

$u = usuario_actual();
if (!$u) fallar('La sesión expiró. Vuelve a entrar al panel.', 401);
if (!puede('sitio', $u)) fallar('Sin acceso al módulo Sitio.', 403);
if (!empty(MODULOS['sitio']['en_desarrollo']) && $u['rol'] !== 'admin') fallar('Módulo en desarrollo.', 403);

$accion = $_GET['accion'] ?? '';
$E = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $token = $_SERVER['HTTP_X_CSRF'] ?? '';
    if (!hash_equals(csrf_token(), $token)) fallar('Solicitud no válida. Recarga la página.');
    $E = stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== false
        ? (json_decode(file_get_contents('php://input'), true) ?: [])
        : $_POST;
}
// La sesión no se necesita más: se libera para no bloquear otras solicitudes (subidas en paralelo)
session_write_close();

$pdo = db();

/* ---------- Lectura ---------- */

function bytes_ini(string $v): int
{
    $v = trim($v);
    $n = (int) $v;
    switch (strtolower(substr($v, -1))) { case 'g': $n *= 1024; case 'm': $n *= 1024; case 'k': $n *= 1024; }
    return $n;
}

function medio_json(array $m, ?int $portada = null): array
{
    $mini = s_mini($m, 600);
    $grande = s_mini($m, 1200);
    return [
        'id'      => (int) $m['id'],
        'tipo'    => $m['tipo'],
        'mini'    => $mini ? '../' . $mini : null,
        'grande'  => $grande ? '../' . $grande : null,
        'video'   => $m['tipo'] === 'video' ? '../' . s_url_medio($m) : null,
        'w'       => (int) $m['ancho'],
        'h'       => (int) $m['alto'],
        'color'   => $m['color'] ?? '',
        'galeria' => (int) $m['galeria'],
        'portada' => $portada !== null && (int) $m['id'] === $portada,
    ];
}

// Resumen de cada proyecto (todos los estados) con su imagen de portada
function proyectos_json(PDO $pdo, ?int $solo = null): array
{
    $st = $pdo->prepare("SELECT p.id, p.titulo, p.titulo_ficha, p.slug, p.anio, p.estado, p.cliente_id, p.serie_id, p.tipo_id,
            p.rubro_id, COALESCE(p.rubro_id, c.rubro_id) AS rubro_ef, p.portada_id, p.modulo, p.foco_x, p.foco_y, p.orden_lista,
            c.nombre AS cliente, (SELECT COUNT(*) FROM s_medios x WHERE x.proyecto_id = p.id) AS n_medios,
            m.id AS m_id, m.proyecto_id, m.tipo, m.archivo, m.poster, m.ancho, m.alto, m.color, m.optimizado
        FROM s_proyectos p
        JOIN s_clientes c ON c.id = p.cliente_id
        LEFT JOIN s_medios m ON m.id = p.portada_id
        " . ($solo ? 'WHERE p.id = ?' : '') . "
        ORDER BY p.anio IS NULL, p.anio DESC, p.id DESC");
    $st->execute($solo ? [$solo] : []);
    $r = [];
    foreach ($st as $f) {
        $mini = $f['m_id'] ? s_mini($f, 600) : null;
        $r[] = [
            'id' => (int) $f['id'], 'titulo' => $f['titulo'], 'tituloFicha' => $f['titulo_ficha'], 'slug' => $f['slug'],
            'anio' => $f['anio'] ? (int) $f['anio'] : null, 'estado' => $f['estado'],
            'cliente' => $f['cliente'], 'clienteId' => (int) $f['cliente_id'],
            'serie' => $f['serie_id'] ? (int) $f['serie_id'] : null,
            'tipo' => $f['tipo_id'] ? (int) $f['tipo_id'] : null,
            'rubro' => $f['rubro_id'] ? (int) $f['rubro_id'] : null,
            'rubroEf' => $f['rubro_ef'] ? (int) $f['rubro_ef'] : null,
            'modulo' => $f['modulo'], 'foco' => [(int) $f['foco_x'], (int) $f['foco_y']],
            'ol' => (int) $f['orden_lista'], 'medios' => (int) $f['n_medios'],
            'mini' => $mini ? '../' . $mini : null, 'color' => $f['color'] ?? '',
            'portada' => $f['portada_id'] ? (int) $f['portada_id'] : null,
        ];
    }
    return $r;
}

// Ventanas de la portada: el borrador si existe; si no, la publicada
function ventanas_json(PDO $pdo): array
{
    $borrador = (int) $pdo->query('SELECT COUNT(*) FROM s_ventanas WHERE borrador = 1')->fetchColumn() > 0;
    $st = $pdo->prepare('SELECT v.*, m.proyecto_id AS m_pid, m.tipo, m.archivo, m.poster, m.ancho AS m_w, m.alto AS m_h, m.optimizado
        FROM s_ventanas v LEFT JOIN s_medios m ON m.id = v.medio_id WHERE v.borrador = ? ORDER BY v.fila, v.col');
    $st->execute([$borrador ? 1 : 0]);
    $r = [];
    foreach ($st as $v) {
        $mini = null;
        if ($v['medio_id'] && $v['archivo']) {
            $mini = s_mini(['proyecto_id' => $v['m_pid'], 'tipo' => $v['tipo'], 'archivo' => $v['archivo'], 'poster' => $v['poster'],
                            'ancho' => $v['m_w'], 'optimizado' => $v['optimizado']], 600);
        }
        $r[] = ['p' => (int) $v['proyecto_id'], 'c' => (int) $v['col'], 'r' => (int) $v['fila'], 'w' => (int) $v['ancho'], 'h' => (int) $v['alto'],
                'medio' => $v['medio_id'] ? (int) $v['medio_id'] : null, 'mini' => $mini ? '../' . $mini : null,
                'foco' => $v['foco_x'] !== null ? [(int) $v['foco_x'], (int) $v['foco_y']] : null];
    }
    return ['ventanas' => $r, 'cambios' => $borrador];
}

function proyecto_o_fallar(PDO $pdo, $id): array
{
    $st = $pdo->prepare('SELECT * FROM s_proyectos WHERE id = ?');
    $st->execute([(int) $id]);
    $p = $st->fetch();
    if (!$p) fallar('El proyecto ya no existe.', 404);
    return $p;
}

function medio_o_fallar(PDO $pdo, $id): array
{
    $st = $pdo->prepare('SELECT * FROM s_medios WHERE id = ?');
    $st->execute([(int) $id]);
    $m = $st->fetch();
    if (!$m) fallar('La imagen ya no existe.', 404);
    return $m;
}

// Una serie con un solo proyecto deja de ser serie
function limpiar_serie(PDO $pdo, ?int $serie): void
{
    if (!$serie) return;
    $st = $pdo->prepare('SELECT id FROM s_proyectos WHERE serie_id = ?');
    $st->execute([$serie]);
    $ids = $st->fetchAll(PDO::FETCH_COLUMN);
    if (count($ids) <= 1) {
        $pdo->prepare('UPDATE s_proyectos SET serie_id = NULL WHERE serie_id = ?')->execute([$serie]);
        $pdo->prepare('DELETE FROM s_series WHERE id = ?')->execute([$serie]);
    }
}

// Si el proyecto no tiene portada, toma el primer medio de su galería
function asegurar_portada(PDO $pdo, int $pid): void
{
    $st = $pdo->prepare('SELECT portada_id FROM s_proyectos WHERE id = ?');
    $st->execute([$pid]);
    $actual = $st->fetchColumn();
    if ($actual) {
        $ok = $pdo->prepare('SELECT COUNT(*) FROM s_medios WHERE id = ? AND proyecto_id = ?');
        $ok->execute([$actual, $pid]);
        if ((int) $ok->fetchColumn()) return;
    }
    $st = $pdo->prepare('SELECT id FROM s_medios WHERE proyecto_id = ? ORDER BY orden, id LIMIT 1');
    $st->execute([$pid]);
    $m = $st->fetchColumn();
    $pdo->prepare('UPDATE s_proyectos SET portada_id = ? WHERE id = ?')->execute([$m ?: null, $pid]);
}

function cliente_sin_nombre(PDO $pdo): int
{
    $id = $pdo->query("SELECT id FROM s_clientes WHERE slug = 'sin-cliente'")->fetchColumn();
    if ($id) return (int) $id;
    $pdo->prepare("INSERT INTO s_clientes (nombre, slug) VALUES ('Sin cliente', 'sin-cliente')")->execute();
    return (int) $pdo->lastInsertId();
}

switch ($accion) {

case 'datos':
    $tipos = $pdo->query('SELECT id, nombre FROM s_tipos ORDER BY orden, nombre')->fetchAll();
    $rubros = $pdo->query('SELECT id, nombre FROM s_rubros ORDER BY orden, nombre')->fetchAll();
    $clientes = $pdo->query('SELECT id, nombre, rubro_id FROM s_clientes ORDER BY nombre')->fetchAll();
    $series = $pdo->query('SELECT id, cliente_id, nombre FROM s_series ORDER BY nombre')->fetchAll();
    $max = min(bytes_ini(ini_get('upload_max_filesize') ?: '2M'), bytes_ini(ini_get('post_max_size') ?: '8M'));
    responder(['ok' => true,
        'tipos' => array_map(function ($t) { return ['id' => (int) $t['id'], 'nombre' => $t['nombre']]; }, $tipos),
        'rubros' => array_map(function ($t) { return ['id' => (int) $t['id'], 'nombre' => $t['nombre']]; }, $rubros),
        'clientes' => array_map(function ($c) { return ['id' => (int) $c['id'], 'nombre' => $c['nombre'], 'rubro' => $c['rubro_id'] ? (int) $c['rubro_id'] : null]; }, $clientes),
        'series' => array_map(function ($s) { return ['id' => (int) $s['id'], 'cliente' => (int) $s['cliente_id'], 'nombre' => $s['nombre']]; }, $series),
        'proyectos' => proyectos_json($pdo),
        'maxSubida' => $max,
    ] + ventanas_json($pdo));

case 'proyecto':
    $p = proyecto_o_fallar($pdo, $_GET['id'] ?? 0);
    $st = $pdo->prepare('SELECT * FROM s_medios WHERE proyecto_id = ? ORDER BY orden, id');
    $st->execute([$p['id']]);
    $portada = $p['portada_id'] ? (int) $p['portada_id'] : null;
    $medios = array_map(function ($m) use ($portada) { return medio_json($m, $portada); }, $st->fetchAll());
    $resumen = proyectos_json($pdo, (int) $p['id'])[0];
    responder(['ok' => true, 'proyecto' => $resumen + ['texto' => $p['texto'] ?? ''], 'medios' => $medios]);

/* ---------- Proyectos ---------- */

case 'proyecto_crear':
    $titulo = trim((string) ($E['titulo'] ?? '')) ?: 'Proyecto nuevo';
    $pdo->prepare("INSERT INTO s_proyectos (cliente_id, titulo, slug, estado) VALUES (?, ?, ?, 'borrador')")
        ->execute([cliente_sin_nombre($pdo), mb_substr($titulo, 0, 200), s_slug_unico($pdo, $titulo)]);
    $id = (int) $pdo->lastInsertId();
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, $id)[0]]);

case 'proyecto_guardar':
    $p = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    $c = $E['campos'] ?? [];
    $set = [];
    $val = [];
    $extra = [];
    if (array_key_exists('titulo', $c)) {
        $t = trim((string) $c['titulo']);
        if ($t === '') fallar('El título no puede quedar vacío.');
        $set[] = 'titulo = ?'; $val[] = mb_substr($t, 0, 200);
        // Mientras no se haya publicado y la dirección siga siendo la que salió del título, la dirección sigue al título
        if (!array_key_exists('slug', $c) && $p['estado'] !== 'publicado'
            && preg_match('/^' . preg_quote(s_slug($p['titulo']), '/') . '(-\d+)?$/', $p['slug'])) {
            $set[] = 'slug = ?'; $val[] = s_slug_unico($pdo, $t, (int) $p['id']);
        }
    }
    if (array_key_exists('tituloFicha', $c)) { $set[] = 'titulo_ficha = ?'; $val[] = mb_substr(trim(preg_replace('/\s+/u', ' ', (string) $c['tituloFicha'])), 0, 255); }
    if (array_key_exists('texto', $c)) { [, $html] = s_limpiar_html((string) $c['texto'], false); $set[] = 'texto = ?'; $val[] = $html; $extra['texto'] = $html; }
    if (array_key_exists('anio', $c)) {
        $a = (int) $c['anio'];
        $set[] = 'anio = ?'; $val[] = ($a >= 1900 && $a <= 2100) ? $a : null;
    }
    foreach (['tipo' => 'tipo_id', 'rubro' => 'rubro_id'] as $k => $col) {
        if (array_key_exists($k, $c)) { $set[] = "$col = ?"; $val[] = $c[$k] ? (int) $c[$k] : null; }
    }
    if (array_key_exists('cliente', $c)) {
        // Cliente existente (id) o nuevo (nombre)
        if (is_numeric($c['cliente'])) {
            $cid = (int) $c['cliente'];
        } else {
            $nombre = trim((string) $c['cliente']);
            if ($nombre === '') fallar('Escribe el nombre del cliente.');
            $st = $pdo->prepare('SELECT id FROM s_clientes WHERE nombre = ?');
            $st->execute([$nombre]);
            $cid = (int) $st->fetchColumn();
            if (!$cid) {
                $slug = s_slug($nombre); $base = $slug;
                $chk = $pdo->prepare('SELECT COUNT(*) FROM s_clientes WHERE slug = ?');
                for ($n = 2; ; $n++) { $chk->execute([$slug]); if (!(int) $chk->fetchColumn()) break; $slug = $base . '-' . $n; }
                $pdo->prepare('INSERT INTO s_clientes (nombre, slug) VALUES (?, ?)')->execute([mb_substr($nombre, 0, 160), $slug]);
                $cid = (int) $pdo->lastInsertId();
                $extra['clienteNuevo'] = ['id' => $cid, 'nombre' => $nombre, 'rubro' => null];
            }
        }
        $set[] = 'cliente_id = ?'; $val[] = $cid;
    }
    if (array_key_exists('slug', $c)) {
        $s = s_slug((string) $c['slug']);
        $st = $pdo->prepare('SELECT COUNT(*) FROM s_proyectos WHERE slug = ? AND id <> ?');
        $st->execute([$s, $p['id']]);
        if ((int) $st->fetchColumn()) fallar('Ya hay otro proyecto con la dirección «' . $s . '».');
        $set[] = 'slug = ?'; $val[] = $s;
    }
    if (array_key_exists('modulo', $c)) {
        if (!in_array($c['modulo'], ['1x1', '2x1', '2x2'], true)) fallar('Tamaño de ventana no válido.');
        $set[] = 'modulo = ?'; $val[] = $c['modulo'];
    }
    if (array_key_exists('estado', $c)) {
        if (!in_array($c['estado'], ['borrador', 'publicado', 'oculto'], true)) fallar('Estado no válido.');
        if ($c['estado'] === 'publicado') {
            $n = $pdo->prepare('SELECT COUNT(*) FROM s_medios WHERE proyecto_id = ?');
            $n->execute([$p['id']]);
            if (!(int) $n->fetchColumn()) fallar('Agrega al menos una imagen antes de publicar.');
        }
        $set[] = 'estado = ?'; $val[] = $c['estado'];
    }
    if (!$set) fallar('Nada que guardar.');
    $val[] = $p['id'];
    $pdo->prepare('UPDATE s_proyectos SET ' . implode(', ', $set) . ' WHERE id = ?')->execute($val);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, (int) $p['id'])[0]] + $extra);

case 'proyecto_eliminar':
    $p = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    $pdo->prepare('DELETE FROM s_proyectos WHERE id = ?')->execute([$p['id']]);
    s_borrar_archivos((int) $p['id']);
    limpiar_serie($pdo, $p['serie_id'] ? (int) $p['serie_id'] : null);
    responder(['ok' => true]);

/* ---------- Medios ---------- */

case 'medio_subir':
    $p = proyecto_o_fallar($pdo, $E['proyecto'] ?? 0);
    $f = $_FILES['archivo'] ?? null;
    if (!$f || $f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE) fallar('El archivo supera el máximo que acepta el servidor.');
    if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) fallar('No se pudo recibir el archivo.');
    $pid = (int) $p['id'];
    $dir = S_SUBIDAS . '/' . $pid;
    s_proteger_subidas();
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    $orden = $pdo->prepare('SELECT COALESCE(MAX(orden), 0) + 1 FROM s_medios WHERE proyecto_id = ?');
    $orden->execute([$pid]);
    $n = (int) $orden->fetchColumn();
    $base = sprintf('%03d', $n) . '-' . substr(s_slug(pathinfo((string) $f['name'], PATHINFO_FILENAME)), 0, 40) . '-' . substr(bin2hex(random_bytes(3)), 0, 4);
    $tipo_real = function_exists('mime_content_type') ? (string) @mime_content_type($f['tmp_name']) : '';
    if (strpos($tipo_real, 'video/') === 0 || preg_match('/\.(mp4|m4v)$/i', (string) $f['name'])) {
        if ($tipo_real && !in_array($tipo_real, ['video/mp4', 'video/x-m4v', 'application/octet-stream'], true)) fallar('Los videos deben venir en MP4.');
        $arch = $base . '.mp4';
        move_uploaded_file($f['tmp_name'], $dir . '/' . $arch);
        $tipo = 'video'; $w = 0; $h = 0;
    } else {
        $g = s_guardar_imagen($f['tmp_name'], $dir, $base);
        if (!$g) fallar('Formato no admitido: usa JPG, PNG, WebP, GIF o MP4.');
        [$arch, $w, $h] = $g;
        $tipo = 'imagen';
    }
    $pdo->prepare('INSERT INTO s_medios (proyecto_id, tipo, archivo, ancho, alto, orden, origen) VALUES (?, ?, ?, ?, ?, ?, ?)')
        ->execute([$pid, $tipo, $arch, $w, $h, $n, mb_substr((string) $f['name'], 0, 500)]);
    $mid = (int) $pdo->lastInsertId();
    $st = $pdo->prepare('SELECT * FROM s_medios WHERE id = ?');
    $st->execute([$mid]);
    $aviso = s_optimizar_medio($pdo, $st->fetch());
    asegurar_portada($pdo, $pid);
    $st->execute([$mid]);
    $m = $st->fetch();
    $portada = (int) $pdo->query('SELECT portada_id FROM s_proyectos WHERE id = ' . $pid)->fetchColumn();
    responder(['ok' => true, 'medio' => medio_json($m, $portada), 'aviso' => $aviso, 'proyecto' => proyectos_json($pdo, $pid)[0]]);

case 'medios_orden':
    $p = proyecto_o_fallar($pdo, $E['proyecto'] ?? 0);
    $st = $pdo->prepare('UPDATE s_medios SET orden = ? WHERE id = ? AND proyecto_id = ?');
    foreach (array_values((array) ($E['ids'] ?? [])) as $i => $id) $st->execute([$i + 1, (int) $id, $p['id']]);
    responder(['ok' => true]);

case 'medio_borrar':
    $m = medio_o_fallar($pdo, $E['id'] ?? 0);
    $pdo->prepare('DELETE FROM s_medios WHERE id = ?')->execute([$m['id']]);
    s_borrar_medio_archivos($m);
    asegurar_portada($pdo, (int) $m['proyecto_id']);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, (int) $m['proyecto_id'])[0]]);

case 'medio_portada':
    $m = medio_o_fallar($pdo, $E['id'] ?? 0);
    $fx = max(0, min(100, (int) ($E['foco'][0] ?? 50)));
    $fy = max(0, min(100, (int) ($E['foco'][1] ?? 50)));
    $pdo->prepare('UPDATE s_proyectos SET portada_id = ?, foco_x = ?, foco_y = ? WHERE id = ?')->execute([$m['id'], $fx, $fy, $m['proyecto_id']]);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, (int) $m['proyecto_id'])[0]]);

case 'medio_galeria':
    $m = medio_o_fallar($pdo, $E['id'] ?? 0);
    $pdo->prepare('UPDATE s_medios SET galeria = ? WHERE id = ?')->execute([empty($E['galeria']) ? 0 : 1, $m['id']]);
    responder(['ok' => true]);

/* ---------- Portada ---------- */

case 'portada_guardar':
    $vs = (array) ($E['ventanas'] ?? []);
    $ocupado = [];
    $filas = [];
    foreach ($vs as $v) {
        $c = (int) ($v['c'] ?? 0); $r = (int) ($v['r'] ?? 0); $w = (int) ($v['w'] ?? 1); $h = (int) ($v['h'] ?? 1);
        if (!in_array("{$w}x{$h}", ['1x1', '2x1', '2x2'], true) || $c < 1 || $r < 1 || $c + $w - 1 > 4 || $r + $h - 1 > 6) fallar('Ventana fuera de la grilla.');
        for ($i = $c; $i < $c + $w; $i++) for ($j = $r; $j < $r + $h; $j++) {
            if (isset($ocupado["$i,$j"])) fallar('Dos ventanas ocupan la misma celda.');
            $ocupado["$i,$j"] = 1;
        }
        $filas[] = [(int) $v['p'], !empty($v['medio']) ? (int) $v['medio'] : null, $c, $r, $w, $h,
                    isset($v['foco'][0]) ? (int) $v['foco'][0] : null, isset($v['foco'][1]) ? (int) $v['foco'][1] : null];
    }
    $pdo->beginTransaction();
    $pdo->exec('DELETE FROM s_ventanas WHERE borrador = 1');
    $ins = $pdo->prepare('INSERT INTO s_ventanas (proyecto_id, medio_id, col, fila, ancho, alto, foco_x, foco_y, borrador) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)');
    foreach ($filas as $f) $ins->execute($f);
    $pdo->commit();
    responder(['ok' => true]);

case 'portada_publicar':
    if ((int) $pdo->query('SELECT COUNT(*) FROM s_ventanas WHERE borrador = 1')->fetchColumn()) {
        $pdo->beginTransaction();
        $pdo->exec('DELETE FROM s_ventanas WHERE borrador = 0');
        $pdo->exec('UPDATE s_ventanas SET borrador = 0');
        $pdo->commit();
    }
    responder(['ok' => true] + ventanas_json($pdo));

case 'portada_descartar':
    $pdo->exec('DELETE FROM s_ventanas WHERE borrador = 1');
    responder(['ok' => true] + ventanas_json($pdo));

/* ---------- Lista y series ---------- */

case 'lista_orden':
    $st = $pdo->prepare('UPDATE s_proyectos SET orden_lista = ? WHERE id = ?');
    $pdo->beginTransaction();
    foreach (array_values((array) ($E['filas'] ?? [])) as $i => $ids) {
        foreach ((array) $ids as $id) $st->execute([$i + 1, (int) $id]);
    }
    $pdo->commit();
    responder(['ok' => true]);

case 'serie_unir':
    $p = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    $d = proyecto_o_fallar($pdo, $E['destino'] ?? 0);
    if ((int) $p['id'] === (int) $d['id']) fallar('Es el mismo proyecto.');
    $serie = $d['serie_id'] ? (int) $d['serie_id'] : 0;
    if (!$serie) {
        $pdo->prepare('INSERT INTO s_series (cliente_id, nombre) VALUES (?, ?)')->execute([$d['cliente_id'], $d['titulo']]);
        $serie = (int) $pdo->lastInsertId();
        $pdo->prepare('UPDATE s_proyectos SET serie_id = ? WHERE id = ?')->execute([$serie, $d['id']]);
    }
    $anterior = $p['serie_id'] ? (int) $p['serie_id'] : null;
    $pdo->prepare('UPDATE s_proyectos SET serie_id = ?, orden_lista = ? WHERE id = ?')->execute([$serie, $d['orden_lista'], $p['id']]);
    if ($anterior !== $serie) limpiar_serie($pdo, $anterior);
    responder(['ok' => true, 'proyectos' => proyectos_json($pdo)]);

case 'serie_separar':
    $p = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    $pdo->prepare('UPDATE s_proyectos SET serie_id = NULL WHERE id = ?')->execute([$p['id']]);
    limpiar_serie($pdo, $p['serie_id'] ? (int) $p['serie_id'] : null);
    responder(['ok' => true, 'proyectos' => proyectos_json($pdo)]);

default:
    fallar('Acción desconocida.', 404);
}
