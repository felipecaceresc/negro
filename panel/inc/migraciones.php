<?php
// Cambios de esquema de la base de datos, en orden. El panel aplica solo los pendientes
// al abrir cualquier página (ver migrar() en bootstrap.php). Nunca editar una migración ya
// publicada: agregar una nueva con el número siguiente.

return [
    1 => [
        // Generador de gráficos: datos propios, separados del sitio web.
        "CREATE TABLE IF NOT EXISTS g_clientes (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(160) NOT NULL,
            slug VARCHAR(60) NOT NULL UNIQUE,
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS g_proyectos (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            cliente_id INT UNSIGNED NOT NULL,
            tipo ENUM('m','r') NOT NULL DEFAULT 'm',
            anio SMALLINT UNSIGNED NOT NULL,
            unidad VARCHAR(4) NOT NULL DEFAULT 'mm',
            estilo LONGTEXT NULL,
            pagina LONGTEXT NULL,
            archivado TINYINT(1) NOT NULL DEFAULT 0,
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            actualizado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY proyecto_unico (cliente_id, tipo, anio),
            CONSTRAINT fk_proy_cliente FOREIGN KEY (cliente_id) REFERENCES g_clientes(id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS g_graficos (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            proyecto_id INT UNSIGNED NOT NULL,
            codigo VARCHAR(20) NOT NULL,
            nombre VARCHAR(200) NOT NULL DEFAULT '',
            tipo VARCHAR(30) NOT NULL DEFAULT 'columnas',
            datos LONGTEXT NULL,
            opciones LONGTEXT NULL,
            hoja SMALLINT NULL,
            px DECIMAL(8,2) NULL,
            py DECIMAL(8,2) NULL,
            por_revisar TINYINT(1) NOT NULL DEFAULT 0,
            bloqueado_por INT UNSIGNED NULL,
            bloqueado_en DATETIME NULL,
            eliminado DATETIME NULL,
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            actualizado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            actualizado_por INT UNSIGNED NULL,
            KEY graf_proyecto (proyecto_id),
            CONSTRAINT fk_graf_proyecto FOREIGN KEY (proyecto_id) REFERENCES g_proyectos(id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS g_versiones (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            grafico_id INT UNSIGNED NOT NULL,
            contenido LONGTEXT NOT NULL,
            usuario_id INT UNSIGNED NULL,
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY ver_grafico (grafico_id, creado),
            CONSTRAINT fk_ver_grafico FOREIGN KEY (grafico_id) REFERENCES g_graficos(id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS g_asignaciones (
            usuario_id INT UNSIGNED NOT NULL,
            proyecto_id INT UNSIGNED NOT NULL,
            PRIMARY KEY (usuario_id, proyecto_id),
            CONSTRAINT fk_asig_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
            CONSTRAINT fk_asig_proyecto FOREIGN KEY (proyecto_id) REFERENCES g_proyectos(id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
    ],
    2 => [
        // Identifica la pestaña que tiene el bloqueo, para que el cierre de una pestaña no libere el de otra
        "ALTER TABLE g_graficos ADD COLUMN bloqueo_token VARCHAR(20) NULL AFTER bloqueado_en",
    ],
    3 => [
        // Proyectos con nombre y código libres (antes: tipo memoria/reporte + año)
        "ALTER TABLE g_proyectos ADD COLUMN nombre VARCHAR(160) NOT NULL DEFAULT '' AFTER cliente_id, ADD COLUMN codigo VARCHAR(40) NOT NULL DEFAULT '' AFTER nombre",
        "UPDATE g_proyectos SET nombre = CONCAT(IF(tipo = 'r', 'Reporte', 'Memoria'), ' ', anio), codigo = CONCAT(tipo, anio)",
        "ALTER TABLE g_proyectos ADD UNIQUE KEY codigo_unico (cliente_id, codigo)",
        "ALTER TABLE g_proyectos DROP INDEX proyecto_unico",
        "ALTER TABLE g_proyectos MODIFY anio SMALLINT UNSIGNED NULL",
    ],
    4 => [
        // Ajustes generales del panel (clave → valor JSON). Primer uso: proyecto web de Adobe Fonts.
        "CREATE TABLE IF NOT EXISTS ajustes (
            clave VARCHAR(60) NOT NULL PRIMARY KEY,
            valor LONGTEXT NULL,
            actualizado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
    ],
    5 => [
        // Rol administrador (acceso total, como socio, para quien desarrolla y mantiene el panel).
        // La cuenta de Felipe pasa de socio a administrador.
        "ALTER TABLE usuarios MODIFY rol ENUM('admin','socio','editor','colaborador') NOT NULL DEFAULT 'editor'",
        "UPDATE usuarios SET rol = 'admin' WHERE rol = 'socio' AND (nombre LIKE '%Felipe%' OR email LIKE '%felipe%')",
    ],
    6 => [
        // Actividad en el panel: un pulso por pestaña abierta cada 60 s (inc/actividad.php).
        // Una fila por usuario y pestaña; grafico_id indexado para el futuro aviso por gráfico.
        "CREATE TABLE IF NOT EXISTS actividad (
            usuario_id INT UNSIGNED NOT NULL,
            pestana VARCHAR(20) NOT NULL,
            seccion VARCHAR(20) NOT NULL,
            proyecto_id INT UNSIGNED NULL,
            grafico_id INT UNSIGNED NULL,
            visible TINYINT(1) NOT NULL DEFAULT 1,
            visto DATETIME NOT NULL,
            PRIMARY KEY (usuario_id, pestana),
            KEY act_visto (visto),
            KEY act_grafico (grafico_id, visto),
            CONSTRAINT fk_act_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
    ],
];
