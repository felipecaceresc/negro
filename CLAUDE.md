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
  - `index.php` — inicio: saludo sin signos de exclamación (7 de 10 «Hola, Nombre»; 3 de 10 «Buenos días / Buenas tardes / Buenas noches, Nombre» según la hora de Santiago) y acceso a los módulos según el rol.
  - `instalar.php` — crea `config.php`, tablas y la primera cuenta de socio; se bloquea cuando hay usuarios.
  - `sitio.php`, `graficos.php` — módulos (en desarrollo). `usuarios.php` — solo socios.

## Roles
- socio: todo. editor: módulo Sitio. colaborador: módulo Gráficos (a futuro, acotado a sus memorias).

## Orden de trabajo
1. Panel base (hecho en su versión inicial).
2. Generador de gráficos (D3.js) como módulo del panel.
3. Sitio público, cuando Negro defina el diseño; después se aplica ese estilo al panel.

## Cambios en la base de datos
Toda tabla nueva o cambio de esquema debe aplicarse con un script PHP de migración que se abra desde el navegador, nunca pidiendo a Felipe que pegue SQL.
