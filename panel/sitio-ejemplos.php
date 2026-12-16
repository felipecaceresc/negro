<?php
// Herramienta solo para el administrador: importa proyectos reales del sitio actual (WordPress de negro.cl,
// por su API pública) como ejemplos del sitio nuevo, y arma la portada del prototipo. Es también la base
// de la migración completa: se amplía la lista y la tabla de equivalencias.
//
// Funciona por pasos desde el navegador (un proyecto, luego un archivo por solicitud) para no chocar con
// el tiempo máximo de ejecución del servidor.
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/sitio.php';
$yo = requerir_sesion();
if ($yo['rol'] !== 'admin') { http_response_code(404); exit('No encontrada.'); }

// La variable de entorno NEGRO_WP_API solo se usa para pruebas locales
define('WP_API', getenv('NEGRO_WP_API') ?: 'https://negro.cl/wp-json/wp/v2/');
const VIDEO_MAX = 80 * 1024 * 1024;

// [id en WordPress, título corto, cliente, tipo, rubro del cliente, año, serie]
// Tipos y rubros según el prototipo de Negro. Serie: ediciones de un mismo proyecto.
$EJEMPLOS = [
    [15082, 'Ritual Patagónico', 'Termas del Sol', 'identidad', 'turismo', null, null],
    [15067, 'Informe de Sostenibilidad', 'Banco Multiva México', 'sostenibilidad', 'finanzas', 2025, null],
    [15057, 'Reporte Integrado', 'IAM', 'reportes-integrados', 'servicios-sanitarios', 2025, null],
    [15043, 'Memoria', 'Transbank', 'memorias', 'finanzas', 2025, 'Memoria Transbank'],
    [15020, 'Publicaciones Corporativas', 'Antofagasta Minerals', 'publicaciones', 'mineria', null, null],
    [15006, 'Web Corporativa', 'Termas del Sol', 'sitios-web', 'turismo', null, null],
    [14997, 'Memoria Anual', 'Chilexpress', 'memorias', 'logistica', 2025, 'Memoria Chilexpress'],
    [14959, 'Memorias Anuales', 'ESVAL y Aguas del Valle', 'memorias', 'servicios-sanitarios', 2025, 'Memorias ESVAL y Aguas del Valle'],
    [14976, 'Exposición Museo Regional de Puerto Montt', 'Monte Verde', 'exposiciones', 'cultura', null, null],
    [14944, 'Memorias', 'Tanner', 'memorias', 'finanzas', 2025, 'Memoria Tanner'],
    [14929, 'Identidad', 'Monte Verde', 'identidad', 'cultura', null, null],
    [14912, 'Memoria Integrada', 'AFP Capital', 'memorias', 'finanzas', 2025, null],
    [10330, 'Informe Integrado', 'Masisa', 'memorias', 'industria', 2023, null],
    [14887, 'Identidad visual', 'Kuhane', 'identidad', 'inmobiliario', null, null],
    // Ediciones anteriores: no van en la portada; aparecen en la ficha (años), en la lista y al filtrar
    [14436, 'Memoria Integrada', 'Transbank', 'memorias', 'finanzas', 2024, 'Memoria Transbank'],
    [10210, 'Memoria', 'Transbank', 'memorias', 'finanzas', 2023, 'Memoria Transbank'],
    [10390, 'Memoria Corporativa', 'Chilexpress', 'memorias', 'logistica', 2023, 'Memoria Chilexpress'],
    [10449, 'Memoria', 'ESVAL y Aguas del Valle', 'memorias', 'servicios-sanitarios', 2024, 'Memorias ESVAL y Aguas del Valle'],
    [10310, 'Memoria', 'ESVAL y Aguas del Valle', 'memorias', 'servicios-sanitarios', 2023, 'Memorias ESVAL y Aguas del Valle'],
    [14417, 'Memoria Integrada', 'Tanner', 'memorias', 'finanzas', 2024, 'Memoria Tanner'],
];

