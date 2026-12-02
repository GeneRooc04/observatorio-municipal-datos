# Instalación

## Estructura

- `frontend/`: panel de administración (`/admin`), encuesta pública (`/encuesta`) y formularios públicos (`/formularios`).
- `backend/`: API REST, autenticación JWT, formularios, preguntas, respuestas y envío de correos.
- `database/observatorio_schema.sql`: esquema MySQL completo; crea la base `observatorio_db`.
- `iframes/`: código para incrustar la encuesta (`encuesta.html`) y los formularios (`formularios.html`) en un sitio web.

## Configuración

1. Crear un único `.env` en la carpeta principal (lo leen el backend y el frontend) con:
   `PORT`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `CLIENT_ORIGIN`,
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` y `VITE_API_BASE_URL`.
2. En producción, agregar `NODE_ENV=production` (la API solo acepta los dominios de `CLIENT_ORIGIN`)
   y, si hay un proxy (Apache, Nginx, IIS, Cloudflare...), `TRUST_PROXY` con la cantidad de saltos a confiar.
3. Importar `database/observatorio_schema.sql` en MySQL para crear la base `observatorio_db`.

## Publicación en una carpeta de Apache

Si el sistema se publica dentro de una carpeta del sitio, por ejemplo `https://<servidor>/<carpeta>/`:

- En el `.env`: `BASE_PATH=/<carpeta>`, `VITE_API_BASE_URL=/<carpeta>` y `TRUST_PROXY=loopback`.
- Compilar el frontend (`cd frontend`, `npm ci`, `npm run build`) después de completar el `.env`.
- Activar `mod_rewrite`, `mod_proxy` y `mod_proxy_http` en Apache, con `AllowOverride All` en esa carpeta.
- Ajustar las rutas del `.htaccess` de la raíz a `<carpeta>`. Este archivo solo entrega `frontend/dist`
  y reenvía `/api` al backend; el `.env`, el backend y el código nunca se entregan.

## Súper administrador fijo

El súper administrador principal se define en `backend/src/config/protectedAdmin.js`
(en este repositorio tiene datos de ejemplo). Al arrancar, el backend verifica que exista
y esté activo; si falta, lo crea junto con su departamento y le envía una contraseña temporal
por correo. Desde el sistema no se puede desactivar ni cambiarle la cédula, el correo o el rol.

## Comandos

- Backend: `cd backend` y luego `npm run dev`
- Frontend: `cd frontend` y luego `npm run dev`

Scripts del backend:

- `node scripts/createAdmin.js <nombre> <correo> <contraseña> [cédula]`: crea un administrador desde la terminal.
- `npm run import:users -- <archivo.xlsx> [--apply] [--send-email]`: importa usuarios desde Excel (sin `--apply` solo muestra un resumen).
- `npm run normalize:names [-- --apply]`: deja los nombres de usuario con mayúscula inicial.
