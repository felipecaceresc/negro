<?php
// Módulo Sitio — API JSON del editor visual (portada, fichas, medios, lista, series y páginas).
// Lecturas por GET; escrituras por POST con JSON (o multipart en la subida de archivos) y CSRF en la cabecera X-CSRF.
// Nada de lo que se edita llega al sitio sin «Publicar»: cada proyecto y cada página guardan sus cambios en
// borrador (columna `borrador`, JSON); la portada (ventanas con borrador = 1, bajada y orden del menú) y la lista
// (orden y series) en sus propios borradores. Los archivos subidos quedan pendientes (s_medios.pendiente) hasta publicar.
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
// Publicar (o sacar algo del sitio) es de administrador y socios; el editor deja sus cambios en borrador
$PUBLICA = acceso_total($u);
$SOLO_SOCIOS = ['proyecto_publicar', 'proyecto_visibilidad', 'portada_publicar', 'lista_publicar', 'listas_guardar',
                'pagina_publicar', 'pagina_visibilidad', 'pagina_borrador'];
if (in_array($accion, $SOLO_SOCIOS, true) && !$PUBLICA) fallar('Solo los socios pueden publicar. Tus cambios quedan guardados en borrador.', 403);
// La sesión no se necesita más: se libera para no bloquear otras solicitudes
session_write_close();

$pdo = db();

/* ---------- Utilidades ---------- */

function bytes_ini(string $v): int
{
    $v = trim($v);
    $n = (int) $v;
    switch (strtolower(substr($v, -1))) { case 'g': $n *= 1024; case 'm': $n *= 1024; case 'k': $n *= 1024; }
    return $n;
}

function json_o_vacio(?string $j): array
{
    $d = $j ? json_decode($j, true) : null;
    return is_array($d) ? $d : [];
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

function pagina_o_fallar(PDO $pdo, $id): array
{
    $st = $pdo->prepare('SELECT * FROM s_paginas WHERE id = ?');
    $st->execute([(int) $id]);
    $p = $st->fetch();
    if (!$p) fallar('La página ya no existe.', 404);
    return $p;
}

function guardar_borrador(PDO $pdo, string $tabla, int $id, array $b): void
{
    $pdo->prepare("UPDATE $tabla SET borrador = ? WHERE id = ?")
        ->execute([$b ? json_encode($b, JSON_UNESCAPED_UNICODE) : null, $id]);
}

function cliente_sin_nombre(PDO $pdo): int
{
    $id = $pdo->query("SELECT id FROM s_clientes WHERE slug = 'sin-cliente'")->fetchColumn();
    if ($id) return (int) $id;
    $pdo->prepare("INSERT INTO s_clientes (nombre, slug) VALUES ('Sin cliente', 'sin-cliente')")->execute();
    return (int) $pdo->lastInsertId();
}

/* ---------- Proyectos: estado efectivo (publicado + borrador) ---------- */

// Claves del borrador ↔ columnas del proyecto
const CAMPOS_P = ['titulo' => 'titulo', 'tituloFicha' => 'titulo_ficha', 'texto' => 'texto', 'anio' => 'anio', 'tipo' => 'tipo_id',
                  'rubro' => 'rubro_id', 'cliente' => 'cliente_id', 'slug' => 'slug', 'modulo' => 'modulo'];

// Aplica el borrador a la fila: devuelve el proyecto tal como se ve en el editor
function proyecto_efectivo(array $p): array
{
    $b = json_o_vacio($p['borrador'] ?? null);
    foreach ($b['campos'] ?? [] as $k => $v) if (isset(CAMPOS_P[$k])) $p[CAMPOS_P[$k]] = $v;
    if (array_key_exists('portada', $b)) $p['portada_id'] = $b['portada'];
    if (isset($b['foco'])) { $p['foco_x'] = $b['foco'][0]; $p['foco_y'] = $b['foco'][1]; }
    $p['_b'] = $b;
    return $p;
}

// Medios en el orden del borrador, sin los marcados para borrar, con galería y columnas del borrador
function medios_efectivos(PDO $pdo, array $pe): array
{
    $b = $pe['_b'];
    $st = $pdo->prepare('SELECT * FROM s_medios WHERE proyecto_id = ? ORDER BY orden, id');
    $st->execute([$pe['id']]);
    $todos = [];
    foreach ($st as $m) $todos[(int) $m['id']] = $m;
    foreach ($b['borrados'] ?? [] as $id) unset($todos[(int) $id]);
    $r = [];
    foreach ($b['orden'] ?? [] as $id) if (isset($todos[(int) $id])) { $r[] = $todos[(int) $id]; unset($todos[(int) $id]); }
    foreach ($todos as $m) $r[] = $m;
    foreach ($r as &$m) {
        $id = (string) $m['id'];
        if (isset($b['galeria'][$id])) $m['galeria'] = (int) $b['galeria'][$id];
        if (isset($b['cols'][$id])) $m['cols'] = (int) $b['cols'][$id];
    }
    unset($m);
    return $r;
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
        'cols'    => max(1, min(3, (int) ($m['cols'] ?? 3))),
        'nuevo'   => (int) ($m['pendiente'] ?? 0),
        'portada' => $portada !== null && (int) $m['id'] === $portada,
    ];
}

// Borrador de la lista (orden de filas y series), común a todo el sitio
function lista_borrador(PDO $pdo): array
{
    $b = s_ajuste($pdo, 'sitio_lista_b', []);
    return is_array($b) ? $b : [];
}

