<?php
// Funciones del sitio público (index.php en la raíz) y del módulo Sitio del panel.
// No inicia sesión: el sitio público la carga sin bootstrap.php.

require_once __DIR__ . '/funciones.php';

// Carpeta de archivos del sitio (excluida de git y del despliegue FTP)
define('S_SUBIDAS', RAIZ . '/subidas/sitio');
define('S_SUBIDAS_URL', 'subidas/sitio');

// Anchos de las variantes de cada imagen, en JPG y WebP (el original se guarda con lado mayor de 2400 px)
const S_TAMANOS = [600, 1200, 1600];
const S_LADO_MAX = 2400;

// Textos y datos fijos del sitio. Pasan al panel (Páginas y contacto) en una etapa siguiente.
const S_TEXTOS = [
    'bajada'   => 'Estudio de diseño y comunicaciones. Integramos estrategia, contenidos y diseño para resolver desafíos complejos y hacer que nuestros clientes y sus proyectos destaquen.',
    'lugar'    => 'Santiago – Puerto Varas',
    'contactos' => [
        ['email' => 'jose.soto@negro.cl', 'telefono' => '+569 8129 9464', 'whatsapp' => '+569 6226 6071'],
        ['email' => 'luis.rojas@negro.cl', 'telefono' => '+569 9327 4451'],
    ],
    'redes' => [
        'Instagram' => 'https://www.instagram.com/negro.diseno/',
        'LinkedIn'  => 'https://www.linkedin.com/company/negro---estudio-de-dise%C3%B1o/',
        'Behance'   => 'https://www.behance.net/estudio_negro',
    ],
    'menu' => [
        'Servicios' => 'https://negro.cl/servicios/',
        'Nosotros'  => 'https://negro.cl/nosotros/',
    ],
];

// Conexión para el sitio público: null si el sitio aún no está instalado o la base no responde
function s_db(): ?PDO
{
    static $pdo = false;
    if ($pdo !== false) return $pdo;
    $pdo = null;
    if (!is_file(ARCHIVO_CONFIG)) return null;
    require_once ARCHIVO_CONFIG;
    try {
        $pdo = conectar(DB_HOST, DB_NAME, DB_USER, DB_PASS);
        migrar($pdo);
    } catch (Throwable $ex) {
        $pdo = null;
    }
    return $pdo;
}

function s_slug(string $texto): string
{
    $t = mb_strtolower(trim($texto), 'UTF-8');
    $t = strtr($t, ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n',
                    'à' => 'a', 'è' => 'e', 'ì' => 'i', 'ò' => 'o', 'ù' => 'u', 'ç' => 'c']);
    $t = preg_replace('/[^a-z0-9]+/', '-', $t);
    return trim($t, '-') ?: 'proyecto';
}

// Nombre de una variante: «004-foto.jpg» → «004-foto-600.webp» ($ancho null = tamaño completo)
function s_variante(string $arch, ?int $ancho, string $ext): string
{
    return preg_replace('/\.\w+$/', '', $arch) . ($ancho ? '-' . $ancho : '') . '.' . $ext;
}

function s_url_archivo($carpeta, string $arch): string
{
    return S_SUBIDAS_URL . '/' . $carpeta . '/' . $arch;
}

// Carpeta de un medio dentro de subidas/sitio: el id del proyecto, o paginas/<id> para las imágenes de las páginas
function s_carpeta(array $m): string
{
    return isset($m['pagina_id']) ? 'paginas/' . (int) $m['pagina_id'] : (string) (int) $m['proyecto_id'];
}

// URL del archivo principal de un medio (imagen, GIF o video)
function s_url_medio(array $m): string
{
    return s_url_archivo(s_carpeta($m), $m['archivo']);
}

/* Datos de un medio para el sitio público:
   - src/srcset (JPG) y webp (srcset WebP) de la imagen fija: la foto, o el póster de un GIF o video;
   - lqip (miniatura difusa) y color, para la carga progresiva;
   - anim: URL del GIF o MP4 que reemplaza a la imagen fija cuando está a la vista. */
function s_img(array $m): array
{
    $pid = s_carpeta($m);
    $arch = $m['archivo'];
    $poster = $m['poster'] ?? '';
    $es_gif = (bool) preg_match('/\.gif$/i', $arch);
    $es_video = ($m['tipo'] ?? 'imagen') === 'video';
    $fija = $poster !== '' ? $poster : (($es_gif || $es_video) ? '' : $arch);
    $anim = ($es_gif || $es_video) ? s_url_archivo($pid, $arch) : '';
    $w = (int) $m['ancho'];
    $r = [
        'src' => '', 'srcset' => '', 'webp' => '', 'w' => $w, 'h' => (int) $m['alto'], 'alt' => $m['alt'] ?? '',
        'lqip' => $m['lqip'] ?? '', 'color' => $m['color'] ?? '',
        'anim' => $anim, 'animTipo' => $anim ? ($es_gif ? 'gif' : 'mp4') : '',
    ];
    if ($fija === '') {
        // GIF aún sin optimizar: se muestra tal cual
        if ($es_gif) { $r['src'] = $anim; $r['anim'] = ''; $r['animTipo'] = ''; }
        return $r;
    }
    $jpg = []; $webp = [];
    foreach (S_TAMANOS as $t) {
        if ($w > $t) {
            $jpg[] = s_url_archivo($pid, s_variante($fija, $t, 'jpg')) . ' ' . $t . 'w';
            $webp[] = s_url_archivo($pid, s_variante($fija, $t, 'webp')) . ' ' . $t . 'w';
        }
    }
    $jpg[] = s_url_archivo($pid, $fija) . ' ' . $w . 'w';
    $webp[] = s_url_archivo($pid, s_variante($fija, null, 'webp')) . ' ' . $w . 'w';
    $r['src'] = $w > 1200 ? s_url_archivo($pid, s_variante($fija, 1200, 'jpg')) : s_url_archivo($pid, $fija);
    $r['srcset'] = $w ? implode(', ', $jpg) : '';
    $r['webp'] = (!empty($m['webp']) && $w) ? implode(', ', $webp) : '';
    return $r;
}

