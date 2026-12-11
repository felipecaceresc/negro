<?php
// Generador de gráficos — biblioteca en vista de columnas (clientes › proyectos › gráficos › vista previa).
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/graficos.php';
$u = requerir_modulo('graficos');
$socio = g_ve_todo($u);

// JSON enviado por el formulario: se valida y se vuelve a codificar (máx. 64 KB)
function json_post(string $campo): ?string
{
    $txt = (string) ($_POST[$campo] ?? '');
    if ($txt === '' || strlen($txt) > 65536) return null;
    $obj = json_decode($txt);
    return is_object($obj) ? json_encode($obj, JSON_UNESCAPED_UNICODE) : null;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $socio) {
    csrf_verificar();
    $accion = $_POST['accion'] ?? '';

    if ($accion === 'cliente') {
        $nombre = trim($_POST['nombre'] ?? '');
        $slug = g_slug($_POST['slug'] ?? '') ?: g_slug($nombre);
        if ($nombre === '' || $slug === '') {
            aviso('El cliente necesita nombre e identificador.', 'error');
            redirigir('graficos.php');
        }
        $st = db()->prepare('SELECT 1 FROM g_clientes WHERE slug = ?');
        $st->execute([$slug]);
        if ($st->fetchColumn()) {
            aviso("Ya existe un cliente con el identificador «{$slug}».", 'error');
            redirigir('graficos.php');
        }
        db()->prepare('INSERT INTO g_clientes (nombre, slug) VALUES (?, ?)')->execute([$nombre, $slug]);
        aviso("Cliente creado: {$nombre}.");
        redirigir('graficos.php?c=' . (int) db()->lastInsertId());
    }

    if ($accion === 'proyecto') {
        $cliente_id = (int) ($_POST['cliente_id'] ?? 0);
        $nombre = mb_substr(trim($_POST['nombre'] ?? ''), 0, 160);
        $codigo = g_codigo($_POST['codigo'] ?? '') ?: g_codigo($nombre);
        $unidad = $_POST['unidad'] ?? 'mm';
        $volver = 'graficos.php?c=' . $cliente_id;
        if ($nombre === '' || $codigo === '' || !isset(G_UNIDADES[$unidad])) {
            aviso('El proyecto necesita nombre y código.', 'error');
            redirigir($volver);
        }
        $st = db()->prepare('SELECT 1 FROM g_proyectos WHERE cliente_id = ? AND codigo = ?');
        $st->execute([$cliente_id, $codigo]);
        if ($st->fetchColumn()) {
            aviso("Ese cliente ya tiene un proyecto con el código «{$codigo}».", 'error');
            redirigir($volver);
        }
        preg_match('/(19|20)\d\d/', $nombre, $m);
        db()->prepare('INSERT INTO g_proyectos (cliente_id, nombre, codigo, anio, unidad, estilo, pagina) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([$cliente_id, $nombre, $codigo, $m ? (int) $m[0] : null, $unidad, json_post('estilo'), json_post('pagina')]);
        redirigir('graficos-editor.php?id=' . (int) db()->lastInsertId());
    }

    if ($accion === 'archivar') {
        $id = (int) ($_POST['id'] ?? 0);
        db()->prepare('UPDATE g_proyectos SET archivado = 1 - archivado WHERE id = ?')->execute([$id]);
        $st = db()->prepare('SELECT cliente_id FROM g_proyectos WHERE id = ?');
        $st->execute([$id]);
        redirigir('graficos.php?c=' . (int) $st->fetchColumn() . '&p=' . $id . (!empty($_POST['archivados']) ? '&archivados=1' : ''));
    }
}

// Datos visibles para este usuario
$sql = 'SELECT p.id, p.cliente_id, p.nombre, p.codigo, p.tipo, p.anio, p.unidad, p.archivado, p.pagina, p.estilo, c.slug
        FROM g_proyectos p JOIN g_clientes c ON c.id = p.cliente_id';
$params = [];
if (!$socio) {
    $sql .= ' JOIN g_asignaciones a ON a.proyecto_id = p.id AND a.usuario_id = ?';
    $params[] = $u['id'];
}
$sql .= ' ORDER BY p.creado DESC, p.id DESC';
$st = db()->prepare($sql);
$st->execute($params);
$proyectos = [];
foreach ($st->fetchAll() as $p) {
    $proyectos[] = [
        'id' => (int) $p['id'], 'cliente' => (int) $p['cliente_id'], 'codigo' => $p['codigo'],
        'nombre' => g_nombre_proyecto($p), 'prefijo' => g_prefijo($p, $p['slug']), 'unidad' => $p['unidad'],
        'archivado' => (bool) $p['archivado'], 'pagina' => json_decode($p['pagina'] ?? '') ?: null,
        'estilo' => $socio ? (json_decode($p['estilo'] ?? '') ?: null) : (bool) $p['estilo'],
    ];
}
$ids = array_column($proyectos, 'id');
$graficos = [];
if ($ids) {
    $in = implode(',', array_map('intval', $ids));
    $st = db()->query("SELECT g.id, g.proyecto_id, g.codigo, g.nombre, g.tipo, g.por_revisar, g.actualizado, us.nombre AS editor
                       FROM g_graficos g LEFT JOIN usuarios us ON us.id = g.actualizado_por
                       WHERE g.eliminado IS NULL AND g.proyecto_id IN ($in) ORDER BY g.codigo");
    foreach ($st->fetchAll() as $g) {
        $graficos[] = ['id' => (int) $g['id'], 'proyecto' => (int) $g['proyecto_id'], 'codigo' => $g['codigo'], 'nombre' => $g['nombre'],
            'tipo' => $g['tipo'], 'revisar' => (bool) $g['por_revisar'], 'fecha' => date('d-m-Y H:i', strtotime($g['actualizado'])), 'ts' => $g['actualizado'], 'editor' => $g['editor']];
    }
}
if ($socio) {
    $clientes = db()->query('SELECT id, nombre, slug FROM g_clientes ORDER BY nombre')->fetchAll();
} else {
    $vis = array_unique(array_column($proyectos, 'cliente'));
    $clientes = [];
    if ($vis) {
        $clientes = db()->query('SELECT id, nombre, slug FROM g_clientes WHERE id IN (' . implode(',', array_map('intval', $vis)) . ') ORDER BY nombre')->fetchAll();
    }
}
$clientes = array_map(fn($c) => ['id' => (int) $c['id'], 'nombre' => $c['nombre'], 'slug' => $c['slug']], $clientes);

// Colaborador con un solo proyecto activo: va directo al editor (la biblioteca queda en ?lista=1)
$activos = array_values(array_filter($proyectos, fn($p) => !$p['archivado']));
if (!$socio && count($activos) === 1 && empty($_GET['lista'])) {
    redirigir('graficos-editor.php?id=' . $activos[0]['id']);
}

$datos = ['socio' => $socio, 'clientes' => $clientes, 'proyectos' => $proyectos, 'graficos' => $graficos,
    'csrf' => csrf_token(), 'anio' => (int) date('Y')];

$titulo = 'Gráficos';
$actual = 'graficos';
$pantalla = true;
$v = '?v=' . filemtime(__DIR__ . '/assets/graficos/biblioteca.js');
$cabeza_extra = '<link rel="stylesheet" href="assets/graficos/biblioteca.css' . $v . '">';
require __DIR__ . '/inc/cabecera.php';
?>
<div class="bib" id="bib">
  <div class="bib-barra">
    <h1>Biblioteca</h1>
    <div class="vistas" id="vistas" role="group" aria-label="Vista">
      <button type="button" data-vista="columnas">Columnas</button><button type="button" data-vista="iconos">Íconos</button><button type="button" data-vista="recientes">Recientes</button>
    </div>
    <input type="search" id="buscar" placeholder="Buscar cliente o proyecto" aria-label="Buscar">
    <label class="bib-arch"><input type="checkbox" id="verArch"> Mostrar archivados</label>
  </div>
  <div class="columnas" id="columnas" tabindex="0" aria-label="Biblioteca en columnas: flechas para navegar, Enter para abrir"></div>
</div>
<div class="modal-fondo" id="modal" hidden><div class="modal" id="dlg" role="dialog" aria-modal="true"></div></div>
<script>window.BIB = <?= json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?>;</script>
<script src="assets/vendor/d3.min.js"></script>
<script src="assets/graficos/render.js<?= $v ?>"></script>
<script src="assets/graficos/fuentes.js<?= $v ?>"></script>
<script src="assets/graficos/biblioteca.js<?= $v ?>"></script>
<?php require __DIR__ . '/inc/pie.php';
