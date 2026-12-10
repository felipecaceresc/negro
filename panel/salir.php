<?php
require __DIR__ . '/inc/funciones.php';
iniciar_sesion();
$_SESSION = [];
session_destroy();
redirigir('login.php');