// HTML de un medio con carga progresiva (ficha). $B: ruta base del sitio.
function s_medio_html(array $m, string $B, string $sizes, bool $lazy, string $attr = ''): string
{
    $im = s_img($m);
    $pre = function ($set) use ($B) { return preg_replace('/(^|, )/', '$1' . $B, $set); };
    $estilo = s_estilo_carga($im);
    $ratio = ($im['w'] && $im['h']) ? ' style="aspect-ratio:' . $im['w'] . '/' . $im['h'] . ';' . $estilo . '"' : ($estilo ? ' style="' . $estilo . '"' : '');
    $h = '<figure' . $attr . ' class="medio carga' . ($im['lqip'] ? ' con-lqip' : '') . ($im['src'] === '' ? ' sin-fija' : '') . '"' . $ratio . '>';
    if ($im['src'] !== '') {
        $h .= '<picture>';
        if ($im['webp']) $h .= '<source type="image/webp" srcset="' . e($pre($im['webp'])) . '" sizes="' . $sizes . '">';
        $h .= '<img src="' . e($B . $im['src']) . '"' . ($im['srcset'] ? ' srcset="' . e($pre($im['srcset'])) . '" sizes="' . $sizes . '"' : '')
            . ($im['w'] ? ' width="' . $im['w'] . '" height="' . $im['h'] . '"' : '') . ' alt="' . e($im['alt']) . '"'
            . ($lazy ? ' loading="lazy"' : '') . ' decoding="async"></picture>';
    }
    if ($im['anim']) {
        $h .= ' <span hidden data-anim="' . e($B . $im['anim']) . '" data-anim-tipo="' . $im['animTipo'] . '"></span>';
    }
    return $h . '</figure>';
}

// Variables CSS de la carga progresiva: miniatura difusa y color promedio
function s_estilo_carga(array $im): string
{
    $s = '';
    if ($im['color']) $s .= '--color:' . $im['color'] . ';';
    if ($im['lqip']) $s .= "--lqip:url('" . $im['lqip'] . "');";
    return $s;
}

// Texto plano del primer párrafo, para la vista lista
function s_resumen(?string $html, int $max = 320): string
{
    if (!$html) return '';
    if (preg_match('/<p>(.*?)<\/p>/s', $html, $m)) {
        $t = trim(html_entity_decode(strip_tags($m[1]), ENT_QUOTES, 'UTF-8'));
        if (mb_strlen($t) > $max) $t = rtrim(mb_substr($t, 0, $max - 1)) . '…';
        return $t;
    }
    return '';
}

