<?php
// Herramienta solo para el administrador: borrar definitivamente clientes del generador (con sus proyectos,
// gráficos, versiones y asignaciones) y crear clientes de ejemplo para pruebas.
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/graficos.php';
$yo = requerir_sesion();
// Solo el administrador; para los demás la página no existe
if ($yo['rol'] !== 'admin') { http_response_code(404); exit('No encontrada.'); }

$EJEMPLOS = [
    ['AFP Arrayán', 'afparrayan', 'Memoria 2025', 'm2025', [
        ['Afiliados', 'columnas', ['Miles de afiliados'], [['2021', 1842], ['2022', 1905], ['2023', 1968], ['2024', 2031], ['2025', 2104]]],
        ['Composición de inversiones', 'torta', ['%'], [['Renta fija nacional', 38], ['Renta variable nacional', 9], ['Renta fija extranjera', 21], ['Renta variable extranjera', 27], ['Otros', 5]]],
        ['Afiliados por tramo de edad', 'barras apiladas', ['Mujeres', 'Hombres'], [['Menos de 30', 182, 205], ['30 a 44', 341, 372], ['45 a 59', 298, 316], ['60 o más', 186, 204]]],
        ['Rentabilidad real por fondo', 'columnas', ['2024', '2025'], [['Fondo A', 8.4, 11.2], ['Fondo B', 6.9, 8.7], ['Fondo C', 5.1, 6.3], ['Fondo D', 2.8, 3.9], ['Fondo E', -0.6, 2.1]]],
        ['Activos administrados', 'lineas', ['MMUS$'], [['2021', 31.2], ['2022', 28.9], ['2023', 33.4], ['2024', 36.8], ['2025', 40.5]]],
        ['Resultado neto', 'columnas', ['MM$'], [['2021', 48210], ['2022', -6340], ['2023', 31870], ['2024', 52460], ['2025', 61930]]],
    ]],
    ['Viña Cordillera', 'vinacordillera', 'Reporte de sostenibilidad 2025', 'rs2025', [
        ['Consumo de agua', 'lineas', ['m³ por litro de vino'], [['2021', 3.8], ['2022', 3.5], ['2023', 3.1], ['2024', 2.9], ['2025', 2.6]]],
        ['Emisiones por alcance', 'torta', ['tCO2e'], [['Alcance 1', 4820], ['Alcance 2', 2150], ['Alcance 3', 18340]]],
        ['Energía renovable', 'areas', ['% del consumo'], [['2021', 22], ['2022', 31], ['2023', 44], ['2024', 58], ['2025', 67]]],
        ['Exportaciones por destino', 'barras', ['2024', '2025'], [['Estados Unidos', 3.2, 3.6], ['Reino Unido', 2.1, 2.0], ['Brasil', 1.8, 2.3], ['China', 1.4, 1.1], ['Japón', 0.9, 1.2], ['Otros', 2.6, 2.9]]],
        ['Residuos', 'torta', ['%'], [['Orgánico compostado', 62], ['Vidrio reciclado', 18], ['Cartón y papel', 11], ['Relleno sanitario', 9]]],
    ]],
    ['Fundación Educa', 'fundacioneduca', 'Memoria 2025', 'm2025', [
        ['Estudiantes por región', 'barras', ['Estudiantes'], [['Arica y Parinacota', 820], ['Antofagasta', 1540], ['Coquimbo', 2210], ['Valparaíso', 3980], ['Metropolitana', 9650], ['Biobío', 4120], ['La Araucanía', 2870], ['Los Lagos', 1930]]],
        ['Ingresos por fuente', 'torta', ['%'], [['Donaciones de empresas', 41], ['Aportes del Estado', 33], ['Personas naturales', 17], ['Otros', 9]]],
        ['Gasto por programa', 'columnas apiladas', ['2024', '2025'], [['Lectura temprana', 1250, 1410], ['Matemática', 980, 1120], ['Formación docente', 760, 890], ['Becas', 540, 610]]],
        ['Voluntarios', 'lineas', ['Voluntarios'], [['2019', 640], ['2020', 410], ['2021', 580], ['2022', 820], ['2023', 1050], ['2024', 1210], ['2025', 1384]]],
    ]],
];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_verificar();
    $accion = $_POST['accion'] ?? '';
    $pdo = db();

    if ($accion === 'borrar') {
        $ids = array_values(array_filter(array_map('intval', (array) ($_POST['clientes'] ?? []))));
        if (!$ids) { aviso('No marcaste ningún cliente.'); redirigir('datos-ejemplo.php'); }
        if (empty($_POST['confirmo'])) { aviso('Falta marcar la confirmación.'); redirigir('datos-ejemplo.php'); }
        $in = implode(',', array_fill(0, count($ids), '?'));
        $pdo->beginTransaction();
        $proy = "SELECT id FROM g_proyectos WHERE cliente_id IN ($in)";
        $graf = "SELECT id FROM g_graficos WHERE proyecto_id IN ($proy)";
        foreach ([
            "DELETE FROM g_versiones WHERE grafico_id IN (SELECT id FROM ($graf) AS t)",
            "DELETE FROM g_graficos WHERE proyecto_id IN (SELECT id FROM ($proy) AS t)",
            "DELETE FROM g_asignaciones WHERE proyecto_id IN (SELECT id FROM ($proy) AS t)",
            "DELETE FROM g_proyectos WHERE cliente_id IN ($in)",
            "DELETE FROM g_clientes WHERE id IN ($in)",
        ] as $sql) {
            $pdo->prepare($sql)->execute($ids);
        }
        $pdo->commit();
        aviso('Borrados definitivamente: ' . count($ids) . ' cliente(s) con sus proyectos y gráficos.');
        redirigir('datos-ejemplo.php');
    }

    if ($accion === 'crear') {
        $creados = [];
        $pdo->beginTransaction();
        $existe = $pdo->prepare('SELECT id FROM g_clientes WHERE slug = ?');
        $insG = $pdo->prepare('INSERT INTO g_graficos (proyecto_id, codigo, nombre, tipo, datos, opciones, actualizado_por) VALUES (?, ?, ?, ?, ?, ?, ?)');
        foreach ($EJEMPLOS as [$cliente, $slug, $proyecto, $codigo, $graficos]) {
            $existe->execute([$slug]);
            if ($existe->fetch()) continue;
            $pdo->prepare('INSERT INTO g_clientes (nombre, slug) VALUES (?, ?)')->execute([$cliente, $slug]);
            $cid = (int) $pdo->lastInsertId();
            $pdo->prepare('INSERT INTO g_proyectos (cliente_id, nombre, codigo, anio, unidad) VALUES (?, ?, ?, 2025, ?)')->execute([$cid, $proyecto, $codigo, 'mm']);
            $pid = (int) $pdo->lastInsertId();
            foreach ($graficos as $n => [$nombre, $tipo, $series, $filas]) {
                $insG->execute([$pid, sprintf('G%02d', $n + 1), $nombre, $tipo,
                    json_encode(['series' => $series, 'rows' => $filas], JSON_UNESCAPED_UNICODE), '{}', $yo['id']]);
            }
            $creados[] = $cliente;
        }
        $pdo->commit();
        aviso($creados ? 'Creados: ' . implode(', ', $creados) . '.' : 'Los clientes de ejemplo ya existían; no se creó nada.');
        redirigir('datos-ejemplo.php');
    }
}