// Resumen de cada proyecto (todos los estados), tal como se ve en el editor
function proyectos_json(PDO $pdo, ?int $solo = null): array
{
    $clientes = [];
    foreach ($pdo->query('SELECT id, nombre, rubro_id FROM s_clientes') as $c) $clientes[(int) $c['id']] = $c;
    $lista = lista_borrador($pdo);
    $olB = [];
    foreach ($lista['orden'] ?? [] as $i => $ids) foreach ((array) $ids as $id) $olB[(int) $id] = $i + 1;
    $st = $pdo->prepare('SELECT p.*, (SELECT COUNT(*) FROM s_medios x WHERE x.proyecto_id = p.id AND x.pendiente = 1) AS n_pend
        FROM s_proyectos p ' . ($solo ? 'WHERE p.id = ?' : '') . ' ORDER BY p.anio IS NULL, p.anio DESC, p.id DESC');
    $st->execute($solo ? [$solo] : []);
    $medio = $pdo->prepare('SELECT * FROM s_medios WHERE id = ?');
    $r = [];
    foreach ($st->fetchAll() as $f) {
        $e = proyecto_efectivo($f);
        $cli = $clientes[(int) $e['cliente_id']] ?? null;
        $m = null;
        if ($e['portada_id']) { $medio->execute([$e['portada_id']]); $m = $medio->fetch() ?: null; }
        $mini = $m ? s_mini($m, 600) : null;
        $k = (string) $f['id'];
        $serie = array_key_exists($k, $lista['serie'] ?? []) ? (int) $lista['serie'][$k] : (int) $f['serie_id'];
        $rubro = $e['rubro_id'] ?: ($cli['rubro_id'] ?? null);
        $r[] = [
            'id' => (int) $f['id'], 'titulo' => $e['titulo'], 'tituloFicha' => $e['titulo_ficha'], 'slug' => $e['slug'],
            'anio' => $e['anio'] ? (int) $e['anio'] : null, 'estado' => $f['estado'],
            'cliente' => $cli['nombre'] ?? '', 'clienteId' => (int) $e['cliente_id'],
            'serie' => $serie ?: null,
            'tipo' => $e['tipo_id'] ? (int) $e['tipo_id'] : null,
            'rubro' => $e['rubro_id'] ? (int) $e['rubro_id'] : null,
            'rubroEf' => $rubro ? (int) $rubro : null,
            'modulo' => $e['modulo'], 'foco' => [(int) $e['foco_x'], (int) $e['foco_y']],
            'ol' => $olB[(int) $f['id']] ?? (int) $f['orden_lista'],
            'mini' => $mini ? '../' . $mini : null, 'color' => $m['color'] ?? '',
            'portada' => $e['portada_id'] ? (int) $e['portada_id'] : null,
            'cambios' => !empty($e['_b']) || (int) $f['n_pend'] > 0,
        ];
    }
    return $r;
}

/* ---------- Portada: ventanas, bajada y menú ---------- */

function portada_json(PDO $pdo): array
{
    $hayVen = (int) $pdo->query('SELECT COUNT(*) FROM s_ventanas WHERE borrador = 1')->fetchColumn() > 0;
    $st = $pdo->prepare('SELECT v.*, m.proyecto_id AS m_pid, m.tipo, m.archivo, m.poster, m.ancho AS m_w, m.alto AS m_h, m.optimizado
        FROM s_ventanas v LEFT JOIN s_medios m ON m.id = v.medio_id WHERE v.borrador = ? ORDER BY v.fila, v.col');
    $st->execute([$hayVen ? 1 : 0]);
    $ven = [];
    foreach ($st as $v) {
        $mini = null;
        if ($v['medio_id'] && $v['archivo']) {
            $mini = s_mini(['proyecto_id' => $v['m_pid'], 'tipo' => $v['tipo'], 'archivo' => $v['archivo'], 'poster' => $v['poster'],
                            'ancho' => $v['m_w'], 'optimizado' => $v['optimizado']], 600);
        }
        $ven[] = ['p' => (int) $v['proyecto_id'], 'c' => (int) $v['col'], 'r' => (int) $v['fila'], 'w' => (int) $v['ancho'], 'h' => (int) $v['alto'],
                  'medio' => $v['medio_id'] ? (int) $v['medio_id'] : null, 'mini' => $mini ? '../' . $mini : null,
                  'foco' => $v['foco_x'] !== null ? [(int) $v['foco_x'], (int) $v['foco_y']] : null];
    }
    $bajadaB = s_ajuste($pdo, 'sitio_bajada_b');
    $menuB = s_ajuste($pdo, 'sitio_menu_b');
    $pieB = s_ajuste($pdo, 'sitio_pie_b');
    $logoB = s_ajuste($pdo, 'sitio_logo_b');
    $colsB = s_ajuste($pdo, 'sitio_bajada_cols_b');
    $logo = s_logo($pdo, is_array($logoB) ? $logoB : false);
    return [
        'logo' => '../' . $logo['src'],
        'logo_propio' => $logo['src'] !== S_LOGO_ORIGINAL['src'],
        'bajada_cols' => is_array($colsB) ? ($colsB['cols'] ?? null) : s_bajada_cols($pdo),
        'ventanas' => $ven,
        'bajada' => is_string($bajadaB) ? $bajadaB : s_bajada($pdo),
        'paginas' => paginas_json($pdo, is_array($menuB) ? $menuB : null),
        'contacto' => contacto_pos($pdo, is_array($menuB) ? $menuB : null),
        'pie' => is_array($pieB) ? $pieB : s_pie($pdo),
        'cambios' => $hayVen || is_string($bajadaB) || is_array($menuB) || is_array($pieB) || is_array($logoB) || is_array($colsB),
    ];
}

// Imágenes de una página para el editor: id → miniatura y proporción
function pag_medios_json(PDO $pdo, int $pid): array
{
    $st = $pdo->prepare('SELECT * FROM s_pag_medios WHERE pagina_id = ?');
    $st->execute([$pid]);
    $r = [];
    foreach ($st as $m) {
        $mini = s_mini($m, 1200);
        $r[(string) $m['id']] = ['mini' => $mini ? '../' . $mini : null, 'w' => (int) $m['ancho'], 'h' => (int) $m['alto'], 'color' => $m['color']];
    }
    return $r;
}

// Borra las imágenes de una página que no usan ni lo publicado ni el borrador
function limpiar_pag_medios(PDO $pdo, int $pid): void
{
    $st = $pdo->prepare('SELECT bloques, texto, borrador FROM s_paginas WHERE id = ?');
    $st->execute([$pid]);
    $f = $st->fetch();
    if (!$f) return;
    $b = json_o_vacio($f['borrador']);
    $usa = s_bloques_medios(s_pagina_bloques($f['bloques'], $f['texto']));
    if (isset($b['bloques'])) $usa = array_merge($usa, s_bloques_medios($b['bloques']));
    $st = $pdo->prepare('SELECT * FROM s_pag_medios WHERE pagina_id = ?');
    $st->execute([$pid]);
    foreach ($st->fetchAll() as $m) {
        if (in_array((int) $m['id'], $usa, true)) continue;
        // Recién subidas (menos de 1 hora) se conservan: pueden estar esperando el guardado del borrador
        if (strtotime($m['creado']) > time() - 3600) continue;
        s_borrar_medio_archivos($m);
        $pdo->prepare('DELETE FROM s_pag_medios WHERE id = ?')->execute([$m['id']]);
    }
}

// Borra los logos subidos que ya no usa ni el sitio ni el borrador
function limpiar_logos(PDO $pdo): void
{
    $dir = S_SUBIDAS . '/logo';
    if (!is_dir($dir)) return;
    $usa = [];
    foreach (['sitio_logo', 'sitio_logo_b'] as $k) { $v = s_ajuste($pdo, $k); if (is_array($v) && !empty($v['archivo'])) $usa[] = basename($v['archivo']); }
    foreach (glob($dir . '/logo-*') ?: [] as $f) if (!in_array(basename($f), $usa, true)) @unlink($f);
}

// Posición de Contacto entre las páginas del editor (cuántas páginas van antes). En el borrador del menú es el id 0.
function contacto_pos(PDO $pdo, ?array $orden): int
{
    $ids = array_map('intval', $pdo->query('SELECT id FROM s_paginas ORDER BY orden, id')->fetchAll(PDO::FETCH_COLUMN));
    if ($orden !== null && in_array(0, array_map('intval', $orden), true)) {
        $antes = array_slice(array_map('intval', $orden), 0, array_search(0, array_map('intval', $orden), true));
        return count(array_intersect($antes, $ids));
    }
    $u = s_contacto_umbral($pdo);
    if ($u === null) return count($ids);
    return (int) $pdo->query('SELECT COUNT(*) FROM s_paginas WHERE orden <= ' . $u)->fetchColumn();
}

// Páginas tal como se ven en el editor, en el orden del menú (el del borrador si existe)
function paginas_json(PDO $pdo, ?array $orden): array
{
    $r = [];
    foreach ($pdo->query('SELECT * FROM s_paginas ORDER BY orden, id') as $f) {
        $b = json_o_vacio($f['borrador']);
        $r[] = ['id' => (int) $f['id'], 'titulo' => $b['titulo'] ?? $f['titulo'], 'slug' => $b['slug'] ?? $f['slug'],
                'enlace' => $b['enlace'] ?? ($f['enlace'] ?? ''), 'estado' => $f['estado'], 'cambios' => !empty($b)];
    }
    if ($orden) {
        $pos = array_flip(array_map('intval', $orden));
        usort($r, function ($a, $b) use ($pos) { return ($pos[$a['id']] ?? 9999) <=> ($pos[$b['id']] ?? 9999); });
    }
    return $r;
}

/* ---------- Lista ---------- */

// Una serie con un solo proyecto (o ninguno) deja de existir, salvo las que usa el borrador de la lista
function limpiar_series(PDO $pdo): void
{
    $proteger = array_map('intval', array_values(lista_borrador($pdo)['serie'] ?? []));
    foreach ($pdo->query('SELECT s.id, (SELECT COUNT(*) FROM s_proyectos p WHERE p.serie_id = s.id) AS n FROM s_series s')->fetchAll() as $s) {
        if ((int) $s['n'] <= 1 && !in_array((int) $s['id'], $proteger, true)) {
            $pdo->prepare('UPDATE s_proyectos SET serie_id = NULL WHERE serie_id = ?')->execute([$s['id']]);
            $pdo->prepare('DELETE FROM s_series WHERE id = ?')->execute([$s['id']]);
        }
    }
}

function slug_libre_proyecto(PDO $pdo, string $s, int $id): bool
{
    $st = $pdo->prepare('SELECT COUNT(*) FROM s_proyectos WHERE slug = ? AND id <> ?');
    $st->execute([$s, $id]);
    return !(int) $st->fetchColumn();
}

function slug_pagina_unico(PDO $pdo, string $texto, int $excluir): string
{
    $base = s_slug($texto);
    if (in_array($base, ['proyectos', 'panel', 'sitio', 'subidas'], true)) $base .= '-pagina';
    $slug = $base;
    $st = $pdo->prepare('SELECT COUNT(*) FROM s_paginas WHERE slug = ? AND id <> ?');
    for ($n = 2; ; $n++) {
        $st->execute([$slug, $excluir]);
        if (!(int) $st->fetchColumn()) return $slug;
        $slug = $base . '-' . $n;
    }
}

// Tipos, rubros y clientes con la cantidad de proyectos que los usan (publicados o en borrador)
function listas_json(PDO $pdo): array
{
    $n = ['tipos' => [], 'rubros' => [], 'clientes' => []];
    $rubroCli = [];
    foreach ($pdo->query('SELECT id, rubro_id FROM s_clientes') as $c) $rubroCli[(int) $c['id']] = (int) $c['rubro_id'];
    foreach ($pdo->query('SELECT * FROM s_proyectos')->fetchAll() as $f) {
        $e = proyecto_efectivo($f);
        $usa = ['tipos' => [(int) $f['tipo_id'], (int) $e['tipo_id']], 'clientes' => [(int) $f['cliente_id'], (int) $e['cliente_id']],
                'rubros' => [(int) $f['rubro_id'], (int) $e['rubro_id']]];
        foreach ($usa as $k => $ids) foreach (array_unique(array_filter($ids)) as $id) $n[$k][$id] = ($n[$k][$id] ?? 0) + 1;
    }
    foreach ($rubroCli as $cid => $rid) if ($rid) $n['rubros'][$rid] = ($n['rubros'][$rid] ?? 0) + 1;
    $map = function ($rows, $k) use ($n) {
        return array_map(function ($r) use ($n, $k) {
            $x = ['id' => (int) $r['id'], 'nombre' => $r['nombre'], 'n' => $n[$k][(int) $r['id']] ?? 0];
            if (isset($r['rubro_id'])) $x['rubro'] = $r['rubro_id'] ? (int) $r['rubro_id'] : null;
            if (isset($r['slug']) && $r['slug'] === 'sin-cliente') $x['fijo'] = true;
            return $x;
        }, $rows);
    };
    return [
        'tipos' => $map($pdo->query('SELECT id, nombre FROM s_tipos ORDER BY orden, nombre')->fetchAll(), 'tipos'),
        'rubros' => $map($pdo->query('SELECT id, nombre FROM s_rubros ORDER BY orden, nombre')->fetchAll(), 'rubros'),
        'clientes' => $map($pdo->query('SELECT id, nombre, slug, rubro_id FROM s_clientes ORDER BY nombre')->fetchAll(), 'clientes'),
    ];
}

function slug_lista(PDO $pdo, string $tabla, string $nombre): string
{
    $base = s_slug($nombre);
    $slug = $base;
    $st = $pdo->prepare("SELECT COUNT(*) FROM $tabla WHERE slug = ?");
    for ($n = 2; ; $n++) { $st->execute([$slug]); if (!(int) $st->fetchColumn()) return $slug; $slug = $base . '-' . $n; }
}

// En los borradores de los proyectos, cambia una referencia (tipo, rubro o cliente) de un id a otro
function reemplazar_en_borradores(PDO $pdo, string $campo, int $de, int $a): void
{
    foreach ($pdo->query('SELECT id, borrador FROM s_proyectos WHERE borrador IS NOT NULL')->fetchAll() as $f) {
        $b = json_o_vacio($f['borrador']);
        if (isset($b['campos'][$campo]) && (int) $b['campos'][$campo] === $de) {
            $b['campos'][$campo] = $a;
            guardar_borrador($pdo, 's_proyectos', (int) $f['id'], $b);
        }
    }
}

switch ($accion) {

case 'datos':
    $tipos = $pdo->query('SELECT id, nombre FROM s_tipos ORDER BY orden, nombre')->fetchAll();
    $rubros = $pdo->query('SELECT id, nombre FROM s_rubros ORDER BY orden, nombre')->fetchAll();
    $clientes = $pdo->query('SELECT id, nombre, rubro_id FROM s_clientes ORDER BY nombre')->fetchAll();
    $max = min(bytes_ini(ini_get('upload_max_filesize') ?: '2M'), bytes_ini(ini_get('post_max_size') ?: '8M'));
    responder(['ok' => true,
        'tipos' => array_map(function ($t) { return ['id' => (int) $t['id'], 'nombre' => $t['nombre']]; }, $tipos),
        'rubros' => array_map(function ($t) { return ['id' => (int) $t['id'], 'nombre' => $t['nombre']]; }, $rubros),
        'clientes' => array_map(function ($c) { return ['id' => (int) $c['id'], 'nombre' => $c['nombre'], 'rubro' => $c['rubro_id'] ? (int) $c['rubro_id'] : null]; }, $clientes),
        'proyectos' => proyectos_json($pdo),
        'listaCambios' => (bool) lista_borrador($pdo),
        'maxSubida' => $max,
        'publica' => $PUBLICA,
    ] + portada_json($pdo));

/* ---------- Proyectos ---------- */

case 'proyecto':
    $p = proyecto_efectivo(proyecto_o_fallar($pdo, $_GET['id'] ?? 0));
    $portada = $p['portada_id'] ? (int) $p['portada_id'] : null;
    $medios = array_map(function ($m) use ($portada) { return medio_json($m, $portada); }, medios_efectivos($pdo, $p));
    $resumen = proyectos_json($pdo, (int) $p['id'])[0];
    responder(['ok' => true, 'proyecto' => $resumen + ['texto' => $p['texto'] ?? ''], 'medios' => $medios]);

case 'proyecto_crear':
    $titulo = trim((string) ($E['titulo'] ?? '')) ?: 'Proyecto nuevo';
    $pdo->prepare("INSERT INTO s_proyectos (cliente_id, titulo, slug, estado) VALUES (?, ?, ?, 'borrador')")
        ->execute([cliente_sin_nombre($pdo), mb_substr($titulo, 0, 200), s_slug_unico($pdo, $titulo)]);
    $id = (int) $pdo->lastInsertId();
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, $id)[0]]);

