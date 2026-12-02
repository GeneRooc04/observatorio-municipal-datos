const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const authRoutes = require('./routes/auth');
const departamentosRoutes = require('./routes/departments');
const usuariosRoutes = require('./routes/users');
const perfilRoutes = require('./routes/profile');
const formulariosRoutes = require('./routes/forms');
const encuestaRoutes = require('./routes/survey');
const organizacionRoutes = require('./routes/organization');
const dashboardRoutes = require('./routes/dashboard');
const { limiteGeneral } = require('./middleware/rateLimit');

const app = express();

const isProduction = process.env.NODE_ENV === 'production';

// Detrás de un proxy (Nginx, IIS, Cloudflare...) Express necesita saber cuántos
// saltos confiar para leer la IP real del visitante; si no, los límites de
// peticiones tratarían a todos como si fueran la misma persona.
if (process.env.TRUST_PROXY) {
  const trustProxy = Number(process.env.TRUST_PROXY);
  app.set('trust proxy', Number.isNaN(trustProxy) ? process.env.TRUST_PROXY : trustProxy);
}

const clientOrigin = process.env.CLIENT_ORIGIN || '';
// En desarrollo se permite cualquier origen; en producción, solo los de CLIENT_ORIGIN.
let corsOriginOption = !isProduction;
if (!clientOrigin && isProduction) {
  console.warn('CLIENT_ORIGIN no está definido: la API rechazará peticiones de otros dominios.');
}
if (clientOrigin) {
  // allow comma-separated list like "http://localhost:5173,http://localhost:5175"
  if (clientOrigin.indexOf(',') !== -1) {
    const allowed = clientOrigin.split(',').map((s) => s.trim()).filter(Boolean);
    corsOriginOption = function (origin, callback) {
      // allow non-browser tools with no origin
      if (!origin) return callback(null, true);
      if (allowed.includes(origin)) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    };
  } else if (clientOrigin === 'true') {
    corsOriginOption = true;
  } else {
    corsOriginOption = clientOrigin;
  }
}

app.use(helmet());
app.use(
  cors({
    origin: corsOriginOption,
  }),
);
app.use(limiteGeneral);
app.use(express.json({ limit: '100kb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/departamentos', departamentosRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/perfil', perfilRoutes);
app.use('/api/formularios', formulariosRoutes);
app.use('/api/encuesta', encuestaRoutes);
app.use('/api/organizacion', organizacionRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ message: 'Error interno del servidor' });
});

module.exports = app;
