const bcrypt = require('bcrypt');
const pool = require('./db');
const { sendNewUserEmail } = require('./mailer');
const { formatPersonName } = require('../utils/nameValidation');
const { generateTemporaryPassword } = require('../utils/temporaryPassword');

const PROTECTED_ADMIN = {
  correo: 'admin@ejemplo.com',
  cedula: '000000000',
  nombre: formatPersonName('Nombre Apellido Apellido'),
  departamento: 'TICs',
};

const PROTECTED_MESSAGE = 'Esta cuenta es el súper administrador principal del sistema y no se puede modificar de esa forma';

function isProtectedAdmin(user) {
  return String(user?.correo || '').trim().toLowerCase() === PROTECTED_ADMIN.correo;
}

async function ensureDepartment(connection) {
  const [rows] = await connection.execute(
    'SELECT id FROM departamentos WHERE nombre = ? LIMIT 1',
    [PROTECTED_ADMIN.departamento],
  );
  if (rows[0]) return rows[0].id;

  const [result] = await connection.execute('INSERT INTO departamentos (nombre) VALUES (?)', [PROTECTED_ADMIN.departamento]);
  return result.insertId;
}

async function ensureProtectedAdmin() {
  let connection;

  try {
    connection = await pool.getConnection();
    const [[superadminRole]] = await connection.execute("SELECT id FROM roles WHERE nombre = 'superadmin' LIMIT 1");
    if (!superadminRole) {
      console.warn('[superadmin fijo] No existe el rol superadmin; no se pudo verificar la cuenta.');
      return;
    }

    // Se busca por cédula (fija) y, si no, por correo.
    const [existing] = await connection.execute(
      `SELECT id, correo, activo, rol_id FROM usuarios
       WHERE cedula = ? OR correo = ?
       ORDER BY cedula = ? DESC
       LIMIT 1`,
      [PROTECTED_ADMIN.cedula, PROTECTED_ADMIN.correo, PROTECTED_ADMIN.cedula],
    );

    // Ya existe: se actualiza el correo si cambió en el código, y se repara si
    // alguien le cambió el rol o la desactivó directo en la base.
    if (existing[0]) {
      const user = existing[0];

      if (user.correo !== PROTECTED_ADMIN.correo) {
        const [correoEnUso] = await connection.execute(
          'SELECT id FROM usuarios WHERE correo = ? AND id <> ? LIMIT 1',
          [PROTECTED_ADMIN.correo, user.id],
        );
        if (correoEnUso[0]) {
          console.warn(`[superadmin fijo] El correo ${PROTECTED_ADMIN.correo} ya pertenece a otro usuario; no se actualizó.`);
        } else {
          await connection.execute('UPDATE usuarios SET correo = ? WHERE id = ?', [PROTECTED_ADMIN.correo, user.id]);
          console.log(`[superadmin fijo] Correo actualizado a ${PROTECTED_ADMIN.correo}.`);
        }
      }

      if (!user.activo || user.rol_id !== superadminRole.id) {
        await connection.execute('UPDATE usuarios SET activo = TRUE, rol_id = ? WHERE id = ?', [superadminRole.id, user.id]);
        console.log('[superadmin fijo] Se restauró el rol y el estado activo de la cuenta.');
      }
      return;
    }

    const contrasenaTemporal = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(contrasenaTemporal, 10);

    await connection.beginTransaction();
    const departamentoId = await ensureDepartment(connection);
    await connection.execute(
      `INSERT INTO usuarios (cedula, nombre, correo, contrasena_hash, rol_id, departamento_id, debe_cambiar_contrasena)
       VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
      [PROTECTED_ADMIN.cedula, PROTECTED_ADMIN.nombre, PROTECTED_ADMIN.correo, passwordHash, superadminRole.id, departamentoId],
    );

    try {
      await sendNewUserEmail(PROTECTED_ADMIN.correo, {
        nombre: PROTECTED_ADMIN.nombre,
        contrasenaTemporal,
      });
    } catch (mailError) {
      // Sin correo no hay forma de conocer la contraseña: se deshace y se reintenta al próximo arranque.
      await connection.rollback();
      console.error('[superadmin fijo] No se pudo enviar el correo con la contraseña; la cuenta se creará en el próximo arranque:', mailError);
      return;
    }

    await connection.commit();
    console.log(`[superadmin fijo] Cuenta creada y contraseña temporal enviada a ${PROTECTED_ADMIN.correo}.`);
  } catch (error) {
    await connection?.rollback().catch(() => {});
    console.error('[superadmin fijo] Error al verificar la cuenta:', error);
  } finally {
    connection?.release();
  }
}

module.exports = { PROTECTED_ADMIN, PROTECTED_MESSAGE, isProtectedAdmin, ensureProtectedAdmin };