case 'proyecto_guardar':
    $f = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    $p = proyecto_efectivo($f);
    $b = $p['_b'];
    $c = $E['campos'] ?? [];
    $nuevo = [];
    $extra = [];
    if (array_key_exists('titulo', $c)) {
        $t = trim((string) $c['titulo']);
        if ($t === '') fallar('El título no puede quedar vacío.');
        $nuevo['titulo'] = mb_substr($t, 0, 200);
        // Mientras nunca se haya publicado y la dirección siga siendo la que salió del título, la dirección sigue al título
        if (!array_key_exists('slug', $c) && $f['estado'] === 'borrador'
            && preg_match('/^' . preg_quote(s_slug($p['titulo']), '/') . '(-\d+)?$/', $p['slug'])) {
            $nuevo['slug'] = s_slug_unico($pdo, $t, (int) $f['id']);
        }
    }
    if (array_key_exists('tituloFicha', $c)) $nuevo['tituloFicha'] = mb_substr(trim(preg_replace('/\s+/u', ' ', (string) $c['tituloFicha'])), 0, 255);
    if (array_key_exists('texto', $c)) { [, $html] = s_limpiar_html((string) $c['texto'], false); $nuevo['texto'] = $html; $extra['texto'] = $html; }
    if (array_key_exists('anio', $c)) { $a = (int) $c['anio']; $nuevo['anio'] = ($a >= 1900 && $a <= 2100) ? $a : null; }
    foreach (['tipo', 'rubro'] as $k) if (array_key_exists($k, $c)) $nuevo[$k] = $c[$k] ? (int) $c[$k] : null;
    if (array_key_exists('cliente', $c)) {
        // Cliente existente (id) o nuevo (nombre). El cliente nuevo se crea de inmediato; no se ve en el sitio
        // hasta que un proyecto publicado lo use.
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
        $nuevo['cliente'] = $cid;
    }
    if (array_key_exists('slug', $c)) {
        $s = s_slug((string) $c['slug']);
        if (!slug_libre_proyecto($pdo, $s, (int) $f['id'])) fallar('Ya hay otro proyecto con la dirección «' . $s . '».');
        $nuevo['slug'] = $s;
    }
    if (array_key_exists('modulo', $c)) {
        if (!in_array($c['modulo'], ['1x1', '2x1', '2x2'], true)) fallar('Tamaño de ventana no válido.');
        $nuevo['modulo'] = $c['modulo'];
    }
    if (!$nuevo) fallar('Nada que guardar.');
    // En el borrador queda solo lo que difiere de lo publicado
    $campos = $b['campos'] ?? [];
    foreach ($nuevo as $k => $v) {
        $pub = $f[CAMPOS_P[$k]];
        $igual = (is_numeric($pub) && is_numeric($v)) ? (int) $pub === (int) $v : (string) $pub === (string) $v;
        if ($igual) unset($campos[$k]); else $campos[$k] = $v;
    }
    if ($campos) $b['campos'] = $campos; else unset($b['campos']);
    guardar_borrador($pdo, 's_proyectos', (int) $f['id'], $b);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, (int) $f['id'])[0]] + $extra);

