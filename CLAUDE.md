# negro — instrucciones del repositorio

Sitio, panel y generador de gráficos para Negro Diseño (negro.cl). Lo desarrolla Felipe Cáceres con Claude.

## Contexto
- Felipe no usa editor de código local ni maneja SQL/phpMyAdmin. Toda operación de base de datos debe resolverse con archivos PHP que se ejecutan desde el navegador (como `panel/instalar.php`), o con instrucciones paso a paso a nivel básico.
- Desarrollo en el servidor de Felipe (ACSystem, cPanel), en un subdominio de choike.cl. Después se migra al hosting definitivo de Negro (aún no definido).
- Publicación automática: cada push a `main` sube los cambios por FTP al subdominio (`.github/workflows/publicar.yml`, secretos FTP_SERVER, FTP_USERNAME, FTP_PASSWORD). No toca `config.php`.

## Stack
- PHP sin frameworks (compatible con PHP 7.4+), MySQL con PDO, sin Composer.
- Sin rutas absolutas ni datos del servidor en el código. La única configuración es `config.php` en la raíz, generado por el instalador y excluido de git.
- Textos de interfaz en español, redacción técnica y precisa.

## Estructura
- `index.php` — sitio público (por ahora un aviso de desarrollo).
- `panel/` — panel de administración.
  - `inc/funciones.php` — funciones comunes, roles (`ROLES`) y módulos (`MODULOS`, con los roles que acceden).
  - `inc/bootstrap.php` — carga config, base de datos y sesión; `requerir_sesion()`, `requerir_modulo()`, `puede()`.
  - `inc/cabecera.php` / `inc/pie.php` — marco y barra de navegación superior.
  - `index.php` — inicio: saludo sin signos de exclamación (7 de 10 «Hola, Nombre»; 3 de 10 «Buenos días / Buenas tardes / Buenas noches, Nombre» según la hora de Santiago), fecha discreta, «¿Qué quieres hacer?» y tarjetas con ícono SVG animado en CSS (sutil, continuo; respeta prefers-reduced-motion): «Administrar el sitio web» y «Crear gráficos».
  - `instalar.php` — crea `config.php`, tablas y la primera cuenta de socio; se bloquea cuando hay usuarios.
  - `inc/migraciones.php` — cambios de esquema numerados; `migrar()` (bootstrap) aplica los pendientes al abrir cualquier página.
  - `sitio.php` — módulo Sitio (en desarrollo). `usuarios.php` — solo socios. `datos-ejemplo.php` — solo socios: borra definitivamente clientes del generador (con proyectos, gráficos, versiones y asignaciones) y crea tres clientes de ejemplo; sirve también para limpiar antes del lanzamiento.
  - `graficos.php` — biblioteca (una sola vista, en columnas; recuerda por usuario y navegador la última posición y el orden de clientes A–Z / recientes, en localStorage `bib-<uid>`; el orden se cambia con el ícono a la derecha del título «Clientes» (A–Z o reloj); «+ Nuevo gráfico» abre el editor con `&nuevo=1`); vista de columnas (clientes › proyectos › gráficos › vista previa; flechas y Enter), con vista previa solo al elegir proyecto o gráfico (el gráfico se dibuja), modal de nuevo cliente y modal de nuevo proyecto («Partir de» un proyecto anterior o en blanco; nombre y código libres; estilo gráfico con muestras dibujadas; página de InDesign plegable); JS y CSS en `assets/graficos/biblioteca.*`; un colaborador con un solo proyecto activo entra directo al editor (la biblioteca queda en `?lista=1`); `graficos-proyecto.php` — ficha del proyecto, gráficos y colaboradores asignados; `inc/graficos.php` — funciones del módulo.
  - `graficos-editor.php` — editor (mesa de trabajo, estilo del proyecto, vista de página, exportación SVG/PNG); `assets/graficos/render.js` (dibujo D3 compartido con la biblioteca), `assets/graficos/editor.js` y `editor.css` (portados de la maqueta v7, estética neutra); `assets/vendor/` — d3 7.9.0 y xlsx 0.18.5 locales.
  - `assets/graficos/fuentes.js` — selector de tipografías instaladas (queryLocalFonts en Chrome/Edge; en Firefox/Safari, lista de familias habituales comprobadas con canvas), usado en el modal de nuevo proyecto y en «Estilo del proyecto». Tres familias por proyecto (`font`, `font2`, `font3`; secundaria y terciaria opcionales: vacías no aparecen en el combo de familia de los roles y los roles que las usaban pasan a la principal); cada rol elige familia 1/2/3 (el combo muestra «Principal · Nombre»; `familiaRol` en render.js) y peso. Variantes: `variantesDe(f)` en fuentes.js las conoce en Adobe Fonts (caras del proyecto web) y en fuentes del equipo con Chrome/Edge (queryLocalFonts; si el permiso ya se dio se cargan solas, `fuentesEquipoSiHayPermiso`); en Firefox/Safari devuelve null y el selector muestra los nueve pesos. Si se conocen, el peso de cada rol es una lista con los nombres de las variantes (Regular, SemiBold, Bold…; sin números) y un peso guardado que no existe se ajusta solo al más cercano; si no se conocen, es un campo de texto (`r.wn`, con sugerencias) donde se escribe el nombre como aparece en InDesign y `pesoDeEstilo` lo traduce al número (`r.w`). Secundaria y terciaria llevan «Opcional» como texto de ejemplo en el campo. `pesoReal(f, w)` elige el peso existente más cercano (regla de CSS) y render.js lo usa en pantalla y en la exportación, para que Illustrator no reemplace la fuente. Nunca simular variantes: los textos llevan `font-synthesis: none` (sin negritas, cursivas ni versalitas falsas). Peso por defecto de valores y cifra central: 700.
  - Adobe Fonts: el navegador no ve las fuentes que Creative Cloud activa en el computador (comprobado en Firefox). Un solo proyecto web para todo Negro, conectado en `graficos-tipografias.php` (opción avanzada: enlace al pie del selector de tipografías; todos ven las familias, corrigen nombres y actualizan; solo socios conectan y desconectan). Se pega el código `<link …use.typekit.net/ID.css>` (el navegador envía solo el identificador: el firewall del servidor responde 403 a formularios con HTML); el servidor descarga el CSS y guarda en `ajustes['adobe_fonts']` el ID y las familias con sus caras (`g_adobe_*` en `inc/graficos.php`). Cada familia tiene nombre web (proxima-nova) y nombre en el computador (Proxima Nova, editable): fuentes.js registra cada cara con FontFace bajo el nombre de computador, que es el que se usa en el estilo y sale en el SVG. `g_adobe_cabeza()` vuelve a leer el proyecto en cada carga de página (`g_adobe_refrescar`, espera máx. 4 s; si Adobe no responde usa la lista guardada), así una fuente agregada en Adobe aparece al recargar; inserta el `<link>` de Adobe (necesario por licencia, cuenta las visitas) y `window.ADOBE_FONTS` en la biblioteca y el editor. El PNG incrusta las fuentes como datos solo para rasterizar (`incrustarAdobe`); el SVG exportado lleva solo el nombre. Las fuentes instaladas en el computador se siguen usando igual. Excepción a «no enlazar recursos externos».
  - `graficos-api.php` — API JSON del editor (CSRF en cabecera X-CSRF): proyecto, otro, estado, bloquear, liberar, guardar_grafico, posiciones, crear_graficos, eliminar_grafico, guardar_proyecto.
  - Guardado automático (~0,7 s tras cada cambio), versión en g_versiones cada 5 min o al eliminar, bloqueo por gráfico con latido cada 60 s y vencimiento a los 3 min; `bloqueo_token` identifica la pestaña. Los tiempos se calculan en MySQL (TIMESTAMPDIFF), no con time() de PHP.
  - Rellenos por capas (render.js: `capasDe`, `aCapas`, `colorDe`, `fijarColor`, `painter`, `expandirCapas`): cada relleno es `{layers:[…]}` de abajo hacia arriba; capas plano / degradado (varias paradas, lineal o radial) / achurado / trama cruzada / puntos (color plano o degradado, este último con máscara), con opacidad y visibilidad. El formato plano antiguo `{type,c1,c2,…}` se convierte al leer. Las marcas con varias capas se dibujan repetidas (una copia por capa). Interfaz (editor.js `editorRelleno`): modo simple (tipo + colores) y opciones avanzadas (capas y degradados) que se abren con el ícono de ajustes junto a las flechas de orden de cada muestra.
  - Pendiente del generador: muestras de color con nombre (Pantone/CMYK) que salgan como tintas planas en el PDF; importar estilo desde proyectos de otros clientes (botón «Importar estilo…»); trama personalizada desde SVG; exportar PDF (con Adobe Fonts: revisar licencia de incrustación, o textos a contornos), textos a contornos (casilla opcional al exportar; necesita el archivo de la fuente: queryLocalFonts en Chrome/Edge, en Firefox/Safari solo con fuentes subidas al servidor, lo que implica licencias; por revisar más adelante), ZIP en lote, restaurar versiones, colores ligados a muestras de InDesign.