$clientes = db()->query("SELECT c.id, c.nombre, c.slug,
    (SELECT COUNT(*) FROM g_proyectos p WHERE p.cliente_id = c.id) AS proyectos,
    (SELECT COUNT(*) FROM g_graficos g JOIN g_proyectos p ON p.id = g.proyecto_id WHERE p.cliente_id = c.id AND g.eliminado IS NULL) AS graficos
    FROM g_clientes c ORDER BY c.nombre")->fetchAll();

$titulo = 'Datos de prueba';
$actual = 'graficos';
require __DIR__ . '/inc/cabecera.php';
?>
<h1>Datos de prueba del generador</h1>

<h2>Borrar clientes</h2>
<p>Borra definitivamente los clientes marcados, con todos sus proyectos, gráficos, versiones y asignaciones. No se puede deshacer.</p>
<?php if (!$clientes): ?>
  <p>No hay clientes.</p>
<?php else: ?>
<form method="post">
  <?= csrf_campo() ?>
  <input type="hidden" name="accion" value="borrar">
  <table class="tabla">
    <thead><tr><th></th><th>Cliente</th><th>Proyectos</th><th>Gráficos</th></tr></thead>
    <tbody>
    <?php foreach ($clientes as $c): ?>
      <tr>
        <td><input type="checkbox" name="clientes[]" value="<?= (int) $c['id'] ?>" id="c<?= (int) $c['id'] ?>"></td>
        <td><label for="c<?= (int) $c['id'] ?>"><?= e($c['nombre']) ?></label></td>
        <td class="mono"><?= (int) $c['proyectos'] ?></td>
        <td class="mono"><?= (int) $c['graficos'] ?></td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table>
  <p><label class="check"><input type="checkbox" name="confirmo" value="1"> Entiendo que el borrado es definitivo.</label></p>
  <button class="boton" type="submit">Borrar los marcados</button>
</form>
<?php endif; ?>

<h2>Crear clientes de ejemplo</h2>
<p>Crea tres clientes, cada uno con un proyecto y sus gráficos (los mismos datos de los Excel de ejemplo): AFP Arrayán (Memoria 2025, 6 gráficos), Viña Cordillera (Reporte de sostenibilidad 2025, 5) y Fundación Educa (Memoria 2025, 4). Si alguno ya existe, se omite.</p>
<form method="post">
  <?= csrf_campo() ?>
  <input type="hidden" name="accion" value="crear">
  <button class="boton" type="submit">Crear clientes de ejemplo</button>
</form>
<?php require __DIR__ . '/inc/pie.php';