case 'proyecto_publicar':
    $f = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    $p = proyecto_efectivo($f);
    $b = $p['_b'];
    $medios = medios_efectivos($pdo, $p);
    if (!$medios) fallar('Agrega al menos una imagen antes de publicar.');
    if (!slug_libre_proyecto($pdo, $p['slug'], (int) $f['id'])) fallar('Ya hay otro proyecto con la dirección «' . $p['slug'] . '». Cámbiala en Datos.');
    $pdo->beginTransaction();
    $set = []; $val = [];
    foreach ($b['campos'] ?? [] as $k => $v) { $set[] = CAMPOS_P[$k] . ' = ?'; $val[] = $v; }
    $ids = array_map(function ($m) { return (int) $m['id']; }, $medios);
    $portada = $p['portada_id'] && in_array((int) $p['portada_id'], $ids, true) ? (int) $p['portada_id'] : $ids[0];
    array_push($set, 'portada_id = ?', 'foco_x = ?', 'foco_y = ?', "estado = 'publicado'", 'borrador = NULL');
    array_push($val, $portada, (int) $p['foco_x'], (int) $p['foco_y'], $f['id']);
    $pdo->prepare('UPDATE s_proyectos SET ' . implode(', ', $set) . ' WHERE id = ?')->execute($val);
    $up = $pdo->prepare('UPDATE s_medios SET orden = ?, galeria = ?, cols = ?, pendiente = 0 WHERE id = ?');
    foreach ($medios as $i => $m) $up->execute([$i + 1, (int) $m['galeria'], max(1, min(3, (int) $m['cols'])), $m['id']]);
    $borrar = [];
    $sel = $pdo->prepare('SELECT * FROM s_medios WHERE id = ? AND proyecto_id = ?');
    foreach ($b['borrados'] ?? [] as $id) {
        $sel->execute([(int) $id, $f['id']]);
        if ($m = $sel->fetch()) { $borrar[] = $m; $pdo->prepare('DELETE FROM s_medios WHERE id = ?')->execute([$m['id']]); }
    }
    $pdo->commit();
    foreach ($borrar as $m) s_borrar_medio_archivos($m);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, (int) $f['id'])[0]]);

case 'proyecto_descartar':
    $f = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    $st = $pdo->prepare('SELECT * FROM s_medios WHERE proyecto_id = ? AND pendiente = 1');
    $st->execute([$f['id']]);
    foreach ($st->fetchAll() as $m) { $pdo->prepare('DELETE FROM s_medios WHERE id = ?')->execute([$m['id']]); s_borrar_medio_archivos($m); }
    guardar_borrador($pdo, 's_proyectos', (int) $f['id'], []);
    responder(['ok' => true]);

case 'proyecto_visibilidad':
    // Ocultar o volver a mostrar un proyecto ya publicado (se aplica de inmediato)
    $f = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    if ($f['estado'] === 'borrador') fallar('Este proyecto aún no se ha publicado.');
    $pdo->prepare('UPDATE s_proyectos SET estado = ? WHERE id = ?')->execute([empty($E['oculto']) ? 'publicado' : 'oculto', $f['id']]);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, (int) $f['id'])[0]]);

case 'proyecto_eliminar':
    $f = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    if ($f['estado'] !== 'borrador' && !$PUBLICA) fallar('Solo los socios pueden eliminar un proyecto publicado.', 403);
    $pdo->prepare('DELETE FROM s_proyectos WHERE id = ?')->execute([$f['id']]);
    s_borrar_archivos((int) $f['id']);
    limpiar_series($pdo);
    responder(['ok' => true]);

/* ---------- Medios (todo en borrador) ---------- */

