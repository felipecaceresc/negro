<?php
// Generador de gráficos — biblioteca de clientes y proyectos.
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/graficos.php';
$u = requerir_modulo('graficos');
$socio = g_ve_todo($u);
$errores = [];

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $socio) {
    csrf_verificar();
    $accion = $_POST['accion'] ?? '';

    if ($accion === 'cliente') {
        $nombre = trim($_POST['nombre'] ?? '');
        $slug = g_slug($_POST['slug'] ?? '') ?: g_slug($nombre);
        if ($nombre === '' || $slug === '') {
            $errores[] = 'El cliente necesita nombre e identificador.';
        } else {
            $st = db()->prepare('SELECT 1 FROM g_clientes WHERE slug = ?');
            $st->execute([$slug]);
            if ($st->fetchColumn()) {
                $errores[] = "Ya existe un cliente con el identificador «{$slug}».";
            } else {
                db()->prepare('INSERT INTO g_clientes (nombre, slug) VALUES (?, ?)')->execute([$nombre, $slug]);
                aviso("Cliente creado: {$nombre}.");
                redirigir('graficos.php');
            }
        }
    }

    if ($accion === 'proyecto') {
        $cliente_id = (int) ($_POST['cliente_id'] ?? 0);
        $tipo = $_POST['tipo'] ?? 'm';
        $anio = (int) ($_POST['anio'] ?? 0);
        $unidad = $_POST['unidad'] ?? 'mm';
        $copiar = (int) ($_POST['copiar'] ?? 0);
        if (!isset(G_TIPOS_PROYECTO[$tipo]) || !isset(G_UNIDADES[$unidad]) || $anio < 2000 || $anio > 2100) {
            $errores[] = 'Revisa tipo, año y unidad del proyecto.';
        } else {
            $st = db()->prepare('SELECT 1 FROM g_proyectos WHERE cliente_id = ? AND tipo = ? AND anio = ?');
            $st->execute([$cliente_id, $tipo, $anio]);
            if ($st->fetchColumn()) {
                $errores[] = 'Ese cliente ya tiene ' . mb_strtolower(G_TIPOS_PROYECTO[$tipo]) . " {$anio}.";
            } else {
                $estilo = null;
                $pagina = null;
                if ($copiar) {
                    $st = db()->prepare('SELECT estilo, pagina FROM g_proyectos WHERE id = ? AND cliente_id = ?');
                    $st->execute([$copiar, $cliente_id]);
                    if ($o = $st->fetch()) {
                        $estilo = $o['estilo'];
                        $pagina = $o['pagina'];
                    }
                }
                db()->prepare('INSERT INTO g_proyectos (cliente_id, tipo, anio, unidad, estilo, pagina) VALUES (?, ?, ?, ?, ?, ?)')
                    ->execute([$cliente_id, $tipo, $anio, $unidad, $estilo, $pagina]);
                $nuevo = (int) db()->lastInsertId();
                aviso('Proyecto creado.');
                redirigir('graficos-proyecto.php?id=' . $nuevo);
            }
        }
    }

    if ($accion === 'archivar') {
        $id = (int) ($_POST['id'] ?? 0);
        db()->prepare('UPDATE g_proyectos SET archivado = 1 - archivado WHERE id = ?')->execute([$id]);
        redirigir('graficos.php' . (!empty($_POST['ver_archivados']) ? '?archivados=1' : ''));
    }
}

$ver_archivados = !empty($_GET['archivados']);

// Proyectos visibles para este usuario
$sql = 'SELECT p.*, c.nombre AS cliente, c.slug,
          (SELECT COUNT(*) FROM g_graficos g WHERE g.proyecto_id = p.id AND g.eliminado IS NULL) AS n_graficos
        FROM g_proyectos p JOIN g_clientes c ON c.id = p.cliente_id';
$params = [];
if (!$socio) {
    $sql .= ' JOIN g_asignaciones a ON a.proyecto_id = p.id AND a.usuario_id = ?';
    $params[] = $u['id'];
}
$sql .= $ver_archivados ? '' : ' WHERE p.archivado = 0';
$sql .= ' ORDER BY c.nombre, p.anio DESC, p.tipo';
$st = db()->prepare($sql);
$st->execute($params);
$proyectos = $st->fetchAll();

$clientes = $socio ? db()->query('SELECT * FROM g_clientes ORDER BY nombre')->fetchAll() : [];
$por_cliente = [];
foreach ($proyectos as $p) {
    $por_cliente[$p['cliente_id']][] = $p;
}
if (!$socio) {
    // Colaborador: solo los clientes de sus proyectos
    foreach ($proyectos as $p) {
        $clientes[$p['cliente_id']] = ['id' => $p['cliente_id'], 'nombre' => $p['cliente'], 'slug' => $p['slug']];
    }
}
$hay_archivados = $socio && db()->query('SELECT COUNT(*) FROM g_proyectos WHERE archivado = 1')->fetchColumn() > 0;

