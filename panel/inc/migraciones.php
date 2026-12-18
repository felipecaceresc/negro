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
    7 => [
        // Sitio público: datos propios (prefijo s_), separados del generador.
        // Tipos de proyecto y rubros: las dos listas de la frase de filtro del home.
        "CREATE TABLE IF NOT EXISTS s_tipos (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(80) NOT NULL,
            slug VARCHAR(80) NOT NULL UNIQUE,
            orden SMALLINT NOT NULL DEFAULT 0,
            visible TINYINT(1) NOT NULL DEFAULT 1
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS s_rubros (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(80) NOT NULL,
            slug VARCHAR(80) NOT NULL UNIQUE,
            orden SMALLINT NOT NULL DEFAULT 0,
            visible TINYINT(1) NOT NULL DEFAULT 1
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        // El rubro va en el cliente; el proyecto lo hereda salvo que tenga uno propio.
        "CREATE TABLE IF NOT EXISTS s_clientes (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(160) NOT NULL,
            slug VARCHAR(160) NOT NULL UNIQUE,
            rubro_id INT UNSIGNED NULL,
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_scli_rubro FOREIGN KEY (rubro_id) REFERENCES s_rubros(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        // Serie: ediciones de un mismo proyecto (Memoria Transbank 2023, 2024, 2025).
        "CREATE TABLE IF NOT EXISTS s_series (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            cliente_id INT UNSIGNED NOT NULL,
            nombre VARCHAR(160) NOT NULL,
            CONSTRAINT fk_sser_cliente FOREIGN KEY (cliente_id) REFERENCES s_clientes(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        // titulo: corto, para listados («Memoria»); titulo_ficha: el de la ficha («Memoria Corporativa Transbank»).
        // texto: HTML acotado (p, h3, ul, strong, em, a). modulo: tamaño de su ventana automática (vistas filtradas).
        // foco_x/foco_y: punto focal de la portada en %, para recortarla en cualquier formato de ventana.
        "CREATE TABLE IF NOT EXISTS s_proyectos (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            cliente_id INT UNSIGNED NOT NULL,
            serie_id INT UNSIGNED NULL,
            tipo_id INT UNSIGNED NULL,
            rubro_id INT UNSIGNED NULL,
            titulo VARCHAR(200) NOT NULL,
            titulo_ficha VARCHAR(255) NOT NULL DEFAULT '',
            anio SMALLINT UNSIGNED NULL,
            slug VARCHAR(200) NOT NULL UNIQUE,
            texto MEDIUMTEXT NULL,
            portada_id INT UNSIGNED NULL,
            foco_x TINYINT UNSIGNED NOT NULL DEFAULT 50,
            foco_y TINYINT UNSIGNED NOT NULL DEFAULT 50,
            modulo VARCHAR(5) NOT NULL DEFAULT '1x1',
            estado ENUM('borrador','publicado','oculto') NOT NULL DEFAULT 'borrador',
            orden INT NOT NULL DEFAULT 0,
            wp_id INT UNSIGNED NULL UNIQUE,
            ejemplo TINYINT(1) NOT NULL DEFAULT 0,
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            actualizado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            KEY sproy_estado (estado, anio),
            CONSTRAINT fk_sproy_cliente FOREIGN KEY (cliente_id) REFERENCES s_clientes(id),
            CONSTRAINT fk_sproy_serie FOREIGN KEY (serie_id) REFERENCES s_series(id) ON DELETE SET NULL,
            CONSTRAINT fk_sproy_tipo FOREIGN KEY (tipo_id) REFERENCES s_tipos(id) ON DELETE SET NULL,
            CONSTRAINT fk_sproy_rubro FOREIGN KEY (rubro_id) REFERENCES s_rubros(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        // Imágenes y videos de cada proyecto. Archivos en subidas/sitio/<proyecto>/. galeria = 0: solo portada.
        "CREATE TABLE IF NOT EXISTS s_medios (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            proyecto_id INT UNSIGNED NOT NULL,
            tipo ENUM('imagen','video') NOT NULL DEFAULT 'imagen',
            archivo VARCHAR(255) NOT NULL,
            ancho SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            alto SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            alt VARCHAR(255) NOT NULL DEFAULT '',
            orden SMALLINT NOT NULL DEFAULT 0,
            galeria TINYINT(1) NOT NULL DEFAULT 1,
            origen VARCHAR(500) NOT NULL DEFAULT '',
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY smed_proyecto (proyecto_id, orden),
            CONSTRAINT fk_smed_proyecto FOREIGN KEY (proyecto_id) REFERENCES s_proyectos(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        // Portada del home: ventanas (accesos directos) en una grilla de 4 × 6. Un proyecto puede tener varias.
        // medio_id vacío = portada del proyecto. col/fila desde 1; ancho/alto en módulos.
        "CREATE TABLE IF NOT EXISTS s_ventanas (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            proyecto_id INT UNSIGNED NOT NULL,
            medio_id INT UNSIGNED NULL,
            col TINYINT UNSIGNED NOT NULL,
            fila TINYINT UNSIGNED NOT NULL,
            ancho TINYINT UNSIGNED NOT NULL DEFAULT 1,
            alto TINYINT UNSIGNED NOT NULL DEFAULT 1,
            foco_x TINYINT UNSIGNED NULL,
            foco_y TINYINT UNSIGNED NULL,
            KEY sven_pos (fila, col),
            CONSTRAINT fk_sven_proyecto FOREIGN KEY (proyecto_id) REFERENCES s_proyectos(id) ON DELETE CASCADE,
            CONSTRAINT fk_sven_medio FOREIGN KEY (medio_id) REFERENCES s_medios(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        // Etiquetas: la estructura queda creada; no se muestran hasta que Negro defina si se usan.
        "CREATE TABLE IF NOT EXISTS s_tags (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(80) NOT NULL,
            slug VARCHAR(80) NOT NULL UNIQUE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        "CREATE TABLE IF NOT EXISTS s_proyecto_tags (
            proyecto_id INT UNSIGNED NOT NULL,
            tag_id INT UNSIGNED NOT NULL,
            PRIMARY KEY (proyecto_id, tag_id),
            CONSTRAINT fk_spt_proyecto FOREIGN KEY (proyecto_id) REFERENCES s_proyectos(id) ON DELETE CASCADE,
            CONSTRAINT fk_spt_tag FOREIGN KEY (tag_id) REFERENCES s_tags(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",

        // Listas iniciales, tomadas del prototipo de Negro (editables después desde el panel).
        "INSERT IGNORE INTO s_tipos (nombre, slug, orden) VALUES
            ('exposiciones','exposiciones',1), ('identidad','identidad',2), ('memorias','memorias',3),
            ('publicaciones','publicaciones',4), ('reportes integrados','reportes-integrados',5),
            ('sitios web','sitios-web',6), ('sostenibilidad','sostenibilidad',7)",
        "INSERT IGNORE INTO s_rubros (nombre, slug, orden) VALUES
            ('cultura','cultura',1), ('finanzas','finanzas',2), ('industria','industria',3),
            ('inmobiliario','inmobiliario',4), ('logística','logistica',5), ('minería','mineria',6),
            ('servicios sanitarios','servicios-sanitarios',7), ('telecomunicaciones','telecomunicaciones',8),
            ('turismo','turismo',9)",
    ],
    8 => [
        // Optimización de imágenes del sitio: póster (cuadro fijo de un GIF o video), miniatura difusa para la
        // carga progresiva (lqip, data URI de ~20 px), color promedio y variantes WebP.
        "ALTER TABLE s_medios
            ADD COLUMN poster VARCHAR(255) NOT NULL DEFAULT '' AFTER archivo,
            ADD COLUMN lqip VARCHAR(2000) NOT NULL DEFAULT '' AFTER alto,
            ADD COLUMN color CHAR(7) NOT NULL DEFAULT '' AFTER lqip,
            ADD COLUMN webp TINYINT(1) NOT NULL DEFAULT 0 AFTER color,
            ADD COLUMN optimizado TINYINT(1) NOT NULL DEFAULT 0 AFTER webp",
    ],
    9 => [
        // Kuhane (marca de trajes de surf) pasa de inmobiliario a industria
        "UPDATE s_clientes SET rubro_id = (SELECT id FROM s_rubros WHERE slug = 'industria') WHERE slug = 'kuhane'",
    ],
    10 => [
        // Editor visual del sitio: la portada se arma en borrador (borrador = 1) y se publica de una vez;
        // orden manual de la vista lista (0 = sin orden manual: va primero, por año).
        "ALTER TABLE s_ventanas ADD COLUMN borrador TINYINT(1) NOT NULL DEFAULT 0 AFTER foco_y, ADD KEY sven_borrador (borrador)",
        "ALTER TABLE s_proyectos ADD COLUMN orden_lista INT NOT NULL DEFAULT 0 AFTER orden",
    ],
    11 => [
        // Editor del sitio sin guardado directo: los cambios de cada proyecto se guardan en borrador (JSON) y
        // llegan al sitio con «Publicar»; los archivos subidos quedan pendientes (no se ven) hasta publicar.
        // Galería de la ficha en 3 columnas: cada medio ocupa 1, 2 o 3.
        "ALTER TABLE s_proyectos ADD COLUMN borrador LONGTEXT NULL",
        "ALTER TABLE s_medios ADD COLUMN pendiente TINYINT(1) NOT NULL DEFAULT 0, ADD COLUMN cols TINYINT NOT NULL DEFAULT 3",
        // Páginas institucionales (menú del sitio): con enlace externo, el menú apunta ahí (páginas aún en el sitio actual)
        "CREATE TABLE IF NOT EXISTS s_paginas (
            id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            titulo VARCHAR(160) NOT NULL,
            slug VARCHAR(160) NOT NULL,
            texto MEDIUMTEXT NULL,
            enlace VARCHAR(500) NULL,
            orden INT NOT NULL DEFAULT 0,
            estado ENUM('borrador','publicado','oculto') NOT NULL DEFAULT 'borrador',
            borrador LONGTEXT NULL,
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY spag_slug (slug)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "INSERT IGNORE INTO s_paginas (titulo, slug, enlace, orden, estado) VALUES
            ('Servicios', 'servicios', 'https://negro.cl/servicios/', 1, 'publicado'),
            ('Nosotros', 'nosotros', 'https://negro.cl/nosotros/', 2, 'publicado')",
    ],
    12 => [
        // Título visible de cada página, independiente del nombre en el menú (NULL = el mismo; '' = sin título visible)
        "ALTER TABLE s_paginas ADD COLUMN encabezado VARCHAR(255) NULL AFTER titulo",
    ],
    13 => [
        // Páginas armadas con bloques: filas en una grilla de 12 columnas, con bloques de texto e imagen (JSON).
        // `texto` se conserva con el texto de todos los bloques (resumen y regla del enlace externo).
        "ALTER TABLE s_paginas ADD COLUMN bloques LONGTEXT NULL AFTER texto",
        // Imágenes de las páginas (en subidas/sitio/paginas/<id>/), optimizadas como las de los proyectos
        "CREATE TABLE IF NOT EXISTS s_pag_medios (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            pagina_id INT UNSIGNED NOT NULL,
            tipo ENUM('imagen','video') NOT NULL DEFAULT 'imagen',
            archivo VARCHAR(255) NOT NULL,
            poster VARCHAR(255) NOT NULL DEFAULT '',
            ancho SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            alto SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            lqip VARCHAR(2000) NOT NULL DEFAULT '',
            color CHAR(7) NOT NULL DEFAULT '',
            webp TINYINT(1) NOT NULL DEFAULT 0,
            optimizado TINYINT(1) NOT NULL DEFAULT 0,
            origen VARCHAR(500) NOT NULL DEFAULT '',
            creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY spm_pagina (pagina_id),
            CONSTRAINT fk_spm_pagina FOREIGN KEY (pagina_id) REFERENCES s_paginas(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
    ],
    14 => [
        // Antetítulo y bajada del título de la página (opcionales)
        "ALTER TABLE s_paginas ADD COLUMN ante VARCHAR(300) NULL AFTER encabezado, ADD COLUMN bajada VARCHAR(500) NULL AFTER ante",
    ],
];
