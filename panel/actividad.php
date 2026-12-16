<?php
// Pulso de actividad (POST, JSON, cabecera X-CSRF) que envía assets/actividad.js cada 60 s.
// Responde con la actividad de todas las cuentas solo a administrador y socios.
require __DIR__ . '/inc/bootstrap.php';
require __DIR__ . '/inc/actividad.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$u = usuario_actual();
$token_ok = hash_equals(csrf_token(), (string) ($_SERVER['HTTP_X_CSRF'] ?? ''));
// Se libera la sesión de inmediato para no retrasar el guardado del editor (PHP bloquea la sesión por petición)
session_write_close();

if (!$u || $_SERVER['REQUEST_METHOD'] !== 'POST' || !$token_ok) {
    http_response_code($u ? 400 : 401);
    exit('{"ok":false}');
}

$e = json_decode(file_get_contents('php://input'), true) ?: [];
$pestana = preg_replace('/[^a-z0-9]/i', '', (string) ($e['tab'] ?? '')) ?: 'sin';
$seccion = (string) ($e['seccion'] ?? '');
$proyecto = (int) ($e['proyecto'] ?? 0) ?: null;
$grafico = (int) ($e['grafico'] ?? 0) ?: null;

if ($proyecto !== null) {
    require __DIR__ . '/inc/graficos.php';
    if (!puede('graficos', $u) || !g_puede_ver_proyecto($u, $proyecto)) $proyecto = $grafico = null;
}

act_registrar($u, substr($pestana, 0, 20), $seccion, $proyecto, $grafico, !empty($e['visible']));

$r = ['ok' => true];
if (act_puede_ver($u)) {
    $r['usuarios'] = array_values(act_lista());
}
echo json_encode($r, JSON_UNESCAPED_UNICODE);
