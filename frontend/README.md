# Frontend — Observatorio Municipal de Datos

Interfaz web en React + Vite para el Observatorio Municipal de Datos de la Municipalidad de Palmares.

## Estructura

- `src/pages/admin/`: panel administrativo (inicio de sesión, panel de control, formularios, organización, administradores, mi departamento, perfil).
- `src/pages/survey/`: encuesta pública (`/encuesta`), una pregunta al azar.
- `src/pages/forms/`: formularios públicos (`/formularios`) y descarga de resultados en PDF.
- `src/components/`: componentes compartidos (Alert, ConfirmDialog, Modal, PasswordInput, SelectMenu).
- `src/lib/`: clientes HTTP hacia el backend (`api.js`, `organizationApi.js`, `publicApi.js`).

## Comandos

- `npm run dev`: servidor de desarrollo con recarga automática.
- `npm run build`: build de producción (genera `dist/`).
- `npm run preview`: sirve el build de producción localmente.
- `npm run lint`: ejecuta Oxlint.

## Configuración

Lee el `.env` de la carpeta principal del proyecto (`envDir: '../'` en `vite.config.js`).
La dirección del backend se define con `VITE_API_BASE_URL`; si no está, usa `http://localhost:3000`.