/* Todo lo que necesita el home: listas de filtros, proyectos publicados y ventanas de la portada. */
function s_datos_home(PDO $pdo): array
{
    $tipos = $pdo->query('SELECT id, nombre, slug FROM s_tipos WHERE visible = 1 ORDER BY orden, nombre')->fetchAll();
    $rubros = $pdo->query('SELECT id, nombre, slug FROM s_rubros WHERE visible = 1 ORDER BY orden, nombre')->fetchAll();
    $tipo_slug = array_column($tipos, 'slug', 'id');
    $rubro_slug = array_column($rubros, 'slug', 'id');

    $filas = $pdo->query("SELECT p.id, p.slug, p.titulo, p.anio, p.tipo_id, COALESCE(p.rubro_id, c.rubro_id) AS rubro_id,
            p.serie_id, p.modulo, p.foco_x, p.foco_y, p.orden_lista, p.texto, c.nombre AS cliente,
            m.id AS m_id, m.proyecto_id, m.tipo, m.archivo, m.poster, m.ancho, m.alto, m.alt, m.lqip, m.color, m.webp
        FROM s_proyectos p
        JOIN s_clientes c ON c.id = p.cliente_id
        LEFT JOIN s_medios m ON m.id = p.portada_id AND m.archivo <> ''
        WHERE p.estado = 'publicado'
        ORDER BY p.anio IS NULL, p.anio DESC, p.orden, p.id DESC")->fetchAll();

    $proyectos = [];
    foreach ($filas as $f) {
        $proyectos[] = [
            'id'      => (int) $f['id'],
            'slug'    => $f['slug'],
            'titulo'  => $f['titulo'],
            'cliente' => $f['cliente'],
            'anio'    => $f['anio'] ? (int) $f['anio'] : null,
            'tipo'    => $tipo_slug[$f['tipo_id']] ?? null,
            'rubro'   => $rubro_slug[$f['rubro_id']] ?? null,
            'serie'   => $f['serie_id'] ? (int) $f['serie_id'] : null,
            'modulo'  => $f['modulo'],
            'ol'      => (int) $f['orden_lista'],
            'foco'    => [(int) $f['foco_x'], (int) $f['foco_y']],
            'img'     => $f['m_id'] ? s_img($f) : null,
            'resumen' => s_resumen($f['texto']),
        ];
    }

    $ventanas = [];
    $st = $pdo->query("SELECT v.proyecto_id AS p, v.col, v.fila, v.ancho AS vw, v.alto AS vh, v.foco_x, v.foco_y,
            m.id AS m_id, m.proyecto_id, m.tipo, m.archivo, m.poster, m.ancho, m.alto, m.alt, m.lqip, m.color, m.webp
        FROM s_ventanas v
        JOIN s_proyectos p ON p.id = v.proyecto_id AND p.estado = 'publicado'
        LEFT JOIN s_medios m ON m.id = v.medio_id AND m.archivo <> ''
        WHERE v.borrador = 0
        ORDER BY v.fila, v.col");
    foreach ($st as $v) {
        $ventanas[] = [
            'p'    => (int) $v['p'],
            'c'    => (int) $v['col'], 'r' => (int) $v['fila'],
            'w'    => (int) $v['vw'], 'h' => (int) $v['vh'],
            'img'  => $v['m_id'] ? s_img($v) : null,
            'foco' => $v['foco_x'] !== null ? [(int) $v['foco_x'], (int) $v['foco_y']] : null,
        ];
    }

    return [
        'tipos'     => array_map(function ($t) { return ['slug' => $t['slug'], 'nombre' => $t['nombre']]; }, $tipos),
        'rubros'    => array_map(function ($r) { return ['slug' => $r['slug'], 'nombre' => $r['nombre']]; }, $rubros),
        'proyectos' => $proyectos,
        'ventanas'  => $ventanas,
    ];
}

/* Ficha de un proyecto publicado (o de cualquier estado si $todos, para la vista previa del panel). */
function s_ficha(PDO $pdo, string $slug, bool $todos = false): ?array
{
    $st = $pdo->prepare("SELECT p.*, c.nombre AS cliente, t.nombre AS tipo_nombre, t.slug AS tipo_slug,
            r.nombre AS rubro_nombre, r.slug AS rubro_slug
        FROM s_proyectos p
        JOIN s_clientes c ON c.id = p.cliente_id
        LEFT JOIN s_tipos t ON t.id = p.tipo_id
        LEFT JOIN s_rubros r ON r.id = COALESCE(p.rubro_id, c.rubro_id)
        WHERE p.slug = ?" . ($todos ? '' : " AND p.estado = 'publicado'"));
    $st->execute([$slug]);
    $p = $st->fetch();
    if (!$p) return null;

    $st = $pdo->prepare("SELECT * FROM s_medios WHERE proyecto_id = ? AND galeria = 1 AND pendiente = 0 AND archivo <> '' ORDER BY orden, id");
    $st->execute([$p['id']]);
    $p['medios'] = $st->fetchAll();

    $p['ediciones'] = [];
    if ($p['serie_id']) {
        $st = $pdo->prepare("SELECT slug, anio FROM s_proyectos WHERE serie_id = ? AND estado = 'publicado' ORDER BY anio");
        $st->execute([$p['serie_id']]);
        $p['ediciones'] = $st->fetchAll();
    }
    return $p;
}

/* ---------- Ajustes y páginas ---------- */

// Ajuste del sitio guardado en la tabla ajustes (valor JSON); $def si no existe
function s_ajuste(PDO $pdo, string $clave, $def = null)
{
    $st = $pdo->prepare('SELECT valor FROM ajustes WHERE clave = ?');
    $st->execute([$clave]);
    $v = $st->fetchColumn();
    if ($v === false || $v === null) return $def;
    $d = json_decode($v, true);
    return $d === null ? $def : $d;
}

function s_ajuste_guardar(PDO $pdo, string $clave, $valor): void
{
    if ($valor === null) { $pdo->prepare('DELETE FROM ajustes WHERE clave = ?')->execute([$clave]); return; }
    $pdo->prepare('INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)')
        ->execute([$clave, json_encode($valor, JSON_UNESCAPED_UNICODE)]);
}

// Bajada de la portada: la publicada desde el panel o, si no hay, la de S_TEXTOS
function s_bajada(?PDO $pdo): string
{
    $b = $pdo ? s_ajuste($pdo, 'sitio_bajada') : null;
    return is_string($b) && trim($b) !== '' ? $b : S_TEXTOS['bajada'];
}

// Pie del sitio (lugar, contactos y redes): el publicado desde el panel o, si no hay, el de S_TEXTOS
function s_pie(?PDO $pdo): array
{
    $def = ['lugar' => S_TEXTOS['lugar'], 'contactos' => S_TEXTOS['contactos'], 'redes' => S_TEXTOS['redes']];
    $p = $pdo ? s_ajuste($pdo, 'sitio_pie') : null;
    return is_array($p) ? $p + $def : $def;
}

// Páginas publicadas, en el orden del menú
function s_paginas_menu(?PDO $pdo): array
{
    if (!$pdo) return [];
    try {
        $r = $pdo->query("SELECT id, titulo, slug, enlace, orden, texto, bloques FROM s_paginas WHERE estado = 'publicado' ORDER BY orden, id")->fetchAll();
        // Página sin contenido propio: el menú lleva a su enlace externo (si tiene)
        foreach ($r as &$p) { if (!s_pagina_vacia($p)) $p['enlace'] = ''; unset($p['texto'], $p['bloques']); }
        return $r;
    } catch (Throwable $e) { return []; }
}

// Logo del sitio: el subido en el panel (ajustes.sitio_logo) o el original del repositorio. Rutas relativas a la raíz.
const S_LOGO_ORIGINAL = ['src' => 'panel/assets/img/logo-negro.png', 'w' => 362, 'h' => 96];
function s_logo(?PDO $pdo, $valor = false): array
{
    if ($valor === false) {
        if (!$pdo) return S_LOGO_ORIGINAL;
        try { $valor = s_ajuste($pdo, 'sitio_logo'); } catch (Throwable $e) { return S_LOGO_ORIGINAL; }
    }
    if (!is_array($valor) || empty($valor['archivo']) || !is_file(S_SUBIDAS . '/logo/' . basename($valor['archivo']))) return S_LOGO_ORIGINAL;
    return ['src' => S_SUBIDAS_URL . '/logo/' . basename($valor['archivo']), 'w' => (int) $valor['w'], 'h' => (int) $valor['h']];
}

// Ancho de la bajada en columnas de una grilla de 12 (null = el ancho original, 993 px)
function s_bajada_cols(?PDO $pdo): ?int
{
    if (!$pdo) return null;
    try { $v = s_ajuste($pdo, 'sitio_bajada_cols'); } catch (Throwable $e) { return null; }
    return is_numeric($v) && $v >= 1 && $v <= 12 ? (int) $v : null;
}

// Posición de Contacto en el menú: va después de las páginas con orden ≤ este valor (null = al final)
function s_contacto_umbral(?PDO $pdo): ?int
{
    if (!$pdo) return null;
    try { $v = s_ajuste($pdo, 'sitio_contacto'); } catch (Throwable $e) { return null; }
    return is_numeric($v) ? (int) $v : null;
}

function s_pagina(PDO $pdo, string $slug): ?array
{
    $st = $pdo->prepare("SELECT * FROM s_paginas WHERE slug = ? AND estado = 'publicado'");
    $st->execute([$slug]);
    return $st->fetch() ?: null;
}

/* ---------- Páginas armadas con bloques ----------
   Estructura (JSON): [ { "fh": 1, "b": [ {"t":"titulo","w":4,"txt":"…","e":"t1"}, {"t":"texto","w":3,"html":"<p>…</p>","e":"normal"},
   {"t":"imagen","w":1,"m":12,"alt":"…","fi":1} ] }, … ]
   Cada fila es una grilla de 4 columnas; w = columnas del bloque (la suma de una fila no pasa de 4).
   fh = filete horizontal sobre la fila (entre ella y la anterior); fi = filete vertical a la izquierda del bloque.
   Título: {"t":"titulo","txt","ante","baj","e"} = antetítulo, título y bajada en el mismo bloque; e = t1 (h2) o t2 (h3).
   Texto: e = normal, destacado o nota. Espacio: {"t":"espacio","w","a"} = columna o fila en blanco; a = auto, s, m, l (alto). */
const S_ESTILOS_TITULO = ['t1' => 'Título', 't2' => 'Subtítulo'];
const S_ALTOS_ESPACIO = ['auto' => 'Alto de la fila', 's' => 'Pequeño', 'm' => 'Mediano', 'l' => 'Grande'];
const S_ESTILOS_TEXTO = ['normal' => 'Texto normal', 'destacado' => 'Destacado', 'nota' => 'Nota'];
function s_bloques_normalizar($filas, array $medios_validos = null): array
{
    $r = [];
    $fh_pend = 0;
    foreach (is_array($filas) ? $filas : [] as $f) {
        $bs = []; $suma = 0;
        $crudos = array_values((array) ($f['b'] ?? []));
        // Fila que era solo un filete (formato anterior): pasa a filete sobre la fila siguiente
        if ($crudos && !array_filter($crudos, function ($b) { return ($b['t'] ?? '') !== 'filete'; })) { $fh_pend = 1; continue; }
        $crudos = array_values(array_filter($crudos, function ($b) { return ($b['t'] ?? '') !== 'filete'; }));
        // Formato anterior (grilla de 12): se pasa a 4 columnas
        if (array_sum(array_map(function ($b) { return (int) ($b['w'] ?? 0); }, $crudos)) > 4) {
            foreach ($crudos as &$b) $b['w'] = max(1, (int) round(((int) ($b['w'] ?? 12)) / 3));
            unset($b);
        }
        foreach ($crudos as $b) {
            $w = max(1, min(4, (int) ($b['w'] ?? 4)));
            if ($suma + $w > 4) $w = 4 - $suma;
            if ($w < 1) break;
            $fi = !empty($b['fi']) && $suma > 0 ? 1 : 0;
            $t = $b['t'] ?? '';
            if ($t === 'imagen') {
                $m = (int) ($b['m'] ?? 0);
                if ($m && $medios_validos !== null && !in_array($m, $medios_validos, true)) $m = 0;
                $bs[] = ['t' => 'imagen', 'w' => $w, 'm' => $m, 'alt' => mb_substr(trim((string) ($b['alt'] ?? '')), 0, 255), 'fi' => $fi];
            } elseif ($t === 'titulo') {
                $linea = function ($v) { return mb_substr(trim(preg_replace('/\s+/u', ' ', strip_tags((string) $v))), 0, 300); };
                $txt = $linea($b['txt'] ?? ''); $ante = $linea($b['ante'] ?? ''); $baj = $linea($b['baj'] ?? '');
                $e = $b['e'] ?? 't1';
                if ($e === 'ante') { $ante = $ante !== '' ? $ante : $txt; $txt = ''; }   // formato anterior
                if (!isset(S_ESTILOS_TITULO[$e])) $e = 't1';
                $bs[] = ['t' => 'titulo', 'w' => $w, 'ante' => $ante, 'txt' => $txt, 'baj' => $baj, 'e' => $e, 'fi' => $fi];
            } elseif ($t === 'espacio') {
                $a = isset(S_ALTOS_ESPACIO[$b['a'] ?? '']) ? $b['a'] : 'auto';
                $bs[] = ['t' => 'espacio', 'w' => $w, 'a' => $a, 'fi' => $fi];
            } else {
                [, $html] = s_limpiar_html((string) ($b['html'] ?? ''), false);
                $e = isset(S_ESTILOS_TEXTO[$b['e'] ?? '']) ? $b['e'] : 'normal';
                $bs[] = ['t' => 'texto', 'w' => $w, 'html' => $html, 'e' => $e, 'fi' => $fi];
            }
            $suma += $w;
        }
        if ($bs) {
            $r[] = ['fh' => ($fh_pend || !empty($f['fh'])) && $r ? 1 : 0, 'b' => $bs];
            $fh_pend = 0;
        }
    }
    return $r;
}

// Texto de todos los bloques (para el resumen y la regla «sin texto, el menú lleva al enlace externo»)
function s_bloques_texto(array $filas): string
{
    $t = '';
    foreach ($filas as $f) foreach ($f['b'] as $b) {
        if ($b['t'] === 'texto') $t .= $b['html'];
        elseif ($b['t'] === 'titulo') foreach (['ante', 'txt', 'baj'] as $k) if (($b[$k] ?? '') !== '') $t .= '<p>' . htmlspecialchars($b[$k], ENT_QUOTES, 'UTF-8') . '</p>';
    }
    return $t;
}

function s_bloques_medios(array $filas): array
{
    $ids = [];
    foreach ($filas as $f) foreach ($f['b'] as $b) if ($b['t'] === 'imagen' && !empty($b['m'])) $ids[] = (int) $b['m'];
    return array_values(array_unique($ids));
}

// HTML público de una página armada con bloques
function s_bloques_html(PDO $pdo, array $filas, string $B): string
{
    $ids = s_bloques_medios($filas);
    $M = [];
    if ($ids) {
        $st = $pdo->query('SELECT * FROM s_pag_medios WHERE id IN (' . implode(',', array_map('intval', $ids)) . ')');
        foreach ($st as $m) $M[(int) $m['id']] = $m;
    }
    $h = '<div class="pag-filas">';
    $primera = true;
    foreach (s_bloques_normalizar($filas) as $f) {
        if (!empty($f['fh'])) $h .= '<hr class="pag-sep">';
        $h .= '<div class="pag-fila">';
        foreach ($f['b'] as $b) {
            $col = ' style="--w:' . (int) $b['w'] . '"';
            $cl = 'pag-b' . (!empty($b['fi']) ? ' pag-fi' : '');
            if ($b['t'] === 'espacio') {
                $h .= '<div class="' . $cl . ' pag-espacio pag-esp-' . $b['a'] . '"' . $col . ' aria-hidden="true"></div>';
            } elseif ($b['t'] === 'titulo') {
                $x = function ($v) { return htmlspecialchars($v, ENT_QUOTES, 'UTF-8'); };
                $tag = $b['e'] === 't2' ? 'h3' : 'h2';
                $h .= '<div class="' . $cl . ' pag-titulo"' . $col . '>'
                    . ($b['ante'] !== '' ? '<p class="pag-ante">' . $x($b['ante']) . '</p>' : '')
                    . ($b['txt'] !== '' ? '<' . $tag . ' class="pag-' . $b['e'] . '">' . $x($b['txt']) . '</' . $tag . '>' : '')
                    . ($b['baj'] !== '' ? '<p class="pag-baj">' . $x($b['baj']) . '</p>' : '')
                    . '</div>';
            } elseif ($b['t'] === 'texto') {
                $vacio = trim(strip_tags($b['html'])) === '';
                $h .= '<div class="' . $cl . ($vacio ? '' : ' pag-texto pag-' . $b['e'] . ' ficha-prosa') . '"' . $col . '>' . ($vacio ? '' : $b['html']) . '</div>';
            } elseif (isset($M[$b['m']])) {
                $m = $M[$b['m']] + ['alt' => $b['alt']];
                $sizes = '(max-width: 759px) 100vw, ' . round($b['w'] / 4 * 100) . 'vw';
                $h .= '<div class="' . $cl . ' pag-img"' . $col . '>' . s_medio_html($m, $B, $sizes, !$primera) . '</div>';
                $primera = false;
            } else {
                $h .= '<div class="' . $cl . '"' . $col . '></div>';
            }
        }
        $h .= '</div>';
    }
    return $h . '</div>';
}

// Página sin texto ni imágenes
function s_pagina_vacia(array $p): bool
{
    $filas = s_pagina_bloques($p['bloques'] ?? null, $p['texto'] ?? '');
    return trim(strip_tags(s_bloques_texto($filas))) === '' && !s_bloques_medios($filas);
}

// Bloques de una página: los guardados o, si no hay, su texto antiguo como un solo bloque a todo el ancho
function s_pagina_bloques(?string $json, ?string $texto): array
{
    $b = $json ? json_decode($json, true) : null;
    if (is_array($b)) return $b;
    return trim((string) $texto) !== '' ? [['b' => [['t' => 'texto', 'w' => 4, 'html' => (string) $texto]]]] : [];
}

/* ---------- Imágenes ---------- */

// Guarda una imagen descargada o subida como JPG con lado mayor ≤ 2400 px y genera sus variantes.
// Los GIF se guardan tal cual (pueden ser animados); s_optimizar_medio() les crea póster o los pasa a MP4.
// Devuelve [archivo, ancho, alto] o null si no es imagen.
function s_guardar_imagen(string $tmp, string $dir, string $base): ?array
{
    $info = @getimagesize($tmp);
    if (!$info) return null;
    [$w, $h, $tipo] = $info;
    if (!is_dir($dir)) mkdir($dir, 0755, true);

    if ($tipo === IMAGETYPE_GIF) {
        $arch = $base . '.gif';
        copy($tmp, $dir . '/' . $arch);
        return [$arch, $w, $h];
    }
    $im = s_abrir_imagen($tmp, $tipo);
    if (!$im) return null;
    $arch = $base . '.jpg';
    [$w, $h] = s_guardar_jpg($im, $dir . '/' . $arch);
    return [$arch, $w, $h];
}

function s_abrir_imagen(string $ruta, ?int $tipo = null)
{
    @ini_set('memory_limit', '512M');
    if ($tipo === null) { $i = @getimagesize($ruta); if (!$i) return false; $tipo = $i[2]; }
    switch ($tipo) {
        case IMAGETYPE_JPEG: return @imagecreatefromjpeg($ruta);
        case IMAGETYPE_PNG:  return @imagecreatefrompng($ruta);
        case IMAGETYPE_GIF:  return @imagecreatefromgif($ruta); // primer cuadro
        case IMAGETYPE_WEBP: return function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($ruta) : false;
    }
    return false;
}

// Asienta transparencias sobre el fondo del sitio, reduce a 2400 px y guarda el JPG. Libera $im.
function s_guardar_jpg($im, string $destino): array
{
    $w = imagesx($im); $h = imagesy($im);
    $fondo = imagecreatetruecolor($w, $h);
    imagefill($fondo, 0, 0, imagecolorallocate($fondo, 0xF7, 0xF6, 0xF2));
    imagecopy($fondo, $im, 0, 0, 0, 0, $w, $h);
    imagedestroy($im);
    $im = $fondo;
    $esc = min(1, S_LADO_MAX / max($w, $h));
    if ($esc < 1) {
        $nw = (int) round($w * $esc); $nh = (int) round($h * $esc);
        $im = s_redimensionar($im, $w, $h, $nw, $nh);
        $w = $nw; $h = $nh;
    }
    imagejpeg($im, $destino, 84);
    imagedestroy($im);
    return [$w, $h];
}

/* Variantes de una imagen fija ya guardada en JPG: 600/1200/1600 px en JPG y WebP, WebP del tamaño completo,
   miniatura difusa (lqip, 16 px, data URI) y color promedio. Devuelve [ancho, alto, lqip, color, webp]. */
function s_variantes(string $dir, string $arch): ?array
{
    $im = s_abrir_imagen($dir . '/' . $arch, IMAGETYPE_JPEG);
    if (!$im) return null;
    $w = imagesx($im); $h = imagesy($im);
    $webp = function_exists('imagewebp');
    if ($webp) imagewebp($im, $dir . '/' . s_variante($arch, null, 'webp'), 80);
    foreach (S_TAMANOS as $tw) {
        if ($w <= $tw) continue;
        $th = (int) round($h * $tw / $w);
        $v = s_redimensionar($im, $w, $h, $tw, $th, false);
        imagejpeg($v, $dir . '/' . s_variante($arch, $tw, 'jpg'), 80);
        if ($webp) imagewebp($v, $dir . '/' . s_variante($arch, $tw, 'webp'), 78);
        imagedestroy($v);
    }
    // Miniatura para la carga progresiva: 16 px en el lado mayor, PNG (más liviano que JPG a este tamaño)
    $lw = $w >= $h ? 16 : max(3, (int) round(16 * $w / $h));
    $lh = $w >= $h ? max(3, (int) round(16 * $h / $w)) : 16;
    $mini = s_redimensionar($im, $w, $h, $lw, $lh, false);
    ob_start(); imagepng($mini, null, 9); $lqip = 'data:image/png;base64,' . base64_encode(ob_get_clean());
    $uno = s_redimensionar($mini, $lw, $lh, 1, 1);
    $rgb = imagecolorat($uno, 0, 0);
    $color = sprintf('#%02x%02x%02x', ($rgb >> 16) & 255, ($rgb >> 8) & 255, $rgb & 255);
    imagedestroy($uno);
    imagedestroy($im);
    return [$w, $h, $lqip, $color, $webp ? 1 : 0];
}

function s_redimensionar($im, int $w, int $h, int $nw, int $nh, bool $liberar = true)
{
    $n = imagecreatetruecolor($nw, $nh);
    imagecopyresampled($n, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
    if ($liberar) imagedestroy($im);
    return $n;
}

/* ffmpeg en el servidor (si el hosting lo tiene y permite exec). Con él, los GIF animados pasan a MP4
   (10 a 20 veces más livianos) y los videos obtienen póster. Sin él, los GIF se mantienen y el sitio los
   carga solo cuando están a la vista, después de mostrar su póster. */
function s_ffmpeg(): ?string
{
    static $r = false;
    if ($r !== false) return $r;
    $r = null;
    $deshab = array_map('trim', explode(',', (string) ini_get('disable_functions')));
    if (!function_exists('exec') || in_array('exec', $deshab, true)) return $r;
    foreach (['ffmpeg', '/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/opt/bin/ffmpeg'] as $c) {
        $o = []; $code = 1;
        @exec(escapeshellcmd($c) . ' -hide_banner -version 2>&1', $o, $code);
        if ($code === 0) { $r = $c; break; }
    }
    return $r;
}

function s_ffmpeg_correr(string $args): bool
{
    $f = s_ffmpeg();
    if (!$f) return false;
    $o = []; $code = 1;
    @exec(escapeshellcmd($f) . ' -hide_banner -loglevel error -y ' . $args . ' 2>&1', $o, $code);
    return $code === 0;
}

/* Optimiza un medio ya descargado: variantes y miniatura difusa; póster de GIF y videos; GIF → MP4 si hay ffmpeg.
   Actualiza la fila en s_medios. Devuelve un aviso o ''. */
function s_optimizar_medio(PDO $pdo, array $m): string
{
    $dir = S_SUBIDAS . '/' . s_carpeta($m);
    $tabla = isset($m['pagina_id']) ? 's_pag_medios' : 's_medios';
    $arch = $m['archivo'];
    if ($arch === '' || !is_file($dir . '/' . $arch)) return 'Archivo no encontrado: ' . $arch;
    $base = preg_replace('/\.\w+$/', '', $arch);
    $tipo = $m['tipo'];
    $poster = $m['poster'];
    $aviso = '';
    @set_time_limit(300);

    if ($tipo === 'imagen' && preg_match('/\.gif$/i', $arch)) {
        // Póster: primer cuadro del GIF
        $im = s_abrir_imagen($dir . '/' . $arch, IMAGETYPE_GIF);
        if ($im) { s_guardar_jpg($im, $dir . '/' . $base . '-poster.jpg'); $poster = $base . '-poster.jpg'; }
        if (s_ffmpeg_correr('-i ' . escapeshellarg($dir . '/' . $arch) . ' -movflags +faststart -pix_fmt yuv420p'
                . ' -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -c:v libx264 -preset veryfast -crf 23 -an '
                . escapeshellarg($dir . '/' . $base . '.mp4'))) {
            $tipo = 'video';
            $arch = $base . '.mp4';
            @unlink($dir . '/' . $base . '.gif');
        } else {
            $aviso = 'GIF animado sin convertir a MP4 (el servidor no tiene ffmpeg): ' . $m['archivo'];
        }
    } elseif ($tipo === 'video' && $poster === '') {
        if (s_ffmpeg_correr('-ss 0.5 -i ' . escapeshellarg($dir . '/' . $arch) . ' -frames:v 1 -q:v 3 ' . escapeshellarg($dir . '/' . $base . '-poster.jpg'))) {
            $poster = $base . '-poster.jpg';
        }
    }

    $fija = $poster !== '' ? $poster : ($tipo === 'imagen' ? $arch : '');
    $v = $fija !== '' ? s_variantes($dir, $fija) : null;
    $pdo->prepare('UPDATE ' . $tabla . ' SET tipo = ?, archivo = ?, poster = ?, ancho = ?, alto = ?, lqip = ?, color = ?, webp = ?, optimizado = 1 WHERE id = ?')
        ->execute([$tipo, $arch, $poster, $v ? $v[0] : (int) $m['ancho'], $v ? $v[1] : (int) $m['alto'],
                   $v ? $v[2] : '', $v ? $v[3] : '', $v ? $v[4] : 0, $m['id']]);
    return $aviso;
}

// Borra los archivos de un proyecto
function s_borrar_archivos(int $proyecto_id): void
{
    $dir = S_SUBIDAS . '/' . $proyecto_id;
    if (!is_dir($dir)) return;
    foreach (glob($dir . '/*') ?: [] as $f) @unlink($f);
    @rmdir($dir);
}

// Impide ejecutar scripts dentro de subidas/
function s_proteger_subidas(): void
{
    $raiz = RAIZ . '/subidas';
    if (!is_dir($raiz)) mkdir($raiz, 0755, true);
    $ht = $raiz . '/.htaccess';
    $c = "Options -Indexes\n<FilesMatch \"\\.(php|phtml|phar|pl|py|cgi|sh)$\">\n  Require all denied\n</FilesMatch>\n";
    if (!is_file($ht) || file_get_contents($ht) !== $c) file_put_contents($ht, $c);
}

// Slug libre entre los proyectos (agrega -2, -3… si ya existe)
function s_slug_unico(PDO $pdo, string $texto, int $excluir = 0): string
{
    $base = s_slug($texto);
    $slug = $base;
    $st = $pdo->prepare('SELECT COUNT(*) FROM s_proyectos WHERE slug = ? AND id <> ?');
    for ($n = 2; ; $n++) {
        $st->execute([$slug, $excluir]);
        if (!(int) $st->fetchColumn()) return $slug;
        $slug = $base . '-' . $n;
    }
}

// Imagen liviana de un medio para el panel (variante de 600 o 1200 px; póster en GIF y videos).
// Ruta relativa a la raíz del sitio; null si no hay imagen fija (video sin póster).
function s_mini(array $m, int $ancho = 600): ?string
{
    $pid = s_carpeta($m);
    $arch = $m['archivo'];
    $poster = $m['poster'] ?? '';
    $es_gif = (bool) preg_match('/\.gif$/i', $arch);
    $fija = $poster !== '' ? $poster : ((($m['tipo'] ?? 'imagen') === 'video' || $es_gif) ? '' : $arch);
    if ($fija === '') return $es_gif ? s_url_archivo($pid, $arch) : null;
    if (!empty($m['optimizado']) && (int) $m['ancho'] > $ancho && in_array($ancho, S_TAMANOS, true)) {
        return s_url_archivo($pid, s_variante($fija, $ancho, 'jpg'));
    }
    return s_url_archivo($pid, $fija);
}

// Borra los archivos de un medio: original, póster y variantes
function s_borrar_medio_archivos(array $m): void
{
    $dir = S_SUBIDAS . '/' . s_carpeta($m);
    foreach (array_filter([$m['archivo'], $m['poster'] ?? '']) as $f) {
        @unlink($dir . '/' . $f);
        if (preg_match('/\.(jpe?g|png|webp)$/i', $f)) {
            @unlink($dir . '/' . s_variante($f, null, 'webp'));
            foreach (S_TAMANOS as $t) { @unlink($dir . '/' . s_variante($f, $t, 'jpg')); @unlink($dir . '/' . s_variante($f, $t, 'webp')); }
        }
    }
}

/* ---------- Texto ---------- */

// Limpia HTML de origen y deja solo párrafos, subtítulos (h3) y listas, con negrita, cursiva y enlaces.
// Devuelve [titulo_ficha, html]: el primer encabezado antes de cualquier párrafo se usa como título de la ficha
// (salvo $extraer_titulo = false, como en el editor del panel, donde el título es un campo aparte).
// El texto suelto (fuera de párrafos, como el que deja un campo editable) se guarda como párrafo.
function s_limpiar_html(string $html, bool $extraer_titulo = true): array
{
    $titulo = '';
    $salida = [];
    if (trim($html) === '') return [$titulo, ''];
    $doc = new DOMDocument();
    libxml_use_internal_errors(true);
    $doc->loadHTML('<?xml encoding="utf-8"?><div>' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
    libxml_clear_errors();

    $recorrer = function (DOMNode $nodo) use (&$recorrer, &$titulo, &$salida, $doc, $extraer_titulo) {
        $suelto = '';
        $cerrar = function () use (&$suelto, &$salida) {
            $t = trim(preg_replace('/\s+/u', ' ', $suelto));
            if ($t !== '') $salida[] = '<p>' . $t . '</p>';
            $suelto = '';
        };
        foreach ($nodo->childNodes as $n) {
            if ($n instanceof DOMText) { $suelto .= e($n->textContent); continue; }
            if (!($n instanceof DOMElement)) continue;
            $tag = strtolower($n->tagName);
            if (in_array($tag, ['strong', 'b', 'em', 'i', 'a', 'span', 'br'], true)) {
                $tmp = $doc->createElement('span');
                $tmp->appendChild($n->cloneNode(true));
                $suelto .= ' ' . s_inline($doc, $tmp) . ' ';
                continue;
            }
            $cerrar();
            $tag = strtolower($n->tagName);
            if (in_array($tag, ['script', 'style', 'figure', 'img', 'video', 'iframe', 'noscript'], true)) continue;
            if (in_array($tag, ['h1', 'h2', 'h3', 'h4', 'h5'], true)) {
                $t = trim(preg_replace('/\s+/u', ' ', $n->textContent));
                if ($t === '') continue;
                if ($extraer_titulo && $titulo === '' && !$salida) { $titulo = $t; continue; }
                $salida[] = '<h3>' . e($t) . '</h3>';
            } elseif ($tag === 'p') {
                $in = s_inline($doc, $n);
                if ($in !== '') $salida[] = '<p>' . $in . '</p>';
            } elseif ($tag === 'ul' || $tag === 'ol') {
                $items = [];
                foreach ($n->getElementsByTagName('li') as $li) {
                    $in = s_inline($doc, $li);
                    if ($in !== '') $items[] = '<li>' . $in . '</li>';
                }
                if ($items) $salida[] = '<' . $tag . '>' . implode('', $items) . '</' . $tag . '>';
            } else {
                $recorrer($n);
            }
        }
        $cerrar();
    };
    $recorrer($doc->documentElement);
    return [$titulo, implode("\n", $salida)];
}

function s_inline(DOMDocument $doc, DOMElement $el): string
{
    $html = '';
    foreach ($el->childNodes as $c) $html .= $doc->saveHTML($c);
    $html = strip_tags($html, '<strong><b><em><i><a><br>');
    $html = preg_replace('/<(strong|b|em|i|br)\b[^>]*>/i', '<$1>', $html);
    $html = preg_replace_callback('/<a\b[^>]*>/i', function ($m) {
        if (preg_match('/href\s*=\s*"(https?:\/\/[^"]+)"/i', $m[0], $h)) {
            return '<a href="' . $h[1] . '" target="_blank" rel="noopener">';
        }
        return '<a>';
    }, $html);
    $html = str_replace(['<b>', '</b>', '<i>', '</i>'], ['<strong>', '</strong>', '<em>', '</em>'], $html);
    $html = preg_replace('/(&nbsp;|\x{00A0})+/u', ' ', $html);
    return trim(preg_replace('/\s+/u', ' ', $html));
}

/* ---------- Descargas (importador) ---------- */

function s_http_json(string $url)
{
    $r = s_http($url);
    if ($r === null) return null;
    $j = json_decode($r, true);
    return is_array($j) ? $j : null;
}

// GET simple; null si falla
function s_http(string $url, ?string $destino = null, int $max_bytes = 0): ?string
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        $fh = null;
        curl_setopt_array($ch, [
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 4,
            CURLOPT_CONNECTTIMEOUT => 15,
            CURLOPT_TIMEOUT => 240,
            CURLOPT_USERAGENT => 'NegroPanel/1.0 (+importador de ejemplos)',
        ]);
        if ($destino) {
            $fh = fopen($destino, 'wb');
            curl_setopt($ch, CURLOPT_FILE, $fh);
            if ($max_bytes) {
                curl_setopt($ch, CURLOPT_NOPROGRESS, false);
                curl_setopt($ch, CURLOPT_PROGRESSFUNCTION, function ($c, $dt, $d) use ($max_bytes) { return $d > $max_bytes ? 1 : 0; });
            }
        } else {
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        }
        $r = curl_exec($ch);
        $codigo = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($fh) fclose($fh);
        if ($r === false || $codigo >= 400) {
            if ($destino) @unlink($destino);
            return null;
        }
        return $destino ? $destino : (string) $r;
    }
    $ctx = stream_context_create(['http' => ['timeout' => 120, 'user_agent' => 'NegroPanel/1.0']]);
    $r = @file_get_contents($url, false, $ctx);
    if ($r === false) return null;
    if ($destino) { file_put_contents($destino, $r); return $destino; }
    return $r;
}