## Roles
- socio: todo. editor: módulo Sitio. colaborador: módulo Gráficos (a futuro, acotado a sus memorias).

## Orden de trabajo
1. Panel base (hecho en su versión inicial).
2. Generador de gráficos (D3.js) como módulo del panel.
3. Sitio público, cuando Negro defina el diseño; después se aplica ese estilo al panel.

## Decisiones del proyecto
- Proyectos del generador con nombre y código libres (no se fuerza memoria/reporte); prefijo de archivos `slugcliente_código_G01`; código único por cliente. Las columnas tipo/anio quedan por compatibilidad.
- Datos del sitio y del generador separados: el generador usa sus propias tablas con prefijo `g_` (g_clientes, g_proyectos, g_graficos, g_versiones, g_asignaciones). No compartir la tabla de clientes con el sitio.
- Logo en la barra superior: `assets/img/logo-negro.png` (versión oscura generada desde el PNG blanco del sitio actual, que está en `logo-negro-blanco.png`); `LOGO_URL` en `inc/funciones.php`, área de 160 × 32 px. Reemplazar por SVG cuando Negro lo entregue. No enlazar recursos externos.
- Permisos por cliente para colaboradores (crear proyectos dentro de un cliente asignado): pendiente de conversar con Negro; hoy se asigna solo por proyecto.
- Sitio solo en español (el actual no tiene inglés; no se cotizó traducción).
- Estética neutra en todo el panel, incluido el generador, hasta que Negro entregue sus parámetros de diseño. No usar el estilo personal de Felipe (fondo papel, Bricolage, IBM Plex, tinta azul, acento rojo), aunque la maqueta del generador lo tenga.
- Maqueta de referencia del generador (v7): artifact «Generador de gráficos» de Felipe (slug e5df92fc-f3e0-4966-bd7b-3eee1bdb8576).

## Cambios en la base de datos
Toda tabla nueva o cambio de esquema va como migración nueva en `panel/inc/migraciones.php` (número siguiente; nunca editar una ya publicada). Se aplica sola al abrir el panel. Nunca pedir a Felipe que pegue SQL.