case 'medio_subir':
    $f = proyecto_o_fallar($pdo, $E['proyecto'] ?? 0);
    $arch = $_FILES['archivo'] ?? null;
    if (!$arch || $arch['error'] === UPLOAD_ERR_INI_SIZE || $arch['error'] === UPLOAD_ERR_FORM_SIZE) fallar('El archivo supera el máximo que acepta el servidor.');
    if ($arch['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($arch['tmp_name'])) fallar('No se pudo recibir el archivo.');
    $pid = (int) $f['id'];
    $dir = S_SUBIDAS . '/' . $pid;
    s_proteger_subidas();
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    $orden = $pdo->prepare('SELECT COALESCE(MAX(orden), 0) + 1 FROM s_medios WHERE proyecto_id = ?');
    $orden->execute([$pid]);
    $n = (int) $orden->fetchColumn();
    $base = sprintf('%03d', $n) . '-' . substr(s_slug(pathinfo((string) $arch['name'], PATHINFO_FILENAME)), 0, 40) . '-' . substr(bin2hex(random_bytes(3)), 0, 4);
    $tipo_real = function_exists('mime_content_type') ? (string) @mime_content_type($arch['tmp_name']) : '';
    if (strpos($tipo_real, 'video/') === 0 || preg_match('/\.(mp4|m4v)$/i', (string) $arch['name'])) {
        if ($tipo_real && !in_array($tipo_real, ['video/mp4', 'video/x-m4v', 'application/octet-stream'], true)) fallar('Los videos deben venir en MP4.');
        $nombre = $base . '.mp4';
        move_uploaded_file($arch['tmp_name'], $dir . '/' . $nombre);
        $tipo = 'video'; $w = 0; $h = 0;
    } else {
        $g = s_guardar_imagen($arch['tmp_name'], $dir, $base);
        if (!$g) fallar('Formato no admitido: usa JPG, PNG, WebP, GIF o MP4.');
        [$nombre, $w, $h] = $g;
        $tipo = 'imagen';
    }
    $pdo->prepare('INSERT INTO s_medios (proyecto_id, tipo, archivo, ancho, alto, orden, origen, pendiente, cols) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 3)')
        ->execute([$pid, $tipo, $nombre, $w, $h, $n, mb_substr((string) $arch['name'], 0, 500)]);
    $mid = (int) $pdo->lastInsertId();
    $st = $pdo->prepare('SELECT * FROM s_medios WHERE id = ?');
    $st->execute([$mid]);
    $aviso = s_optimizar_medio($pdo, $st->fetch());
    // Primera imagen del proyecto: pasa a ser la imagen principal (en el borrador)
    $p = proyecto_efectivo(proyecto_o_fallar($pdo, $pid));
    $b = $p['_b'];
    if (!$p['portada_id']) { $b['portada'] = $mid; $b['foco'] = [50, 50]; }
    if (isset($b['orden'])) $b['orden'][] = $mid;
    guardar_borrador($pdo, 's_proyectos', $pid, $b);
    $st->execute([$mid]);
    $res = proyectos_json($pdo, $pid)[0];
    responder(['ok' => true, 'medio' => medio_json($st->fetch(), $res['portada']), 'aviso' => $aviso, 'proyecto' => $res]);

case 'medios_orden':
    $f = proyecto_o_fallar($pdo, $E['proyecto'] ?? 0);
    $b = json_o_vacio($f['borrador']);
    $b['orden'] = array_values(array_map('intval', (array) ($E['ids'] ?? [])));
    guardar_borrador($pdo, 's_proyectos', (int) $f['id'], $b);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, (int) $f['id'])[0]]);

case 'medio_borrar':
    $m = medio_o_fallar($pdo, $E['id'] ?? 0);
    $pid = (int) $m['proyecto_id'];
    $p = proyecto_efectivo(proyecto_o_fallar($pdo, $pid));
    $b = $p['_b'];
    if ((int) $m['pendiente']) {
        // Recién subido (nunca publicado): se borra ya
        $pdo->prepare('DELETE FROM s_medios WHERE id = ?')->execute([$m['id']]);
        s_borrar_medio_archivos($m);
    } else {
        $b['borrados'] = array_values(array_unique(array_merge($b['borrados'] ?? [], [(int) $m['id']])));
    }
    if (isset($b['orden'])) $b['orden'] = array_values(array_diff($b['orden'], [(int) $m['id']]));
    if ((int) $p['portada_id'] === (int) $m['id']) {
        $p['_b'] = $b;
        $resto = medios_efectivos($pdo, $p);
        $b['portada'] = $resto ? (int) $resto[0]['id'] : null;
        $b['foco'] = [50, 50];
    }
    guardar_borrador($pdo, 's_proyectos', $pid, $b);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, $pid)[0]]);

case 'medio_portada':
    $m = medio_o_fallar($pdo, $E['id'] ?? 0);
    $f = proyecto_o_fallar($pdo, $m['proyecto_id']);
    $b = json_o_vacio($f['borrador']);
    $b['portada'] = (int) $m['id'];
    $b['foco'] = [max(0, min(100, (int) ($E['foco'][0] ?? 50))), max(0, min(100, (int) ($E['foco'][1] ?? 50)))];
    if ((int) $f['portada_id'] === (int) $m['id'] && $b['foco'] === [(int) $f['foco_x'], (int) $f['foco_y']]) unset($b['portada'], $b['foco']);
    guardar_borrador($pdo, 's_proyectos', (int) $f['id'], $b);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, (int) $f['id'])[0]]);

case 'medio_galeria':
case 'medio_cols':
    $m = medio_o_fallar($pdo, $E['id'] ?? 0);
    $f = proyecto_o_fallar($pdo, $m['proyecto_id']);
    $b = json_o_vacio($f['borrador']);
    if ($accion === 'medio_galeria') $b['galeria'][(string) $m['id']] = empty($E['galeria']) ? 0 : 1;
    else $b['cols'][(string) $m['id']] = max(1, min(3, (int) ($E['cols'] ?? 3)));
    guardar_borrador($pdo, 's_proyectos', (int) $f['id'], $b);
    responder(['ok' => true, 'proyecto' => proyectos_json($pdo, (int) $f['id'])[0]]);

/* ---------- Portada (ventanas, bajada y menú) ---------- */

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

case 'portada_bajada':
    $t = trim(preg_replace('/\s+/u', ' ', (string) ($E['texto'] ?? '')));
    if ($t === '') fallar('La bajada no puede quedar vacía.');
    s_ajuste_guardar($pdo, 'sitio_bajada_b', $t === s_bajada($pdo) ? null : mb_substr($t, 0, 600));
    responder(['ok' => true]);

case 'portada_pie':
    // Pie del sitio: lugar, contactos (correo, teléfono y WhatsApp opcional) y redes
    $e = (array) ($E['pie'] ?? []);
    $pie = ['lugar' => mb_substr(trim((string) ($e['lugar'] ?? '')), 0, 120), 'contactos' => [], 'redes' => []];
    foreach ((array) ($e['contactos'] ?? []) as $c) {
        $c = ['email' => trim((string) ($c['email'] ?? '')), 'telefono' => trim((string) ($c['telefono'] ?? '')), 'whatsapp' => trim((string) ($c['whatsapp'] ?? ''))];
        if ($c['email'] === '' && $c['telefono'] === '') continue;
        if ($c['email'] !== '' && !filter_var($c['email'], FILTER_VALIDATE_EMAIL)) fallar('El correo «' . $c['email'] . '» no es válido.');
        if ($c['whatsapp'] === '') unset($c['whatsapp']);
        $pie['contactos'][] = $c;
    }
    foreach (['Instagram', 'LinkedIn', 'Behance'] as $red) {
        $url = trim((string) ($e['redes'][$red] ?? ''));
        if ($url !== '' && !preg_match('#^https?://\S+$#', $url)) fallar('El enlace de ' . $red . ' debe empezar con https://');
        $pie['redes'][$red] = $url;
    }
    s_ajuste_guardar($pdo, 'sitio_pie_b', $pie == s_pie($pdo) ? null : $pie);
    responder(['ok' => true]);