// Portada del prototipo: [id en WordPress, columna, fila, ancho, alto] en la grilla de 4 × 6
$PORTADA = [
    [15082, 1, 1, 2, 2], [15067, 3, 1, 2, 1], [15057, 3, 2, 1, 1], [15043, 4, 2, 1, 1],
    [15020, 1, 3, 1, 1], [15006, 2, 3, 1, 1], [14997, 3, 3, 2, 1],
    [14959, 1, 4, 2, 1], [14976, 3, 4, 2, 1],
    [14944, 1, 5, 1, 1], [14929, 2, 5, 1, 1], [14912, 3, 5, 2, 1],
    [10330, 1, 6, 2, 1], [14887, 3, 6, 2, 1],
];

function responder(array $r): void
{
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($r, JSON_UNESCAPED_UNICODE);
    exit;
}

function id_por_slug(PDO $pdo, string $tabla, string $slug): ?int
{
    $st = $pdo->prepare("SELECT id FROM $tabla WHERE slug = ?");
    $st->execute([$slug]);
    $id = $st->fetchColumn();
    return $id ? (int) $id : null;
}

$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_verificar();
    $accion = $_POST['accion'] ?? '';
    @set_time_limit(300);

    // Paso 1: crea el proyecto con su texto y deja anotados sus archivos pendientes
    if ($accion === 'proyecto') {
        $wp = (int) ($_POST['wp'] ?? 0);
        $fila = null;
        foreach ($EJEMPLOS as $e) if ($e[0] === $wp) $fila = $e;
        if (!$fila) responder(['ok' => false, 'error' => 'No está en la lista de ejemplos.']);
        [$wp, $titulo, $cliente, $tipo, $rubro, $anio, $serie] = $fila;

        $st = $pdo->prepare('SELECT id FROM s_proyectos WHERE wp_id = ?');
        $st->execute([$wp]);
        if ($pid = $st->fetchColumn()) {
            $pend = $pdo->prepare("SELECT id FROM s_medios WHERE proyecto_id = ? AND archivo = '' ORDER BY orden");
            $pend->execute([$pid]);
            responder(['ok' => true, 'proyecto' => (int) $pid, 'medios' => array_map('intval', $pend->fetchAll(PDO::FETCH_COLUMN)), 'existia' => true]);
        }

        $post = s_http_json(WP_API . 'portfolio/' . $wp . '?_fields=id,title,content,featured_media');
        if (!$post) responder(['ok' => false, 'error' => 'No se pudo leer el proyecto ' . $wp . ' en negro.cl.']);
        $medios = s_http_json(WP_API . 'media?parent=' . $wp . '&per_page=100&_fields=id,source_url,mime_type,alt_text') ?: [];
        $portada = null;
        if (!empty($post['featured_media'])) {
            $portada = s_http_json(WP_API . 'media/' . (int) $post['featured_media'] . '?_fields=id,source_url,mime_type,alt_text');
        }

        [$titulo_ficha, $texto] = s_limpiar_html($post['content']['rendered'] ?? '');
        if ($titulo_ficha === '') $titulo_ficha = html_entity_decode($post['title']['rendered'] ?? $titulo, ENT_QUOTES, 'UTF-8');

        $pdo->beginTransaction();
        $rubro_id = id_por_slug($pdo, 's_rubros', $rubro);
        $cli_slug = s_slug($cliente);
        $cid = id_por_slug($pdo, 's_clientes', $cli_slug);
        if (!$cid) {
            $pdo->prepare('INSERT INTO s_clientes (nombre, slug, rubro_id) VALUES (?, ?, ?)')->execute([$cliente, $cli_slug, $rubro_id]);
            $cid = (int) $pdo->lastInsertId();
        }
        $sid = null;
        if ($serie) {
            $st = $pdo->prepare('SELECT id FROM s_series WHERE cliente_id = ? AND nombre = ?');
            $st->execute([$cid, $serie]);
            $sid = $st->fetchColumn() ?: null;
            if (!$sid) {
                $pdo->prepare('INSERT INTO s_series (cliente_id, nombre) VALUES (?, ?)')->execute([$cid, $serie]);
                $sid = (int) $pdo->lastInsertId();
            }
        }
        $slug = s_slug($titulo . ' ' . $cliente . ($anio ? ' ' . $anio : ''));
        $base = $slug; $n = 2;
        while (id_por_slug($pdo, 's_proyectos', $slug)) $slug = $base . '-' . $n++;
        $modulo = '1x1';
        foreach ($PORTADA as $v) if ($v[0] === $wp) $modulo = $v[3] . 'x' . min($v[4], 2);

        $pdo->prepare("INSERT INTO s_proyectos (cliente_id, serie_id, tipo_id, titulo, titulo_ficha, anio, slug, texto,
                modulo, estado, wp_id, ejemplo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'publicado', ?, 1)")
            ->execute([$cid, $sid, id_por_slug($pdo, 's_tipos', $tipo), $titulo, $titulo_ficha, $anio, $slug, $texto, $modulo, $wp]);
        $pid = (int) $pdo->lastInsertId();

        // Archivos: la portada primero (fuera de la galería si no está adjunta al proyecto), luego la galería
        // ordenada por nombre de archivo, como en el sitio actual.
        usort($medios, function ($a, $b) { return strnatcasecmp(basename($a['source_url']), basename($b['source_url'])); });
        $ins = $pdo->prepare('INSERT INTO s_medios (proyecto_id, tipo, archivo, alt, orden, galeria, origen) VALUES (?, ?, \'\', ?, ?, ?, ?)');
        $portada_mid = null;
        $orden = 1;
        $portada_id_wp = $portada['id'] ?? 0;
        if ($portada && !in_array($portada_id_wp, array_column($medios, 'id'), true)) {
            $ins->execute([$pid, 'imagen', (string) ($portada['alt_text'] ?? ''), 0, 0, $portada['source_url']]);
            $portada_mid = (int) $pdo->lastInsertId();
        }
        foreach ($medios as $m) {
            $video = strpos((string) $m['mime_type'], 'video/') === 0;
            $img = strpos((string) $m['mime_type'], 'image/') === 0;
            if (!$video && !$img) continue;
            $es_portada = (int) $m['id'] === (int) $portada_id_wp;
            $ins->execute([$pid, $video ? 'video' : 'imagen', (string) ($m['alt_text'] ?? ''), $es_portada ? 0 : $orden++, $es_portada ? 0 : 1, $m['source_url']]);
            if ($es_portada) $portada_mid = (int) $pdo->lastInsertId();
        }
        // Sin imagen destacada: la primera imagen de la galería hace de portada
        if (!$portada_mid) {
            $st = $pdo->prepare("SELECT id FROM s_medios WHERE proyecto_id = ? AND tipo = 'imagen' ORDER BY orden LIMIT 1");
            $st->execute([$pid]);
            $portada_mid = $st->fetchColumn() ?: null;
        }
        $pdo->prepare('UPDATE s_proyectos SET portada_id = ? WHERE id = ?')->execute([$portada_mid, $pid]);
        $pdo->commit();

        $pend = $pdo->prepare("SELECT id FROM s_medios WHERE proyecto_id = ? AND archivo = '' ORDER BY orden");
        $pend->execute([$pid]);
        responder(['ok' => true, 'proyecto' => $pid, 'medios' => array_map('intval', $pend->fetchAll(PDO::FETCH_COLUMN))]);
    }

    // Paso 2: descarga un archivo y genera sus variantes
    if ($accion === 'medio') {
        $id = (int) ($_POST['id'] ?? 0);
        $st = $pdo->prepare('SELECT * FROM s_medios WHERE id = ?');
        $st->execute([$id]);
        $m = $st->fetch();
        if (!$m) responder(['ok' => false, 'error' => 'Archivo no encontrado.']);
        if ($m['archivo'] !== '') responder(['ok' => true]);
        s_proteger_subidas();
        $dir = S_SUBIDAS . '/' . (int) $m['proyecto_id'];
        if (!is_dir($dir)) mkdir($dir, 0755, true);
        $tmp = tempnam(sys_get_temp_dir(), 'neg');
        $nombre = sprintf('%03d', $m['orden']) . '-' . substr(s_slug(pathinfo(parse_url($m['origen'], PHP_URL_PATH), PATHINFO_FILENAME)), 0, 60);

        if ($m['tipo'] === 'video') {
            if (!s_http($m['origen'], $tmp, VIDEO_MAX)) {
                $pdo->prepare('DELETE FROM s_medios WHERE id = ?')->execute([$id]);
                responder(['ok' => true, 'aviso' => 'Video omitido (no se pudo descargar o pesa más de 80 MB): ' . basename($m['origen'])]);
            }
            $arch = $nombre . '.mp4';
            rename($tmp, $dir . '/' . $arch);
            @chmod($dir . '/' . $arch, 0644);
            $pdo->prepare('UPDATE s_medios SET archivo = ? WHERE id = ?')->execute([$arch, $id]);
            $m['archivo'] = $arch;
            $av = s_optimizar_medio($pdo, $m);
            responder(['ok' => true] + ($av ? ['aviso' => $av] : []));
        }

        if (!s_http($m['origen'], $tmp)) {
            @unlink($tmp);
            responder(['ok' => false, 'error' => 'No se pudo descargar ' . basename($m['origen'])]);
        }
        $r = s_guardar_imagen($tmp, $dir, $nombre);
        @unlink($tmp);
        if (!$r) {
            $pdo->prepare('DELETE FROM s_medios WHERE id = ?')->execute([$id]);
            responder(['ok' => true, 'aviso' => 'Imagen omitida (formato no compatible): ' . basename($m['origen'])]);
        }
        $pdo->prepare('UPDATE s_medios SET archivo = ?, ancho = ?, alto = ? WHERE id = ?')->execute([$r[0], $r[1], $r[2], $id]);
        [$m['archivo'], $m['ancho'], $m['alto']] = $r;
        $av = s_optimizar_medio($pdo, $m);
        responder(['ok' => true] + ($av ? ['aviso' => $av] : []));
    }

    // Optimiza un archivo ya importado (variantes WebP, miniatura difusa, póster, GIF → MP4)
    if ($accion === 'optimizar') {
        $st = $pdo->prepare("SELECT * FROM s_medios WHERE id = ? AND archivo <> ''");
        $st->execute([(int) ($_POST['id'] ?? 0)]);
        $m = $st->fetch();
        if (!$m) responder(['ok' => false, 'error' => 'Archivo no encontrado.']);
        s_proteger_subidas();
        $av = s_optimizar_medio($pdo, $m);
        responder(['ok' => true] + ($av ? ['aviso' => $av] : []));
    }

    // Paso 3: arma la portada del prototipo con los ejemplos importados
    if ($accion === 'portada') {
        $pdo->beginTransaction();
        $pdo->exec('DELETE FROM s_ventanas');
        $ins = $pdo->prepare('INSERT INTO s_ventanas (proyecto_id, col, fila, ancho, alto) VALUES (?, ?, ?, ?, ?)');
        $st = $pdo->prepare('SELECT id FROM s_proyectos WHERE wp_id = ?');
        $n = 0;
        foreach ($PORTADA as [$wp, $c, $f, $w, $h]) {
            $st->execute([$wp]);
            if ($pid = $st->fetchColumn()) { $ins->execute([$pid, $c, $f, $w, $h]); $n++; }
        }
        $pdo->commit();
        responder(['ok' => true, 'ventanas' => $n]);
    }

    // Borra los ejemplos: proyectos, archivos, ventanas, y clientes y series que queden vacíos
    if ($accion === 'borrar') {
        if (empty($_POST['confirmo'])) { aviso('Falta marcar la confirmación.'); redirigir('sitio-ejemplos.php'); }
        $ids = $pdo->query('SELECT id FROM s_proyectos WHERE ejemplo = 1')->fetchAll(PDO::FETCH_COLUMN);
        $pdo->beginTransaction();
        $pdo->exec('UPDATE s_proyectos SET portada_id = NULL WHERE ejemplo = 1');
        $pdo->exec('DELETE FROM s_proyectos WHERE ejemplo = 1');
        $pdo->exec('DELETE FROM s_series WHERE id NOT IN (SELECT serie_id FROM s_proyectos WHERE serie_id IS NOT NULL)');
        $pdo->exec('DELETE FROM s_clientes WHERE id NOT IN (SELECT cliente_id FROM s_proyectos)');
        $pdo->commit();
        foreach ($ids as $id) s_borrar_archivos((int) $id);
        aviso('Ejemplos borrados: ' . count($ids) . ' proyecto(s) con sus archivos.');
        redirigir('sitio-ejemplos.php');
    }
    responder(['ok' => false, 'error' => 'Acción desconocida.']);
}

