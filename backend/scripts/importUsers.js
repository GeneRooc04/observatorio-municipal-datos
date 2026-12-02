#!/usr/bin/env node
const path = require('path');
const XLSX = require('xlsx');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), override: true });
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');
const { sendNewUserEmail } = require('../src/config/mailer');
const { formatPersonName } = require('../src/utils/nameValidation');
const { generateTemporaryPassword } = require('../src/utils/temporaryPassword');

const workbookArg = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
if (!workbookArg) {
  console.error('Uso: npm run import:users -- <archivo.xlsx> [--apply] [--send-email]');
  process.exit(2);
}
const workbookPath = path.resolve(workbookArg);
const shouldApply = process.argv.includes('--apply');
const shouldSendEmail = process.argv.includes('--send-email');
const requiredColumns = [
  'Nombre',
  'Seg Nombre',
  'Primer Apellido',
  'Segundo Apellido',
  'Cédula',
  'Correo Electrónico',
  'Grupo',
];

function clean(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function readUsers() {
  const workbook = XLSX.readFile(workbookPath, { cellDates: false });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  const columns = rows.length ? Object.keys(rows[0]) : [];
  const missingColumns = requiredColumns.filter((column) => !columns.includes(column));

  if (missingColumns.length) {
    throw new Error(`Faltan columnas obligatorias: ${missingColumns.join(', ')}`);
  }

  return rows.map((row, index) => {
    const nombre = [row.Nombre, row['Seg Nombre'], row['Primer Apellido'], row['Segundo Apellido']]
      .map(clean)
      .filter(Boolean)
      .join(' ');

    return {
      rowNumber: index + 2,
      nombre: formatPersonName(nombre),
      cedula: clean(row.Cédula),
      correo: clean(row['Correo Electrónico']).toLowerCase(),
      departamento: clean(row.Grupo),
    };
  });
}

async function main() {
  const users = readUsers();
  const invalidRows = users.filter((user) => !user.nombre || !user.cedula || !user.correo || !user.departamento);
  const validUsers = users.filter((user) => !invalidRows.includes(user));

  invalidRows.forEach((user) => {
    console.warn(`Omitido por datos incompletos, fila ${user.rowNumber}: ${user.nombre || '(sin nombre)'}`);
  });

  const byDepartment = validUsers.reduce((summary, user) => {
    summary[user.departamento] = (summary[user.departamento] || 0) + 1;
    return summary;
  }, {});

  console.log(`Archivo: ${workbookPath}`);
  console.log(`Usuarios válidos: ${validUsers.length}`);
  console.log('Departamentos:');
  Object.entries(byDepartment).forEach(([department, count]) => console.log(`- ${department}: ${count}`));

  if (!shouldApply) {
    console.log('\nModo revisión: no se modificó la base de datos. Use --apply para importar.');
    return;
  }

  const connection = await pool.getConnection();
  const credentials = [];

  try {
    await connection.beginTransaction();
    const [roleRows] = await connection.execute("SELECT id FROM roles WHERE nombre = 'admin' LIMIT 1");
    const adminRoleId = roleRows[0]?.id;
    if (!adminRoleId) {
      throw new Error('No se encontró el rol admin en la tabla roles');
    }

    const departmentIds = new Map();
    for (const department of Object.keys(byDepartment)) {
      await connection.execute('INSERT IGNORE INTO departamentos (nombre) VALUES (?)', [department]);
      const [rows] = await connection.execute('SELECT id FROM departamentos WHERE nombre = ? LIMIT 1', [department]);
      departmentIds.set(department, rows[0].id);
    }

    let imported = 0;
    let skipped = 0;
    const usedPasswords = new Set();
    for (const user of validUsers) {
      const [existing] = await connection.execute(
        'SELECT id FROM usuarios WHERE cedula = ? OR correo = ? LIMIT 1',
        [user.cedula, user.correo],
      );

      if (existing.length) {
        skipped += 1;
        console.log(`Omitido por duplicado, fila ${user.rowNumber}: ${user.nombre}`);
        continue;
      }

      let password;
      do {
        password = generateTemporaryPassword();
      } while (usedPasswords.has(password));
      usedPasswords.add(password);
      const passwordHash = await bcrypt.hash(password, 10);
      await connection.execute(
        `INSERT INTO usuarios
          (cedula, nombre, correo, contrasena_hash, rol_id, departamento_id, debe_cambiar_contrasena)
         VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
        [user.cedula, user.nombre, user.correo, passwordHash, adminRoleId, departmentIds.get(user.departamento)],
      );
      credentials.push({ ...user, password });
      imported += 1;
    }

    await connection.commit();
    console.log(`Importación completada: ${imported} creados, ${skipped} omitidos.`);

    for (const user of credentials) {
      if (shouldSendEmail) {
        await sendNewUserEmail(user.correo, {
          nombre: user.nombre,
          contrasenaTemporal: user.password,
        });
      } else {
        console.log(`Credencial temporal de ${user.correo}: ${user.password}`);
      }
    }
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