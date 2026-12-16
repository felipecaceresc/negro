<?php
// Funciones del sitio público (index.php en la raíz) y del módulo Sitio del panel.
// No inicia sesión: el sitio público la carga sin bootstrap.php.

require_once __DIR__ . '/funciones.php';

// Carpeta de archivos del sitio (excluida de git y del despliegue FTP)
define('S_SUBIDAS', RAIZ . '/subidas/sitio');
define('S_SUBIDAS_URL', 'subidas/sitio');

// Anchos de las variantes de cada imagen (el original se guarda con lado mayor de 2400 px)
const S_TAMANOS = [600, 1200];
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

// URL de una variante de imagen: $ancho null = original
function s_url_medio(array $m, ?int $ancho = null): string
{
    $base = S_SUBIDAS_URL . '/' . (int) $m['proyecto_id'] . '/';
    $arch = $m['archivo'];
    if ($ancho === null || $m['tipo'] !== 'imagen' || preg_match('/\.gif$/i', $arch)) {
        return $base . $arch;
    }
    if ((int) $m['ancho'] <= $ancho) return $base . $arch;
    return $base . preg_replace('/\.(\w+)$/', '-' . $ancho . '.$1', $arch);
}

// Datos de imagen para el sitio público (src, srcset, dimensiones)
function s_img(array $m): array
{
    $gif = (bool) preg_match('/\.gif$/i', $m['archivo']);
    $srcset = [];
    if (!$gif) {
        foreach (S_TAMANOS as $w) {
            if ((int) $m['ancho'] > $w) $srcset[] = s_url_medio($m, $w) . ' ' . $w . 'w';
        }
        $srcset[] = s_url_medio($m) . ' ' . (int) $m['ancho'] . 'w';
    }
    return [
        'src'    => $gif ? s_url_medio($m) : s_url_medio($m, 1200),
        'srcset' => implode(', ', $srcset),
        'w'      => (int) $m['ancho'],
        'h'      => (int) $m['alto'],
        'alt'    => $m['alt'],
    ];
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
            p.serie_id, p.modulo, p.foco_x, p.foco_y, p.texto, c.nombre AS cliente,
            m.id AS m_id, m.proyecto_id, m.tipo, m.archivo, m.ancho, m.alto, m.alt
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
            'foco'    => [(int) $f['foco_x'], (int) $f['foco_y']],
            'img'     => $f['m_id'] ? s_img($f) : null,
            'resumen' => s_resumen($f['texto']),
        ];
    }

    $ventanas = [];
    $st = $pdo->query("SELECT v.proyecto_id AS p, v.col, v.fila, v.ancho AS vw, v.alto AS vh, v.foco_x, v.foco_y,
            m.id AS m_id, m.proyecto_id, m.tipo, m.archivo, m.ancho, m.alto, m.alt
        FROM s_ventanas v
        JOIN s_proyectos p ON p.id = v.proyecto_id AND p.estado = 'publicado'
        LEFT JOIN s_medios m ON m.id = v.medio_id AND m.archivo <> ''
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

    $st = $pdo->prepare("SELECT * FROM s_medios WHERE proyecto_id = ? AND galeria = 1 AND archivo <> '' ORDER BY orden, id");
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

/* ---------- Imágenes ---------- */

// Guarda una imagen descargada o subida: original con lado mayor ≤ 2400 px y variantes de 600 y 1200 px de ancho.
// Los GIF se guardan tal cual (pueden ser animados). Devuelve [archivo, ancho, alto] o null si no es imagen.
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

    @ini_set('memory_limit', '512M');
    switch ($tipo) {
        case IMAGETYPE_JPEG: $im = @imagecreatefromjpeg($tmp); break;
        case IMAGETYPE_PNG:  $im = @imagecreatefrompng($tmp); break;
        case IMAGETYPE_WEBP: $im = function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($tmp) : false; break;
        default: $im = false;
    }
    if (!$im) return null;

    // Las transparencias se asientan sobre el color de fondo del sitio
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
    $arch = $base . '.jpg';
    imagejpeg($im, $dir . '/' . $arch, 84);
    foreach (S_TAMANOS as $tw) {
        if ($w <= $tw) continue;
        $th = (int) round($h * $tw / $w);
        $v = s_redimensionar($im, $w, $h, $tw, $th, false);
        imagejpeg($v, $dir . '/' . $base . '-' . $tw . '.jpg', 82);
        imagedestroy($v);
    }
    imagedestroy($im);
    return [$arch, $w, $h];
}

function s_redimensionar($im, int $w, int $h, int $nw, int $nh, bool $liberar = true)
{
    $n = imagecreatetruecolor($nw, $nh);
    imagecopyresampled($n, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
    if ($liberar) imagedestroy($im);
    return $n;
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
    if (!is_file($ht)) {
        file_put_contents($ht, "Options -Indexes\n<FilesMatch \"\\.(php|phtml|phar|pl|py|cgi|sh)$\">\n  Require all denied\n</FilesMatch>\n");
    }
}

/* ---------- Texto ---------- */

// Limpia HTML de origen y deja solo párrafos, subtítulos (h3) y listas, con negrita, cursiva y enlaces.
// Devuelve [titulo_ficha, html]: el primer encabezado antes de cualquier párrafo se usa como título de la ficha.
function s_limpiar_html(string $html): array
{
    $titulo = '';
    $salida = [];
    if (trim($html) === '') return [$titulo, ''];
    $doc = new DOMDocument();
    libxml_use_internal_errors(true);
    $doc->loadHTML('<?xml encoding="utf-8"?><div>' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
    libxml_clear_errors();

    $recorrer = function (DOMNode $nodo) use (&$recorrer, &$titulo, &$salida, $doc) {
        foreach ($nodo->childNodes as $n) {
            if (!($n instanceof DOMElement)) continue;
            $tag = strtolower($n->tagName);
            if (in_array($tag, ['script', 'style', 'figure', 'img', 'video', 'iframe', 'noscript'], true)) continue;
            if (in_array($tag, ['h1', 'h2', 'h3', 'h4', 'h5'], true)) {
                $t = trim(preg_replace('/\s+/u', ' ', $n->textContent));
                if ($t === '') continue;
                if ($titulo === '' && !$salida) { $titulo = $t; continue; }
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
