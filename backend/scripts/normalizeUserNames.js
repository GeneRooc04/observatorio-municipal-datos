#!/usr/bin/env node
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), override: true });
const pool = require('../src/config/db');
const { formatPersonName } = require('../src/utils/nameValidation');

const shouldApply = process.argv.includes('--apply');

async function main() {
  const connection = await pool.getConnection();

  try {
    const [users] = await connection.execute('SELECT id, nombre FROM usuarios ORDER BY id ASC');
    const changes = users
      .map((user) => ({ ...user, nombreNormalizado: formatPersonName(user.nombre) }))
      .filter((user) => user.nombre !== user.nombreNormalizado);

    console.log(`Usuarios revisados: ${users.length}`);
    console.log(`Nombres por normalizar: ${changes.length}`);
    changes.forEach((user) => console.log(`#${user.id}: ${user.nombre} -> ${user.nombreNormalizado}`));

    if (!shouldApply || changes.length === 0) {
      console.log(shouldApply ? 'No hay cambios pendientes.' : 'Modo revisión: no se modificó la base de datos.');
      return;
    }

    await connection.beginTransaction();
    for (const user of changes) {
      await connection.execute('UPDATE usuarios SET nombre = ? WHERE id = ?', [user.nombreNormalizado, user.id]);
    }
    await connection.commit();
    console.log(`Normalización completada: ${changes.length} nombres actualizados.`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Error:', error.message || error);
  process.exit(1);
});