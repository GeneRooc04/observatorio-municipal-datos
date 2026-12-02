# Observatorio Municipal de Datos

Desarrollé este sistema durante mi Práctica Profesional Supervisada en el Departamento de Tecnologías de la Información de la Municipalidad de Palmares, Costa Rica. Le permite a la municipalidad conocer la opinión de la ciudadanía de forma ordenada y medible, con un fin de transparencia y de toma de decisiones basada en datos. Hoy está publicado y funcionando en el servidor de la municipalidad.

![Panel de control](docs/capturas/panel.png)

## Qué hace

- Cada departamento crea sus propios formularios y preguntas y decide cuáles se muestran en la encuesta pública.
- La encuesta y los formularios se integran en el sitio web de la municipalidad mediante iframes, donde la ciudadanía responde.
- Un panel de control muestra totales y gráficos de respuestas por día y por departamento, en períodos de 7 días, 30 días o el año.
- Los resultados de cada formulario se pueden descargar en reportes PDF.
- Los administradores se pueden importar de forma masiva desde Excel. Al crearse, reciben por correo una contraseña temporal.
- Incluye recuperación de contraseña por correo con códigos de verificación.

## Roles

- **Súper administrador:** administra departamentos y administradores, y ve la información de todos los departamentos.
- **Administrador de departamento:** crea y administra los formularios de su departamento y consulta sus resultados.

Los permisos se validan en el backend, no solo en la interfaz.

## Con qué lo hice

| Capa | Tecnologías |
|---|---|
| Frontend | React 19, Vite, jsPDF |
| Backend | Node.js, Express 5, Nodemailer, SheetJS (xlsx) |
| Base de datos | MySQL (mysql2), 8 tablas |
| Seguridad | JSON Web Tokens, bcrypt, Helmet, CORS, express-rate-limit |
| Despliegue | Apache con mod_rewrite y mod_proxy |

## Seguridad

Como el sistema maneja datos de funcionarios y opiniones de la ciudadanía, revisé la seguridad antes de publicarlo y corregí lo que encontré:

- El token de sesión solo identifica al usuario. El rol, el departamento y el estado se consultan en la base de datos en cada petición, así que un cambio de permisos se aplica de inmediato.
- Al cambiar la contraseña se cierran las sesiones anteriores.
- Hay límites de solicitudes: 10 intentos de inicio de sesión cada 15 minutos y 20 respuestas por minuto en la encuesta pública.
- Los códigos de recuperación se anulan después de 5 intentos.
- El backend valida los largos de texto y el formato de la cédula.
- Editar un formulario que ya tiene respuestas no borra esas respuestas.

## Capturas

| Inicio de sesión | Edición de un formulario |
|---|---|
| ![Inicio de sesión](docs/capturas/login.png) | ![Edición de un formulario](docs/capturas/editar-formulario.png) |

**Encuesta pública integrada en el sitio de la municipalidad**

![Encuesta pública](docs/capturas/encuesta-publica.png)

## Instalación

La configuración y los pasos para publicarlo están en [INSTALACION.md](INSTALACION.md).

## Sobre mí

Soy Génesis Rojas Oconitrillo, egresada de la Escuela de Informática de la Universidad Nacional de Costa Rica. En este proyecto me encargué de todo el desarrollo: el análisis con la municipalidad, el diseño de la base de datos, el backend, el frontend, la seguridad y la publicación en el servidor.

Este repositorio es una copia pública sin el historial de commits. El desarrollo original lo hice en un repositorio privado.
