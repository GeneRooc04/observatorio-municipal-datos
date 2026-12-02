#!/usr/bin/env node
// override: el .env del Observatorio manda sobre variables de Windows con el mismo nombre
// (en el servidor hay DB_NAME, DB_PASSWORD y JWT_SECRET de otro sistema).
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env'), override: true });
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');
const { PASSWORD_POLICY } = require('../src/controllers/authController');
const { formatPersonName } = require('../src/utils/nameValidation');

async function main() {
  const [nombre, correo, password, cedula] = process.argv.slice(2);
  if (!nombre || !correo || !password) {
    console.error('Uso: node scripts/createAdmin.js <nombre> <correo> <password> [cedula]');
    process.exit(2);
  }

  if (!PASSWORD_POLICY.test(String(password))) {
    console.error('La contraseña debe tener al menos 8 caracteres, con una mayúscula, una minúscula, un número y un símbolo especial.');
    process.exit(2);
  }

  const connection = await pool.getConnection();
  try {
    const [roleRows] = await connection.execute("SELECT id FROM roles WHERE nombre = 'admin' LIMIT 1");
    const adminRoleId = roleRows[0]?.id;
    if (!adminRoleId) {
      throw new Error('No se encontró el rol admin en la tabla roles');
    }

    const hash = await bcrypt.hash(String(password), 10);

    const [result] = await connection.execute(
      `INSERT INTO usuarios (cedula, nombre, correo, contrasena_hash, rol_id, departamento_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [cedula || null, formatPersonName(nombre), String(correo).trim().toLowerCase(), hash, adminRoleId, null],
    );

    console.log('Usuario creado con id', result.insertId);
  } catch (err) {
    console.error('Error:', err.message || err);
    process.exit(1);
  } finally {
    connection.release();
    process.exit(0);
  }
}

main();