// Estado de cada ejemplo
$estado = [];
foreach ($pdo->query("SELECT p.wp_id, p.slug, COUNT(m.id) AS total, SUM(m.archivo = '') AS pendientes
        FROM s_proyectos p LEFT JOIN s_medios m ON m.proyecto_id = p.id WHERE p.wp_id IS NOT NULL GROUP BY p.id") as $f) {
    $estado[(int) $f['wp_id']] = $f;
}
$en_portada = array_column($PORTADA, 0);
$ventanas = (int) $pdo->query('SELECT COUNT(*) FROM s_ventanas')->fetchColumn();
$por_optimizar = array_map('intval', $pdo->query("SELECT id FROM s_medios WHERE archivo <> '' AND optimizado = 0 ORDER BY proyecto_id, orden")->fetchAll(PDO::FETCH_COLUMN));
$ffmpeg = s_ffmpeg();

$titulo = 'Ejemplos del sitio';
$actual = 'sitio';
require __DIR__ . '/inc/cabecera.php';
?>
<h1>Ejemplos del sitio</h1>
<p>Importa proyectos reales desde el sitio actual (negro.cl) para construir y probar el sitio nuevo: textos, imágenes y videos, clasificados con los tipos y rubros del prototipo. Después arma la portada de 4 × 6 del prototipo. Los proyectos quedan marcados como ejemplo y se pueden borrar todos juntos.</p>

<table class="tabla">
  <thead><tr><th>WordPress</th><th>Proyecto</th><th>Tipo · rubro</th><th>Portada</th><th>Estado</th></tr></thead>
  <tbody>
  <?php foreach ($EJEMPLOS as [$wp, $tit, $cli, $tipo, $rubro, $anio]): $s = $estado[$wp] ?? null; ?>
    <tr data-wp="<?= $wp ?>">
      <td class="mono"><?= $wp ?></td>
      <td><?= e($tit . ' / ' . $cli . ($anio ? ' · ' . $anio : '')) ?></td>
      <td><?= e(str_replace('-', ' ', $tipo) . ' · ' . str_replace('-', ' ', $rubro)) ?></td>
      <td><?= in_array($wp, $en_portada, true) ? 'Sí' : '' ?></td>
      <td class="estado"><?php
        if (!$s) echo 'Pendiente';
        elseif ((int) $s['pendientes'] > 0) echo 'Faltan ' . (int) $s['pendientes'] . ' de ' . (int) $s['total'] . ' archivos';
        else echo 'Importado · ' . (int) $s['total'] . ' archivos';
      ?></td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>

<p style="margin-top:1.5rem">
  <button class="boton" type="button" id="importar">Importar ejemplos y armar portada</button>
  <span class="nota" id="progreso"><?= $ventanas ? 'Portada armada: ' . $ventanas . ' ventanas.' : '' ?></span>
</p>
<p class="nota">Puede tardar unos minutos: descarga cerca de 200 archivos. Si se interrumpe, vuelve a presionar el botón y continúa donde quedó. <a href="../" target="_blank">Ver el sitio</a></p>
<ul class="nota" id="avisos"></ul>

<h2>Optimizar imágenes</h2>
<p>Genera para cada archivo ya importado las variantes WebP, la miniatura difusa de la carga progresiva y el póster de los GIF y videos. Los archivos que se importen desde ahora se optimizan solos.</p>
<p class="nota">ffmpeg en el servidor: <?= $ffmpeg ? 'disponible. Los GIF animados se convierten a MP4.' : 'no disponible. Los GIF animados se mantienen; el sitio muestra primero su póster y carga la animación solo cuando está a la vista.' ?></p>
<p>
  <button class="boton" type="button" id="optimizar"<?= $por_optimizar ? '' : ' disabled' ?>>Optimizar <?= count($por_optimizar) ?> archivo(s)</button>
  <span class="nota" id="prog-opt"></span>
</p>

<h2>Borrar ejemplos</h2>
<form method="post">
  <?= csrf_campo() ?>
  <input type="hidden" name="accion" value="borrar">
  <p>Borra definitivamente los proyectos de ejemplo, sus archivos y la portada. No se puede deshacer.</p>
  <p><label class="check"><input type="checkbox" name="confirmo" value="1"> Entiendo que el borrado es definitivo.</label></p>
  <button class="boton" type="submit">Borrar ejemplos</button>
</form>

<script>
(function () {
  const csrf = document.querySelector('meta[name=csrf]').content;
  const btn = document.getElementById('importar');
  const prog = document.getElementById('progreso');
  const avisos = document.getElementById('avisos');
  async function post(datos) {
    const fd = new FormData();
    fd.append('csrf', csrf);
    for (const k in datos) fd.append(k, datos[k]);
    const r = await fetch('sitio-ejemplos.php', { method: 'POST', body: fd });
    try { return await r.json(); } catch (e) { return { ok: false, error: 'Respuesta no válida del servidor (' + r.status + ').' }; }
  }
  function aviso(t) { const li = document.createElement('li'); li.textContent = t; avisos.appendChild(li); }
  btn.addEventListener('click', async function () {
    btn.disabled = true;
    const filas = [...document.querySelectorAll('tr[data-wp]')];
    let errores = 0;
    for (let i = 0; i < filas.length; i++) {
      const tr = filas[i], celda = tr.querySelector('.estado');
      prog.textContent = 'Proyecto ' + (i + 1) + ' de ' + filas.length + '…';
      const r = await post({ accion: 'proyecto', wp: tr.dataset.wp });
      if (!r.ok) { celda.textContent = 'Error'; aviso(r.error); errores++; continue; }
      const total = r.medios.length;
      for (let j = 0; j < total; j++) {
        celda.textContent = 'Descargando ' + (j + 1) + ' de ' + total + '…';
        let m = await post({ accion: 'medio', id: r.medios[j] });
        if (!m.ok) m = await post({ accion: 'medio', id: r.medios[j] }); // un reintento
        if (!m.ok) { aviso(m.error); errores++; }
        if (m.aviso) aviso(m.aviso);
      }
      celda.textContent = 'Importado';
    }
    const p = await post({ accion: 'portada' });
    prog.textContent = p.ok ? 'Listo. Portada armada: ' + p.ventanas + ' ventanas.' + (errores ? ' Hubo ' + errores + ' error(es): vuelve a presionar el botón para reintentar.' : '') : p.error;
    btn.disabled = false;
  });

  const ids = <?= json_encode($por_optimizar) ?>;
  const bo = document.getElementById('optimizar'), po = document.getElementById('prog-opt');
  bo.addEventListener('click', async function () {
    bo.disabled = true;
    for (let i = 0; i < ids.length; i++) {
      po.textContent = 'Archivo ' + (i + 1) + ' de ' + ids.length + '…';
      let r = await post({ accion: 'optimizar', id: ids[i] });
      if (!r.ok) r = await post({ accion: 'optimizar', id: ids[i] });
      if (!r.ok) aviso(r.error);
      if (r.aviso) aviso(r.aviso);
    }
    po.textContent = 'Listo. Recarga esta página para ver si quedó algo pendiente.';
  });
})();
</script>
<?php require __DIR__ . '/inc/pie.php';