case 'paginas_orden':
    s_ajuste_guardar($pdo, 'sitio_menu_b', array_values(array_map('intval', (array) ($E['ids'] ?? []))));
    responder(['ok' => true]);

case 'portada_publicar':
    $pdo->beginTransaction();
    if ((int) $pdo->query('SELECT COUNT(*) FROM s_ventanas WHERE borrador = 1')->fetchColumn()) {
        $pdo->exec('DELETE FROM s_ventanas WHERE borrador = 0');
        $pdo->exec('UPDATE s_ventanas SET borrador = 0');
    }
    $bajada = s_ajuste($pdo, 'sitio_bajada_b');
    if (is_string($bajada)) { s_ajuste_guardar($pdo, 'sitio_bajada', $bajada); s_ajuste_guardar($pdo, 'sitio_bajada_b', null); }
    $pie = s_ajuste($pdo, 'sitio_pie_b');
    if (is_array($pie)) { s_ajuste_guardar($pdo, 'sitio_pie', $pie); s_ajuste_guardar($pdo, 'sitio_pie_b', null); }
    $logoB = s_ajuste($pdo, 'sitio_logo_b');
    if (is_array($logoB)) {
        s_ajuste_guardar($pdo, 'sitio_logo', empty($logoB['archivo']) ? null : $logoB);
        s_ajuste_guardar($pdo, 'sitio_logo_b', null);
        limpiar_logos($pdo);
    }
    $colsB = s_ajuste($pdo, 'sitio_bajada_cols_b');
    if (is_array($colsB)) {
        s_ajuste_guardar($pdo, 'sitio_bajada_cols', $colsB['cols'] ?? null);
        s_ajuste_guardar($pdo, 'sitio_bajada_cols_b', null);
    }
    $menu = s_ajuste($pdo, 'sitio_menu_b');
    if (is_array($menu)) {
        $st = $pdo->prepare('UPDATE s_paginas SET orden = ? WHERE id = ?');
        $n = 0;
        foreach ($menu as $id) {
            if ((int) $id === 0) { s_ajuste_guardar($pdo, 'sitio_contacto', $n); continue; }
            $st->execute([++$n, (int) $id]);
        }
        s_ajuste_guardar($pdo, 'sitio_menu_b', null);
    }
    $pdo->commit();
    responder(['ok' => true] + portada_json($pdo));

case 'portada_descartar':
    $pdo->exec('DELETE FROM s_ventanas WHERE borrador = 1');
    s_ajuste_guardar($pdo, 'sitio_bajada_b', null);
    s_ajuste_guardar($pdo, 'sitio_menu_b', null);
    s_ajuste_guardar($pdo, 'sitio_pie_b', null);
    s_ajuste_guardar($pdo, 'sitio_logo_b', null);
    s_ajuste_guardar($pdo, 'sitio_bajada_cols_b', null);
    limpiar_logos($pdo);
    responder(['ok' => true] + portada_json($pdo));

case 'portada_bajada_cols':
    $n = $E['cols'] ?? null;
    $n = is_numeric($n) ? max(3, min(12, (int) $n)) : null;
    s_ajuste_guardar($pdo, 'sitio_bajada_cols_b', ['cols' => $n]);
    responder(['ok' => true]);

