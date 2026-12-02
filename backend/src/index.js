// override: el .env del Observatorio manda sobre variables de Windows con el mismo nombre
// (en el servidor hay DB_NAME, DB_PASSWORD y JWT_SECRET de otro sistema).
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env'), override: true });

const app = require('./app');
const { ensureProtectedAdmin } = require('./config/protectedAdmin');

const port = Number(process.env.PORT || 3000);

app.listen(port, () => {
  console.log(`Observatorio Municipal de Datos API listening on port ${port}`);
  ensureProtectedAdmin();
});
