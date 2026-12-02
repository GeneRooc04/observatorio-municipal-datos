const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { sendNewUserEmail } = require('../config/mailer');
const { formatPersonName, isFullName } = require('../utils/nameValidation');
const { generateTemporaryPassword } = require('../utils/temporaryPassword');
const { PROTECTED_MESSAGE, isProtectedAdmin } = require('../config/protectedAdmin');

const ALLOWED_ROLES = ['admin', 'superadmin'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CEDULA_PATTERN = /^[0-9]{9}$/;
const TEXTO_MAX = 150;

async function getRoleId(connection, rolNombre) {
  const [rows] = await connection.execute(
    'SELECT id FROM roles WHERE nombre = ? LIMIT 1',
    [rolNombre],
  );

  return rows[0]?.id || null;
}

async function list(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.cedula, u.nombre, u.correo, u.activo, u.fecha_creacion, r.nombre AS rol,
              d.id AS departamento_id, d.nombre AS departamento
       FROM usuarios u
       INNER JOIN roles r ON r.id = u.rol_id
       LEFT JOIN departamentos d ON d.id = u.departamento_id
       WHERE r.nombre IN ('admin', 'superadmin')
       ORDER BY u.nombre ASC`,
    );

    return res.json(rows.map((row) => ({ ...row, protegido: isProtectedAdmin(row) })));
  } catch (error) {
    return next(error);
  }
}

async function create(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const { cedula, nombre, correo, departamento_id, rol } = req.body;

    if (!cedula || !nombre || !correo || !rol) {
      return res.status(400).json({ message: 'Cédula, nombre, correo y rol son obligatorios' });
    }

    if (!ALLOWED_ROLES.includes(rol)) {
      return res.status(400).json({ message: 'Rol inválido' });
    }

    const cedulaTrimmed = String(cedula).trim();
    if (!CEDULA_PATTERN.test(cedulaTrimmed)) {
      return res.status(400).json({ message: 'La cédula debe tener 9 dígitos' });
    }
    const correoNormalizado = String(correo).trim().toLowerCase();
    const nombreTrimmed = formatPersonName(nombre);

    if (!isFullName(nombreTrimmed)) {
      return res.status(400).json({ message: 'El nombre debe incluir nombre, primer apellido y segundo apellido' });
    }

    if (nombreTrimmed.length > TEXTO_MAX || correoNormalizado.length > TEXTO_MAX) {
      return res.status(400).json({ message: `El nombre y el correo no pueden superar los ${TEXTO_MAX} caracteres` });
    }

    if (!EMAIL_PATTERN.test(correoNormalizado)) {
      return res.status(400).json({ message: 'El correo electrónico no tiene un formato válido' });
    }

    if (!departamento_id) {
      return res.status(400).json({ message: 'El departamento es obligatorio' });
    }

    const [existingCedula] = await connection.execute(
      'SELECT id FROM usuarios WHERE cedula = ? LIMIT 1',
      [cedulaTrimmed],
    );

    if (existingCedula.length > 0) {
      return res.status(409).json({
        message: `El usuario con ${cedulaTrimmed} ya se encuentra registrado en el sistema.`,
      });
    }

    const [existingCorreo] = await connection.execute(
      'SELECT id FROM usuarios WHERE correo = ? LIMIT 1',
      [correoNormalizado],
    );

    if (existingCorreo.length > 0) {
      return res.status(409).json({ message: 'El correo ya está en uso' });
    }

    const roleId = await getRoleId(connection, rol);
    if (!roleId) {
      return res.status(500).json({ message: `No se encontró el rol ${rol}` });
    }

    const finalDepartamentoId = departamento_id;
    const contrasenaTemporal = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(contrasenaTemporal, 10);

    await connection.beginTransaction();

    const [result] = await connection.execute(
      `INSERT INTO usuarios (cedula, nombre, correo, contrasena_hash, rol_id, departamento_id, debe_cambiar_contrasena)
       VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
      [cedulaTrimmed, nombreTrimmed, correoNormalizado, passwordHash, roleId, finalDepartamentoId],
    );

    try {
      await sendNewUserEmail(correoNormalizado, {
        nombre: nombreTrimmed,
        contrasenaTemporal,
      });
    } catch (mailError) {
      console.error('[usuarios.create] Falló el envío del correo de credenciales:', mailError);
      await connection.rollback();
      return res.status(502).json({ message: 'No se pudo enviar el correo con las credenciales. Intente de nuevo.' });
    }

    await connection.commit();

    return res.status(201).json({
      id: result.insertId,
      cedula: cedulaTrimmed,
      nombre: nombreTrimmed,
      correo: correoNormalizado,
      rol,
      departamento_id: finalDepartamentoId,
    });
  } catch (error) {
    await connection.rollback();

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'La cédula o el correo ya existen' });
    }

    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ message: 'El departamento seleccionado no es válido' });
    }

    return next(error);
  } finally {
    connection.release();
  }
}