case 'logo_subir':
    $arch = $_FILES['archivo'] ?? null;
    if (!$arch || $arch['error'] === UPLOAD_ERR_INI_SIZE || $arch['error'] === UPLOAD_ERR_FORM_SIZE) fallar('El archivo supera el máximo que acepta el servidor.');
    if ($arch['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($arch['tmp_name'])) fallar('No se pudo recibir el archivo.');
    $info = @getimagesize($arch['tmp_name']);
    $ext = [IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp', IMAGETYPE_JPEG => 'jpg'][$info[2] ?? 0] ?? null;
    if (!$info || !$ext) fallar('Formato no admitido: usa PNG (de preferencia con fondo transparente), WebP o JPG.');
    if ($arch['size'] > 2 * 1024 * 1024) fallar('El logo pesa más de 2 MB; expórtalo más liviano.');
    s_proteger_subidas();
    $dir = S_SUBIDAS . '/logo';
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    // Se guarda tal cual (sin recomprimir, para no perder la transparencia ni la nitidez)
    $nombre = 'logo-' . date('Ymd') . '-' . bin2hex(random_bytes(3)) . '.' . $ext;
    if (!move_uploaded_file($arch['tmp_name'], $dir . '/' . $nombre)) fallar('No se pudo guardar el archivo.');
    s_ajuste_guardar($pdo, 'sitio_logo_b', ['archivo' => $nombre, 'w' => (int) $info[0], 'h' => (int) $info[1]]);
    limpiar_logos($pdo);
    responder(['ok' => true] + portada_json($pdo));

case 'logo_original':
    s_ajuste_guardar($pdo, 'sitio_logo_b', ['archivo' => '']);
    limpiar_logos($pdo);
    responder(['ok' => true] + portada_json($pdo));

/* ---------- Lista y series (en borrador) ---------- */

case 'lista_orden':
    $b = lista_borrador($pdo);
    $b['orden'] = array_values(array_map(function ($ids) { return array_values(array_map('intval', (array) $ids)); }, (array) ($E['filas'] ?? [])));
    s_ajuste_guardar($pdo, 'sitio_lista_b', $b);
    responder(['ok' => true]);

case 'serie_unir':
    $p = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    $d = proyecto_o_fallar($pdo, $E['destino'] ?? 0);
    if ((int) $p['id'] === (int) $d['id']) fallar('Es el mismo proyecto.');
    $b = lista_borrador($pdo);
    $k = (string) $d['id'];
    $serie = array_key_exists($k, $b['serie'] ?? []) ? (int) $b['serie'][$k] : (int) $d['serie_id'];
    if (!$serie) {
        // La serie se crea ahora; sus miembros cambian en el sitio solo al publicar la lista
        $de = proyecto_efectivo($d);
        $pdo->prepare('INSERT INTO s_series (cliente_id, nombre) VALUES (?, ?)')->execute([$de['cliente_id'], $de['titulo']]);
        $serie = (int) $pdo->lastInsertId();
        $b['serie'][$k] = $serie;
    }
    $b['serie'][(string) $p['id']] = $serie;
    s_ajuste_guardar($pdo, 'sitio_lista_b', $b);
    responder(['ok' => true, 'proyectos' => proyectos_json($pdo)]);

case 'serie_separar':
    $p = proyecto_o_fallar($pdo, $E['id'] ?? 0);
    $b = lista_borrador($pdo);
    $b['serie'][(string) $p['id']] = 0;
    s_ajuste_guardar($pdo, 'sitio_lista_b', $b);
    responder(['ok' => true, 'proyectos' => proyectos_json($pdo)]);

case 'lista_publicar':
    $b = lista_borrador($pdo);
    $pdo->beginTransaction();
    $st = $pdo->prepare('UPDATE s_proyectos SET orden_lista = ? WHERE id = ?');
    foreach ($b['orden'] ?? [] as $i => $ids) foreach ((array) $ids as $id) $st->execute([$i + 1, (int) $id]);
    $st = $pdo->prepare('UPDATE s_proyectos SET serie_id = ? WHERE id = ?');
    foreach ($b['serie'] ?? [] as $id => $serie) $st->execute([(int) $serie ?: null, (int) $id]);
    s_ajuste_guardar($pdo, 'sitio_lista_b', null);
    limpiar_series($pdo);
    $pdo->commit();
    responder(['ok' => true, 'proyectos' => proyectos_json($pdo)]);

case 'lista_descartar':
    s_ajuste_guardar($pdo, 'sitio_lista_b', null);
    limpiar_series($pdo);
    responder(['ok' => true, 'proyectos' => proyectos_json($pdo)]);

/* ---------- Listas: tipos, rubros y clientes (se guardan y publican con un botón) ---------- */

case 'listas':
    responder(['ok' => true] + listas_json($pdo));

case 'listas_guardar':
    // Recibe las tres listas completas tal como quedaron en el editor y las aplica en una transacción:
    // fusiones (los proyectos pasan al destino, también en sus borradores), bajas, altas, nombres, orden y rubro de cada cliente.
    $L = listas_json($pdo);
    $uso = [];
    foreach (['tipos', 'rubros', 'clientes'] as $k) foreach ($L[$k] as $x) $uso[$k][$x['id']] = $x['n'];
    $tablas = ['tipos' => 's_tipos', 'rubros' => 's_rubros', 'clientes' => 's_clientes'];
    $campoP = ['tipos' => 'tipo', 'rubros' => 'rubro', 'clientes' => 'cliente'];
    $colP = ['tipos' => 'tipo_id', 'rubros' => 'rubro_id', 'clientes' => 'cliente_id'];
    $pdo->beginTransaction();
    try {
        // Fusiones: de → a
        foreach ($tablas as $k => $tabla) {
            foreach ((array) ($E['fusiones'][$k] ?? []) as $de => $a) {
                $de = (int) $de; $a = (int) $a;
                if (!$de || !$a || $de === $a || !isset($uso[$k][$de]) || !isset($uso[$k][$a])) continue;
                $pdo->prepare("UPDATE s_proyectos SET {$colP[$k]} = ? WHERE {$colP[$k]} = ?")->execute([$a, $de]);
                if ($k === 'rubros') $pdo->prepare('UPDATE s_clientes SET rubro_id = ? WHERE rubro_id = ?')->execute([$a, $de]);
                if ($k === 'clientes') $pdo->prepare('UPDATE s_series SET cliente_id = ? WHERE cliente_id = ?')->execute([$a, $de]);
                reemplazar_en_borradores($pdo, $campoP[$k], $de, $a);
                $pdo->prepare("DELETE FROM $tabla WHERE id = ?")->execute([$de]);
                unset($uso[$k][$de]);
            }
        }
        foreach ($tablas as $k => $tabla) {
            $items = array_values((array) ($E[$k] ?? []));
            $quedan = [];
            foreach ($items as $i => $it) {
                $nombre = trim((string) ($it['nombre'] ?? ''));
                $id = (int) ($it['id'] ?? 0);
                if ($nombre === '') throw new RuntimeException('Hay un elemento sin nombre en ' . ($k === 'tipos' ? 'Tipos de proyecto' : ($k === 'rubros' ? 'Rubros' : 'Clientes')) . '.');
                $nombre = mb_substr($nombre, 0, $k === 'clientes' ? 160 : 80);
                if ($id && isset($uso[$k][$id])) {
                    $pdo->prepare("UPDATE $tabla SET nombre = ? WHERE id = ?")->execute([$nombre, $id]);
                } else {
                    $slug = slug_lista($pdo, $tabla, $nombre);
                    $pdo->prepare("INSERT INTO $tabla (nombre, slug) VALUES (?, ?)")->execute([$nombre, $slug]);
                    $id = (int) $pdo->lastInsertId();
                }
                $quedan[] = $id;
                if ($k === 'clientes') {
                    $r = (int) ($it['rubro'] ?? 0);
                    $pdo->prepare('UPDATE s_clientes SET rubro_id = ? WHERE id = ?')->execute([$r ?: null, $id]);
                } else {
                    $pdo->prepare("UPDATE $tabla SET orden = ? WHERE id = ?")->execute([$i + 1, $id]);
                }
            }
            // Bajas: solo lo que no está en uso
            foreach ($uso[$k] as $id => $n) {
                if (in_array($id, $quedan, true)) continue;
                if ($n > 0) throw new RuntimeException('No se puede eliminar un elemento en uso; fusiónalo con otro.');
                if ($k === 'clientes' && $pdo->query("SELECT slug FROM s_clientes WHERE id = " . (int) $id)->fetchColumn() === 'sin-cliente') continue;
                $pdo->prepare("DELETE FROM $tabla WHERE id = ?")->execute([$id]);
            }
        }
        $pdo->commit();
    } catch (RuntimeException $e) {
        $pdo->rollBack();
        fallar($e->getMessage());
    }
    responder(['ok' => true] + listas_json($pdo));

/* ---------- Páginas ---------- */

case 'pagina':
    $f = pagina_o_fallar($pdo, $_GET['id'] ?? 0);
    $b = json_o_vacio($f['borrador']);
    responder(['ok' => true, 'pagina' => [
        'id' => (int) $f['id'], 'titulo' => $b['titulo'] ?? $f['titulo'], 'slug' => $b['slug'] ?? $f['slug'],
        'encabezado' => array_key_exists('encabezado', $b) ? $b['encabezado'] : $f['encabezado'],
        'ante' => $b['ante'] ?? ($f['ante'] ?? ''), 'baj' => $b['baj'] ?? ($f['bajada'] ?? ''),
        'texto' => $b['texto'] ?? ($f['texto'] ?? ''), 'enlace' => $b['enlace'] ?? ($f['enlace'] ?? ''),
        'bloques' => $b['bloques'] ?? s_pagina_bloques($f['bloques'], $f['texto']),
        'medios' => pag_medios_json($pdo, (int) $f['id']),
        'estado' => $f['estado'], 'cambios' => !empty($b)]]);

case 'pagina_crear':
    $orden = (int) $pdo->query('SELECT COALESCE(MAX(orden), 0) + 1 FROM s_paginas')->fetchColumn();
    $pdo->prepare("INSERT INTO s_paginas (titulo, slug, orden, estado) VALUES ('Página nueva', ?, ?, 'borrador')")
        ->execute([slug_pagina_unico($pdo, 'pagina nueva', 0), $orden]);
    $id = (int) $pdo->lastInsertId();
    $menu = s_ajuste($pdo, 'sitio_menu_b');
    if (is_array($menu)) { $menu[] = $id; s_ajuste_guardar($pdo, 'sitio_menu_b', $menu); }
    responder(['ok' => true, 'id' => $id]);

case 'pagina_guardar':
    $f = pagina_o_fallar($pdo, $E['id'] ?? 0);
    $b = json_o_vacio($f['borrador']);
    $c = $E['campos'] ?? [];
    if (array_key_exists('titulo', $c)) {
        $t = trim((string) $c['titulo']);
        if ($t === '') fallar('El título no puede quedar vacío.');
        // Página nunca publicada cuya dirección sigue derivada del título: la dirección sigue al título
        $antes = $b['titulo'] ?? $f['titulo'];
        $slugAct = $b['slug'] ?? $f['slug'];
        if (!array_key_exists('slug', $c) && $f['estado'] === 'borrador'
            && preg_match('/^' . preg_quote(s_slug($antes), '/') . '(-\d+)?$/', $slugAct)) {
            $b['slug'] = slug_pagina_unico($pdo, $t, (int) $f['id']);
        }
        $b['titulo'] = mb_substr($t, 0, 160);
    }
    if (array_key_exists('texto', $c)) { [, $html] = s_limpiar_html((string) $c['texto'], false); $b['texto'] = $html; }
    if (array_key_exists('bloques', $c)) {
        $ids = $pdo->prepare('SELECT id FROM s_pag_medios WHERE pagina_id = ?');
        $ids->execute([$f['id']]);
        $b['bloques'] = s_bloques_normalizar($c['bloques'], array_map('intval', $ids->fetchAll(PDO::FETCH_COLUMN)));
        $b['texto'] = s_bloques_texto($b['bloques']);
    }
    foreach (['ante' => 300, 'baj' => 500] as $k => $max) {
        if (array_key_exists($k, $c)) $b[$k] = mb_substr(trim(preg_replace('/\s+/u', ' ', strip_tags((string) $c[$k]))), 0, $max);
    }
    if (array_key_exists('encabezado', $c)) {
        $b['encabezado'] = $c['encabezado'] === null ? null : mb_substr(trim(preg_replace('/\s+/u', ' ', (string) $c['encabezado'])), 0, 255);
    }
    if (array_key_exists('enlace', $c)) {
        $l = trim((string) $c['enlace']);
        if ($l !== '' && !preg_match('#^https?://\S+$#', $l)) fallar('El enlace debe empezar con https://');
        $b['enlace'] = $l;
    }
    if (array_key_exists('slug', $c)) {
        $s = s_slug((string) $c['slug']);
        if (in_array($s, ['proyectos', 'panel', 'sitio', 'subidas'], true)) fallar('La dirección «' . $s . '» está reservada.');
        $st = $pdo->prepare('SELECT COUNT(*) FROM s_paginas WHERE slug = ? AND id <> ?');
        $st->execute([$s, $f['id']]);
        if ((int) $st->fetchColumn()) fallar('Ya hay otra página con la dirección «' . $s . '».');
        $b['slug'] = $s;
    }
    guardar_borrador($pdo, 's_paginas', (int) $f['id'], $b);
    responder(['ok' => true, 'slug' => $b['slug'] ?? $f['slug']]);

case 'pagina_publicar':
    $f = pagina_o_fallar($pdo, $E['id'] ?? 0);
    $b = json_o_vacio($f['borrador']);
    $pdo->prepare("UPDATE s_paginas SET titulo = ?, encabezado = ?, ante = ?, bajada = ?, slug = ?, texto = ?, bloques = ?, enlace = ?, estado = 'publicado', borrador = NULL WHERE id = ?")
        ->execute([$b['titulo'] ?? $f['titulo'], array_key_exists('encabezado', $b) ? $b['encabezado'] : $f['encabezado'],
                   (($b['ante'] ?? $f['ante']) ?: null), (($b['baj'] ?? $f['bajada']) ?: null), $b['slug'] ?? $f['slug'], $b['texto'] ?? $f['texto'],
                   isset($b['bloques']) ? json_encode($b['bloques'], JSON_UNESCAPED_UNICODE) : $f['bloques'],
                   ($b['enlace'] ?? $f['enlace']) ?: null, $f['id']]);
    limpiar_pag_medios($pdo, (int) $f['id']);
    responder(['ok' => true]);

case 'pagina_descartar':
    $f = pagina_o_fallar($pdo, $E['id'] ?? 0);
    guardar_borrador($pdo, 's_paginas', (int) $f['id'], []);
    limpiar_pag_medios($pdo, (int) $f['id']);
    responder(['ok' => true]);

case 'pagina_visibilidad':
    $f = pagina_o_fallar($pdo, $E['id'] ?? 0);
    if ($f['estado'] === 'borrador') fallar('Esta página aún no se ha publicado.');
    $pdo->prepare('UPDATE s_paginas SET estado = ? WHERE id = ?')->execute([empty($E['oculto']) ? 'publicado' : 'oculto', $f['id']]);
    responder(['ok' => true]);

case 'pagina_imagen_subir':
    $f = pagina_o_fallar($pdo, $E['pagina'] ?? 0);
    $arch = $_FILES['archivo'] ?? null;
    if (!$arch || $arch['error'] === UPLOAD_ERR_INI_SIZE || $arch['error'] === UPLOAD_ERR_FORM_SIZE) fallar('El archivo supera el máximo que acepta el servidor.');
    if ($arch['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($arch['tmp_name'])) fallar('No se pudo recibir el archivo.');
    $pid = (int) $f['id'];
    $dir = S_SUBIDAS . '/paginas/' . $pid;
    s_proteger_subidas();
    if (!is_dir($dir)) mkdir($dir, 0755, true);
    $base = substr(s_slug(pathinfo((string) $arch['name'], PATHINFO_FILENAME)), 0, 40) . '-' . bin2hex(random_bytes(3));
    $g = s_guardar_imagen($arch['tmp_name'], $dir, $base);
    if (!$g) fallar('Formato no admitido: usa JPG, PNG, WebP o GIF.');
    [$nombre, $w, $h] = $g;
    $pdo->prepare('INSERT INTO s_pag_medios (pagina_id, tipo, archivo, ancho, alto, origen) VALUES (?, ?, ?, ?, ?, ?)')
        ->execute([$pid, 'imagen', $nombre, $w, $h, mb_substr((string) $arch['name'], 0, 500)]);
    $mid = (int) $pdo->lastInsertId();
    $st = $pdo->prepare('SELECT * FROM s_pag_medios WHERE id = ?');
    $st->execute([$mid]);
    $aviso = s_optimizar_medio($pdo, $st->fetch());
    $med = pag_medios_json($pdo, $pid);
    responder(['ok' => true, 'id' => $mid, 'medio' => $med[(string) $mid] ?? null, 'aviso' => $aviso]);

case 'pagina_borrador':
    // «Borrador»: la página deja de verse en el sitio; lo publicado y el borrador se conservan
    $f = pagina_o_fallar($pdo, $E['id'] ?? 0);
    $pdo->prepare("UPDATE s_paginas SET estado = 'borrador' WHERE id = ?")->execute([$f['id']]);
    responder(['ok' => true]);

case 'pagina_eliminar':
    $f = pagina_o_fallar($pdo, $E['id'] ?? 0);
    if ($f['estado'] !== 'borrador' && !$PUBLICA) fallar('Solo los socios pueden eliminar una página publicada.', 403);
    $dir = S_SUBIDAS . '/paginas/' . (int) $f['id'];
    if (is_dir($dir)) { foreach (glob($dir . '/*') ?: [] as $x) @unlink($x); @rmdir($dir); }
    $pdo->prepare('DELETE FROM s_paginas WHERE id = ?')->execute([$f['id']]);
    $menu = s_ajuste($pdo, 'sitio_menu_b');
    if (is_array($menu)) s_ajuste_guardar($pdo, 'sitio_menu_b', array_values(array_diff($menu, [(int) $f['id']])));
    responder(['ok' => true]);

default:
    fallar('Acción desconocida.', 404);
}
