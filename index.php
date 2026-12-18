<?php
// Sitio público de Negro. Home con portafolio (portada curada, filtros, grilla y lista) y ficha de proyecto
// como capa sobre el home, con URL propia: /proyectos/<slug> (ver .htaccess).
require __DIR__ . '/panel/inc/sitio.php';

// Ruta base del sitio (funciona en la raíz del dominio o en una subcarpeta)
$BASE = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';
function v(string $ruta): string { return $GLOBALS['BASE'] . $ruta . (is_file(__DIR__ . '/' . $ruta) ? '?v=' . filemtime(__DIR__ . '/' . $ruta) : ''); }

$pdo = s_db();
$slug = isset($_GET['p']) ? preg_replace('/[^a-z0-9-]/', '', (string) $_GET['p']) : '';
$ficha = ($pdo && $slug !== '') ? s_ficha($pdo, $slug) : null;
$pslug = isset($_GET['pagina']) ? preg_replace('/[^a-z0-9-]/', '', (string) $_GET['pagina']) : '';
$pagina = ($pdo && $pslug !== '') ? s_pagina($pdo, $pslug) : null;
// Página que aún vive en el sitio actual: se redirige a su enlace
if ($pagina && $pagina['enlace'] && s_pagina_vacia($pagina)) { header('Location: ' . $pagina['enlace'], true, 302); exit; }
$MENU = s_paginas_menu($pdo);
$CONTACTO_UMBRAL = s_contacto_umbral($pdo);
$LOGO = s_logo($pdo);

// Fragmento de la ficha, pedido por el home para mostrarla como capa
if (isset($_GET['parcial'])) {
    header('Content-Type: text/html; charset=utf-8');
    if (!$ficha) { http_response_code(404); exit; }
    ficha_html($ficha);
    exit;
}
if ($slug !== '' && !$ficha) http_response_code(404);

$datos = $pdo ? s_datos_home($pdo) : ['tipos' => [], 'rubros' => [], 'proyectos' => [], 'ventanas' => []];

function ficha_html(array $p): void
{
    $B = $GLOBALS['BASE'];
    $titulo = $p['titulo'] . ' / ' . $p['cliente'];
    $etiqueta = implode(' · ', array_filter([$p['tipo_nombre'], $p['rubro_nombre']]));
    ?>
<article class="ficha" data-slug="<?= e($p['slug']) ?>" aria-labelledby="ficha-tit">
  <header class="ficha-cab">
    <a class="ficha-volver" href="<?= e($B) ?>" data-cerrar>← Volver al portafolio</a>
    <h2 id="ficha-tit"><?= e($titulo) ?><?php if ($p['anio']): ?> <span class="anio"><?= (int) $p['anio'] ?></span><?php endif; ?></h2>
  </header>
  <div class="ficha-cuerpo">
    <div class="ficha-galeria">
      <?php foreach ($p['medios'] as $i => $m): $c = max(1, min(3, (int) ($m['cols'] ?? 3))); ?>
      <?= s_medio_html($m, $B, '(min-width: 900px) ' . round(64 * $c / 3) . 'vw, 100vw', $i > 0, ' data-cols="' . $c . '"') ?>
      <?php endforeach; ?>
    </div>
    <aside class="ficha-texto">
      <?php if ($etiqueta): ?><p class="ficha-etiqueta"><?= e($etiqueta) ?></p><?php endif; ?>
      <?php if (count($p['ediciones']) > 1): ?>
      <nav class="ediciones" aria-label="Ediciones">
        <?php foreach ($p['ediciones'] as $ed): ?>
        <a href="<?= e($B . 'proyectos/' . $ed['slug']) ?>" data-ficha="<?= e($ed['slug']) ?>"<?= $ed['slug'] === $p['slug'] ? ' aria-current="page"' : '' ?>><?= (int) $ed['anio'] ?></a>
        <?php endforeach; ?>
      </nav>
      <?php endif; ?>
      <?php if ($p['titulo_ficha']): ?><h3><?= e($p['titulo_ficha']) ?></h3><?php endif; ?>
      <div class="ficha-prosa"><?= $p['texto'] /* HTML limpio: ver s_limpiar_html() */ ?></div>
    </aside>
  </div>
</article>
<?php
}

