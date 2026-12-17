<?php
// Módulo Sitio: editor visual de negro.cl (portada, fichas de proyecto y vista lista).
// La interfaz la arma assets/sitio/editor.js con los datos de sitio-api.php.
require __DIR__ . '/inc/bootstrap.php';
$yo = requerir_modulo('sitio');
$titulo = 'Sitio';
$actual = 'sitio';
$cabeza_extra = '<link rel="stylesheet" href="' . e(recurso('assets/sitio/editor.css')) . '">';
require __DIR__ . '/inc/cabecera.php';
?>
<div class="sed" id="sed">
  <div class="sed-barra">
    <h1>Administrador del sitio web</h1>
    <div class="sed-vistas" role="group" aria-label="Sección">
      <button type="button" data-vista="portada" aria-pressed="true">Portada</button>
      <button type="button" data-vista="lista" aria-pressed="false">Lista</button>
      <button type="button" data-vista="listas" aria-pressed="false">Listas</button>
    </div>
    <div class="der">
      <span class="sed-guardado" id="guardado" aria-live="polite"></span>
      <a href="../" target="_blank" rel="noopener">Ver el sitio ↗</a>
      <?php if ($yo['rol'] === 'admin'): ?><a href="sitio-ejemplos.php">Ejemplos</a><?php endif; ?>
    </div>
  </div>
  <div class="sed-area">
    <section id="v-portada" aria-label="Portada"><p class="vacio-ed">Cargando…</p></section>
    <section id="v-lista" aria-label="Lista" hidden></section>
    <section id="v-listas" aria-label="Listas" hidden></section>
  </div>
</div>
<div class="capa-ed" id="capa-ed" hidden role="dialog" aria-modal="true" aria-label="Proyecto"></div>
<script src="<?= e(recurso('assets/sitio/editor.js')) ?>" defer></script>
<?php require __DIR__ . '/inc/pie.php';
