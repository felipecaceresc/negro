<?php
// Actividad en el panel: quién tiene abierta una página y dónde.
// Cada pestaña envía un pulso cada ACT_PULSO_SEG (assets/actividad.js → actividad.php). Se considera
// «conectado ahora» a quien envió un pulso en los últimos ACT_CONECTADO_SEG. Los tiempos se calculan
// en MySQL (NOW, TIMESTAMPDIFF), no con time() de PHP, como en el bloqueo de gráficos.

const ACT_PULSO_SEG = 60;
const ACT_CONECTADO_SEG = 180;

// Secciones válidas (clave de $actual en cabecera.php → nombre visible)
const ACT_SECCIONES = [
    'inicio'   => 'Inicio',
    'sitio'    => 'Sitio',
    'graficos' => 'Gráficos',
    'usuarios' => 'Usuarios',
    'cuenta'   => 'Mi cuenta',
];

// Solo administrador y socios ven la actividad de los demás.
function act_puede_ver(?array $u): bool
{
    return $u && acceso_total($u);
}

// Registra el pulso de una pestaña y borra las pestañas viejas del mismo usuario
// (la fila más reciente siempre se conserva, para mostrar «Última actividad»).
function act_registrar(array $u, string $pestana, string $seccion, ?int $proyecto, ?int $grafico, bool $visible): void
{
    if (!isset(ACT_SECCIONES[$seccion])) $seccion = 'inicio';
    if ($seccion !== 'graficos') $proyecto = $grafico = null;
    if ($proyecto === null) $grafico = null;
    db()->prepare('INSERT INTO actividad (usuario_id, pestana, seccion, proyecto_id, grafico_id, visible, visto)
                   VALUES (?, ?, ?, ?, ?, ?, NOW())
                   ON DUPLICATE KEY UPDATE seccion = VALUES(seccion), proyecto_id = VALUES(proyecto_id),
                   grafico_id = VALUES(grafico_id), visible = VALUES(visible), visto = NOW()')
        ->execute([$u['id'], $pestana, $seccion, $proyecto, $grafico, $visible ? 1 : 0]);
    db()->prepare('DELETE FROM actividad WHERE usuario_id = ? AND pestana <> ? AND visto < NOW() - INTERVAL 10 MINUTE')
        ->execute([$u['id'], $pestana]);
}

// Última actividad de cada cuenta activa (la pestaña con el pulso más reciente).
// Devuelve [usuario_id => ['id','nombre','seg','conectado','visible','lugar']]; sin pulsos: seg = null.
function act_lista(): array
{
    $filas = db()->query(
        'SELECT u.id, u.nombre, a.seccion, a.visible, TIMESTAMPDIFF(SECOND, a.visto, NOW()) AS seg,
                c.nombre AS cliente, p.nombre AS proyecto, p.tipo, p.anio, g.codigo, g.nombre AS grafico
           FROM usuarios u
      LEFT JOIN actividad a ON a.usuario_id = u.id
                AND a.visto = (SELECT MAX(a2.visto) FROM actividad a2 WHERE a2.usuario_id = u.id)
      LEFT JOIN g_proyectos p ON p.id = a.proyecto_id
      LEFT JOIN g_clientes c ON c.id = p.cliente_id
      LEFT JOIN g_graficos g ON g.id = a.grafico_id AND g.proyecto_id = a.proyecto_id AND g.eliminado IS NULL
          WHERE u.activo = 1
       ORDER BY u.nombre'
    )->fetchAll();
    $lista = [];
    foreach ($filas as $f) {
        $id = (int) $f['id'];
        if (isset($lista[$id])) continue; // dos pestañas con el mismo segundo
        $seg = $f['seg'] === null ? null : max(0, (int) $f['seg']);
        $lista[$id] = [
            'id'        => $id,
            'nombre'    => $f['nombre'],
            'seg'       => $seg,
            'conectado' => $seg !== null && $seg < ACT_CONECTADO_SEG,
            'visible'   => (int) $f['visible'] === 1,
            'lugar'     => $seg === null ? '' : act_lugar($f),
        ];
    }
    return $lista;
}

// «Gráficos › Cliente › Proyecto › G03 Nombre», o solo el nombre de la sección.
function act_lugar(array $f): string
{
    $partes = [ACT_SECCIONES[$f['seccion']] ?? 'Panel'];
    if ($f['cliente'] !== null) {
        $partes[] = $f['cliente'];
        $partes[] = $f['proyecto'] !== '' ? $f['proyecto'] : (($f['tipo'] === 'r' ? 'Reporte' : 'Memoria') . ' ' . $f['anio']);
        if ($f['codigo'] !== null) {
            $partes[] = trim($f['codigo'] . ' ' . ($f['grafico'] !== $f['codigo'] ? $f['grafico'] : ''));
        }
    }
    return implode(' › ', $partes);
}

function act_hace(int $seg): string
{
    if ($seg < 60) return 'hace menos de un minuto';
    $m = intdiv($seg, 60);
    if ($m < 60) return 'hace ' . $m . ($m === 1 ? ' minuto' : ' minutos');
    $h = intdiv($m, 60);
    if ($h < 24) return 'hace ' . $h . ($h === 1 ? ' hora' : ' horas');
    $d = intdiv($h, 24);
    return 'hace ' . $d . ($d === 1 ? ' día' : ' días');
}

// Preparado para el aviso por gráfico (aún sin uso): quiénes tienen abierto un gráfico ahora,
// sin contar al usuario indicado. Devuelve [['id','nombre','seg'], …].
function act_en_grafico(int $grafico_id, int $excluir_usuario = 0): array
{
    $st = db()->prepare('SELECT u.id, u.nombre, MIN(TIMESTAMPDIFF(SECOND, a.visto, NOW())) AS seg
                           FROM actividad a JOIN usuarios u ON u.id = a.usuario_id
                          WHERE a.grafico_id = ? AND a.usuario_id <> ? AND a.visto > NOW() - INTERVAL ' . ACT_CONECTADO_SEG . ' SECOND
                       GROUP BY u.id, u.nombre');
    $st->execute([$grafico_id, $excluir_usuario]);
    return $st->fetchAll();
}