function cab_html(): void
{
    $B = $GLOBALS['BASE'];
    ?>
<header class="cab">
  <?php $L = $GLOBALS['LOGO']; ?><a class="logo" href="<?= e($B) ?>" data-inicio><img src="<?= e($B . $L['src']) ?>" alt="Negro.cl" width="<?= (int) $L['w'] ?>" height="<?= (int) $L['h'] ?>"></a>
  <nav class="menu" aria-label="Principal">
    <a href="<?= e($B) ?>" data-inicio>Proyectos</a>
    <?php $u = $GLOBALS['CONTACTO_UMBRAL']; $cto = '<a href="#contacto" data-contacto>Contacto</a>';
    foreach ($GLOBALS['MENU'] as $pg):
        if ($cto && $u !== null && (int) $pg['orden'] > $u) { echo $cto; $cto = ''; } ?><a href="<?= e($pg['enlace'] ?: $B . $pg['slug']) ?>"<?= isset($GLOBALS['pagina']['id']) && $GLOBALS['pagina']['id'] == $pg['id'] ? ' aria-current="page"' : '' ?>><?= e($pg['titulo']) ?></a><?php endforeach;
    echo $cto; ?>
  </nav>
</header>
<?php
}

$titulo_pagina = $pagina ? $pagina['titulo'] . ' — Negro' : ($ficha ? $ficha['titulo'] . ' / ' . $ficha['cliente'] . ($ficha['anio'] ? ' ' . $ficha['anio'] : '') . ' — Negro' : 'Negro — Estudio de diseño y comunicaciones');
$T = S_TEXTOS;
$T['bajada'] = s_bajada($pdo);
$T = s_pie($pdo) + $T;
if ($pslug !== '' && !$pagina) http_response_code(404);
?><!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title><?= e($titulo_pagina) ?></title>
<meta name="description" content="<?= e($T['bajada']) ?>">
<link rel="preload" href="<?= e($BASE) ?>sitio/fuentes/archivo-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="<?= e(v('sitio/sitio.css')) ?>">
</head>
<body<?= $ficha ? ' class="con-ficha"' : '' ?>>
<a class="saltar" href="#portafolio">Saltar al portafolio</a>
<?php cab_html(); ?>

<?php if ($pslug !== ''): ?>
<main class="pagina" id="inicio">
  <?php if ($pagina): ?>
  <article class="pagina-cuerpo pagina-bloques">
    <?php $enc = $pagina['encabezado'] ?? null; $enc = $enc === null ? $pagina['titulo'] : $enc; ?>
    <header class="pag-cab">
      <?php if (!empty($pagina['ante'])): ?><p class="pag-ante"><?= e($pagina['ante']) ?></p><?php endif; ?>
      <h1<?= $enc === '' ? ' class="oculto"' : '' ?>><?= e($enc === '' ? $pagina['titulo'] : $enc) ?></h1>
      <?php if (!empty($pagina['bajada'])): ?><p class="pag-baj"><?= e($pagina['bajada']) ?></p><?php endif; ?>
    </header>
    <?php $filas = s_pagina_bloques($pagina['bloques'] ?? null, $pagina['texto']); ?>
    <?= s_bloques_html($pdo, $filas, $BASE) /* HTML limpio: ver s_limpiar_html() */ ?>
  </article>
  <?php else: ?>
  <p class="vacio">Esta página no existe. <a href="<?= e($BASE) ?>">Volver al portafolio</a></p>
  <?php endif; ?>