async function update(req, res, next) {
  const connection = await pool.getConnection();

  try {
    const { cedula, nombre, correo, departamento_id, rol } = req.body;

    const [users] = await connection.execute(
      `SELECT u.id, u.cedula, u.correo, r.nombre AS rol
       FROM usuarios u
       INNER JOIN roles r ON r.id = u.rol_id
       WHERE u.id = ?
       LIMIT 1`,
      [req.params.id],
    );

    const target = users[0];
    if (!target || !ALLOWED_ROLES.includes(target.rol)) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    if (!cedula || !nombre || !correo || !rol) {
      return res.status(400).json({ message: 'Cédula, nombre, correo y rol son obligatorios' });
    }

    if (!ALLOWED_ROLES.includes(rol)) {
      return res.status(400).json({ message: 'Rol inválido' });
    }

    const cedulaTrimmed = String(cedula).trim();
    if (!CEDULA_PATTERN.test(cedulaTrimmed)) {
      return res.status(400).json({ message: 'La cédula debe tener 9 dígitos' });
    }
    const correoNormalizado = String(correo).trim().toLowerCase();
    const nombreTrimmed = formatPersonName(nombre);

    if (!isFullName(nombreTrimmed)) {
      return res.status(400).json({ message: 'El nombre debe incluir nombre, primer apellido y segundo apellido' });
    }

    if (nombreTrimmed.length > TEXTO_MAX || correoNormalizado.length > TEXTO_MAX) {
      return res.status(400).json({ message: `El nombre y el correo no pueden superar los ${TEXTO_MAX} caracteres` });
    }

    if (!EMAIL_PATTERN.test(correoNormalizado)) {
      return res.status(400).json({ message: 'El correo electrónico no tiene un formato válido' });
    }

    if (!departamento_id) {
      return res.status(400).json({ message: 'El departamento es obligatorio' });
    }

    if (
      isProtectedAdmin(target)
      && (cedulaTrimmed !== target.cedula || correoNormalizado !== target.correo || rol !== 'superadmin')
    ) {
      return res.status(403).json({ message: `${PROTECTED_MESSAGE}: su cédula, correo y rol son fijos.` });
    }

    const [existingCedula] = await connection.execute(
      'SELECT id FROM usuarios WHERE cedula = ? AND id != ? LIMIT 1',
      [cedulaTrimmed, target.id],
    );

    if (existingCedula.length > 0) {
      return res.status(409).json({
        message: `El usuario con ${cedulaTrimmed} ya se encuentra registrado en el sistema.`,
      });
    }

    const [existingCorreo] = await connection.execute(
      'SELECT id FROM usuarios WHERE correo = ? AND id != ? LIMIT 1',
      [correoNormalizado, target.id],
    );

    if (existingCorreo.length > 0) {
      return res.status(409).json({ message: 'El correo ya está en uso' });
    }

    if (target.rol === 'superadmin' && rol !== 'superadmin') {
      const [[{ total }]] = await connection.execute(
        `SELECT COUNT(*) AS total
         FROM usuarios u
         INNER JOIN roles r ON r.id = u.rol_id
         WHERE r.nombre = 'superadmin'`,
      );

      if (total <= 1) {
        return res.status(400).json({ message: 'Debe existir al menos un súper administrador' });
      }
    }

    const roleId = await getRoleId(connection, rol);
    if (!roleId) {
      return res.status(500).json({ message: `No se encontró el rol ${rol}` });
    }

    const finalDepartamentoId = departamento_id;

    await connection.execute(
      `UPDATE usuarios SET cedula = ?, nombre = ?, correo = ?, rol_id = ?, departamento_id = ?
       WHERE id = ?`,
      [cedulaTrimmed, nombreTrimmed, correoNormalizado, roleId, finalDepartamentoId, target.id],
    );

    return res.json({
      id: target.id,
      cedula: cedulaTrimmed,
      nombre: nombreTrimmed,
      correo: correoNormalizado,
      rol,
      departamento_id: finalDepartamentoId,
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'La cédula o el correo ya existen' });
    }

    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ message: 'El departamento seleccionado no es válido' });
    }

    return next(error);
  } finally {
    connection.release();
  }
}

async function findManageableUser(id) {
  const [users] = await pool.execute(
    `SELECT u.id, u.nombre, u.correo, u.activo, r.nombre AS rol
     FROM usuarios u
     INNER JOIN roles r ON r.id = u.rol_id
     WHERE u.id = ?
     LIMIT 1`,
    [id],
  );

  const target = users[0];
  return target && ALLOWED_ROLES.includes(target.rol) ? target : null;
}

async function deactivate(req, res, next) {
  try {
    const target = await findManageableUser(req.params.id);
    if (!target) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    if (Number(target.id) === Number(req.user.id)) {
      return res.status(400).json({ message: 'No puede desactivar su propia cuenta' });
    }

    if (isProtectedAdmin(target)) {
      return res.status(403).json({ message: `${PROTECTED_MESSAGE}: no se puede desactivar.` });
    }

    if (!target.activo) {
      return res.status(400).json({ message: 'El usuario ya está inactivo' });
    }

    if (target.rol === 'superadmin') {
      const [[{ total }]] = await pool.execute(
        `SELECT COUNT(*) AS total
         FROM usuarios u
         INNER JOIN roles r ON r.id = u.rol_id
         WHERE r.nombre = 'superadmin' AND u.activo = TRUE`,
      );

      if (total <= 1) {
        return res.status(400).json({ message: 'Debe existir al menos un súper administrador activo' });
      }
    }

    await pool.execute('UPDATE usuarios SET activo = FALSE WHERE id = ?', [target.id]);

    return res.json({ id: target.id, activo: false });
  } catch (error) {
    return next(error);
  }
}

async function activate(req, res, next) {
  try {
    const target = await findManageableUser(req.params.id);
    if (!target) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    if (target.activo) {
      return res.status(400).json({ message: 'El usuario ya está activo' });
    }

    await pool.execute('UPDATE usuarios SET activo = TRUE WHERE id = ?', [target.id]);

    return res.json({ id: target.id, activo: true });
  } catch (error) {
    return next(error);
  }
}

module.exports = { list, create, update, deactivate, activate };