$titulo = 'Gráficos';
$actual = 'graficos';
require __DIR__ . '/inc/cabecera.php';
?>
<div class="encabezado">
  <h1>Biblioteca de clientes</h1>
  <?php if ($hay_archivados || $ver_archivados): ?>
    <a href="graficos.php<?= $ver_archivados ? '' : '?archivados=1' ?>"><?= $ver_archivados ? 'Ocultar archivados' : 'Ver archivados' ?></a>
  <?php endif; ?>
</div>

<?php foreach ($errores as $err): ?>
  <p class="aviso aviso-error"><?= e($err) ?></p>
<?php endforeach; ?>

<?php if (!$clientes): ?>
  <p class="nota"><?= $socio ? 'Aún no hay clientes. Crea el primero.' : 'No tienes proyectos de gráficos asignados. Pide acceso a un socio.' ?></p>
<?php endif; ?>

<div class="biblioteca">
<?php foreach ($clientes as $c): $lista = $por_cliente[$c['id']] ?? []; ?>
  <section class="cliente">
    <h2><?= e($c['nombre']) ?></h2>
    <p class="mono nota">id: <?= e($c['slug']) ?></p>
    <?php foreach ($lista as $p): ?>
      <div class="proyecto<?= $p['archivado'] ? ' archivado' : '' ?>">
        <a href="graficos-proyecto.php?id=<?= (int) $p['id'] ?>">
          <strong><?= e(g_nombre_proyecto($p)) ?></strong>
          <span class="mono"><?= e(g_prefijo($p, $p['slug'])) ?></span>
          <span><?= (int) $p['n_graficos'] ?> gráfico<?= (int) $p['n_graficos'] === 1 ? '' : 's' ?><?= $p['archivado'] ? ' · archivado' : '' ?></span>
        </a>
        <?php if ($socio): ?>
        <form method="post" class="en-linea">
          <?= csrf_campo() ?><input type="hidden" name="accion" value="archivar"><input type="hidden" name="id" value="<?= (int) $p['id'] ?>">
          <?php if ($ver_archivados): ?><input type="hidden" name="ver_archivados" value="1"><?php endif; ?>
          <button class="enlace" type="submit"><?= $p['archivado'] ? 'Restaurar' : 'Archivar' ?></button>
        </form>
        <?php endif; ?>
      </div>
    <?php endforeach; ?>

    <?php if ($socio): ?>
    <details class="nuevo">
      <summary>+ Nuevo proyecto</summary>
      <form method="post" class="formulario">
        <?= csrf_campo() ?><input type="hidden" name="accion" value="proyecto"><input type="hidden" name="cliente_id" value="<?= (int) $c['id'] ?>">
        <div class="fila">
          <label>Tipo <select name="tipo"><?php foreach (G_TIPOS_PROYECTO as $k => $v): ?><option value="<?= $k ?>"><?= $v ?></option><?php endforeach; ?></select></label>
          <label>Año <input type="number" name="anio" min="2000" max="2100" value="<?= (int) date('Y') ?>" required></label>
          <label>Unidad <select name="unidad"><?php foreach (G_UNIDADES as $k => $v): ?><option value="<?= $k ?>"><?= $v ?></option><?php endforeach; ?></select></label>
        </div>
        <?php if ($lista): ?>
        <label>Estilo general
          <select name="copiar">
            <option value="0">Estilo en blanco</option>
            <?php foreach ($lista as $i => $p): ?><option value="<?= (int) $p['id'] ?>"<?= $i === 0 ? ' selected' : '' ?>>Copiar de <?= e(mb_strtolower(g_nombre_proyecto($p))) ?></option><?php endforeach; ?>
          </select>
        </label>
        <?php endif; ?>
        <button class="boton" type="submit">Crear proyecto</button>
      </form>
    </details>
    <?php endif; ?>
  </section>
<?php endforeach; ?>

<?php if ($socio): ?>
  <section class="cliente cliente-nuevo">
    <h2>Nuevo cliente</h2>
    <form method="post" class="formulario">
      <?= csrf_campo() ?><input type="hidden" name="accion" value="cliente">
      <label>Nombre <input name="nombre" id="cNombre" required></label>
      <label>Identificador para archivos <small>minúsculas, números y guion</small>
        <input name="slug" id="cSlug" class="mono" pattern="[a-z0-9-]+"></label>
      <button class="boton" type="submit">Crear cliente</button>
    </form>
  </section>
<?php endif; ?>
</div>

<script>
(() => {
  const n = document.getElementById('cNombre'), s = document.getElementById('cSlug');
  if (!n) return;
  let tocado = false;
  s.addEventListener('input', () => tocado = true);
  n.addEventListener('input', () => {
    if (tocado) return;
    s.value = n.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9-]+/g, '');
  });
})();
</script>
<?php require __DIR__ . '/inc/pie.php';