</main>
<?php else: ?>
<main id="inicio">
  <?php $bc = s_bajada_cols($pdo); ?><p class="bajada"<?= $bc ? ' style="--bajada-cols:' . $bc . '"' : '' ?>><?= e($T['bajada']) ?></p>

  <section id="portafolio" class="portafolio" aria-label="Portafolio">
    <div class="filtros">
      <p class="frase">
        <span>Revisa nuestro portafolio de</span>
        <label class="combo"><span class="oculto">Tipo de proyecto</span>
          <select id="f-tipo"><option value="">todos los proyectos</option>
            <?php foreach ($datos['tipos'] as $t): ?><option value="<?= e($t['slug']) ?>"><?= e($t['nombre']) ?></option><?php endforeach; ?>
          </select></label>
        <span>en</span>
        <label class="combo"><span class="oculto">Rubro</span>
          <select id="f-rubro"><option value="">todos los rubros</option>
            <?php foreach ($datos['rubros'] as $r): ?><option value="<?= e($r['slug']) ?>"><?= e($r['nombre']) ?></option><?php endforeach; ?>
          </select></label>
      </p>
      <div class="acciones">
      <button type="button" class="limpiar" id="limpiar" hidden>Limpiar filtros</button>
      <div class="vistas" role="group" aria-label="Vista">
        <button type="button" data-vista="grilla" aria-pressed="true" title="Imágenes"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3.5" y="3.5" width="13" height="5"/><rect x="3.5" y="11.5" width="13" height="5"/></svg><span class="oculto">Imágenes</span></button>
        <button type="button" data-vista="lista" aria-pressed="false" title="Lista"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.5h14M3 10h14M3 14.5h14"/></svg><span class="oculto">Lista</span></button>
      </div>
      </div>
    </div>
    <div id="resultado" class="resultado" aria-live="polite"></div>
    <noscript>
      <ul class="lista-simple">
        <?php foreach ($datos['proyectos'] as $p): ?><li><a href="<?= e($BASE . 'proyectos/' . $p['slug']) ?>"><?= e($p['titulo'] . ' / ' . $p['cliente']) ?></a><?= $p['anio'] ? ' ' . (int) $p['anio'] : '' ?></li><?php endforeach; ?>
      </ul>
    </noscript>
    <?php if (!$datos['proyectos']): ?><p class="vacio">Aún no hay proyectos publicados.</p><?php endif; ?>
  </section>
</main>
<?php endif; ?>

<div id="capa" class="capa"<?= $ficha ? '' : ' hidden' ?> role="dialog" aria-modal="true" aria-label="Proyecto">
  <div class="capa-hoja">
    <?php cab_html(); ?>
    <div id="capa-contenido"><?php if ($ficha) ficha_html($ficha); elseif ($slug !== '') echo '<p class="vacio">Este proyecto no existe o no está publicado. <a href="' . e($BASE) . '" data-cerrar>Volver al portafolio</a></p>'; ?></div>
  </div>
</div>

<footer class="pie" id="contacto">
  <div class="pie-datos">
    <div><strong>Negro.cl</strong><span><?= e($T['lugar']) ?></span></div>
    <?php foreach ($T['contactos'] as $c): ?>
    <div>
      <a href="mailto:<?= e($c['email']) ?>"><strong><?= e($c['email']) ?></strong></a>
      <span><?php if (!empty($c['whatsapp'])): ?>Teléfono: <?php endif; ?><a href="tel:<?= e(str_replace(' ', '', $c['telefono'])) ?>"><?= e($c['telefono']) ?></a></span>
      <?php if (!empty($c['whatsapp'])): ?><span>WhatsApp: <a href="https://wa.me/<?= e(preg_replace('/\D/', '', $c['whatsapp'])) ?>"><?= e($c['whatsapp']) ?></a></span><?php endif; ?>
    </div>
    <?php endforeach; ?>
  </div>
  <div class="pie-redes">
    <?php foreach ($T['redes'] as $red => $url): if (!$url || !is_file(__DIR__ . '/sitio/iconos/' . strtolower($red) . '.svg')) continue; ?><a href="<?= e($url) ?>" target="_blank" rel="noopener" aria-label="<?= e($red) ?>"><?= file_get_contents(__DIR__ . '/sitio/iconos/' . strtolower($red) . '.svg') ?></a><?php endforeach; ?>
  </div>
  <p class="pie-copy">© Negro Diseño SPA</p>
</footer>

<?php if ($pslug === ''): ?>
<script>window.NEGRO = <?= json_encode(['base' => $BASE] + $datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?>;</script>
<script src="<?= e(v('sitio/sitio.js')) ?>"></script>
<?php endif; ?>
</body>
</html>
