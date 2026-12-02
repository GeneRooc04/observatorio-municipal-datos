const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { signSessionToken } = require('../utils/sessionToken');
const { PASSWORD_POLICY } = require('./authController');
const { formatPersonName, isFullName } = require('../utils/nameValidation');
const { PROTECTED_MESSAGE, isProtectedAdmin } = require('../config/protectedAdmin');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function getPerfil(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.cedula, u.nombre, u.correo, u.activo, u.fecha_creacion, u.ultimo_acceso,
              u.debe_cambiar_contrasena,
              r.nombre AS rol, d.id AS departamento_id, d.nombre AS departamento
       FROM usuarios u
       INNER JOIN roles r ON r.id = u.rol_id
       LEFT JOIN departamentos d ON d.id = u.departamento_id
       WHERE u.id = ?
       LIMIT 1`,
      [req.user.id],
    );

    const perfil = rows[0];
    if (!perfil) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    return res.json(perfil);
  } catch (error) {
    return next(error);
  }
}

async function updatePerfil(req, res, next) {
  try {
    const { nombre, correo, departamento_id } = req.body;

    if (!nombre || !correo) {
      return res.status(400).json({ message: 'Nombre y correo son obligatorios' });
    }

    const nombreTrimmed = formatPersonName(nombre);
    const correoNormalizado = String(correo).trim().toLowerCase();

    if (!isFullName(nombreTrimmed)) {
      return res.status(400).json({ message: 'El nombre debe incluir nombre, primer apellido y segundo apellido' });
    }

    if (nombreTrimmed.length > 150 || correoNormalizado.length > 150) {
      return res.status(400).json({ message: 'El nombre y el correo no pueden superar los 150 caracteres' });
    }

    if (!EMAIL_PATTERN.test(correoNormalizado)) {
      return res.status(400).json({ message: 'El correo electrónico no tiene un formato válido' });
    }

    if (!departamento_id) {
      return res.status(400).json({ message: 'El departamento es obligatorio' });
    }

    const [[actual]] = await pool.execute('SELECT correo FROM usuarios WHERE id = ? LIMIT 1', [req.user.id]);
    if (isProtectedAdmin(actual) && correoNormalizado !== actual.correo) {
      return res.status(403).json({ message: `${PROTECTED_MESSAGE}: su correo es fijo.` });
    }

    // El departamento define qué datos ve un administrador: solo un súper
    // administrador puede cambiarlo (el propio o el de otros usuarios).
    if (req.user.rol !== 'superadmin' && String(departamento_id) !== String(req.user.departamento_id)) {
      return res.status(403).json({ message: 'Solo un súper administrador puede cambiar el departamento.' });
    }

    await pool.execute(
      'UPDATE usuarios SET nombre = ?, correo = ?, departamento_id = ? WHERE id = ?',
      [nombreTrimmed, correoNormalizado, departamento_id, req.user.id],
    );

    const [rows] = await pool.execute(
      `SELECT u.id, u.cedula, u.nombre, u.correo, u.activo, u.fecha_creacion, u.ultimo_acceso,
              u.debe_cambiar_contrasena,
              r.nombre AS rol, d.id AS departamento_id, d.nombre AS departamento
       FROM usuarios u
       INNER JOIN roles r ON r.id = u.rol_id
       LEFT JOIN departamentos d ON d.id = u.departamento_id
       WHERE u.id = ?
       LIMIT 1`,
      [req.user.id],
    );

    // La sesión sigue siendo válida: el rol y el departamento se leen de la base en cada petición.
    return res.json(rows[0]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'El correo ya está en uso' });
    }

    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ message: 'El departamento seleccionado no es válido' });
    }

    return next(error);
  }
}

async function updatePassword(req, res, next) {
  try {
    const { contrasena_actual, nueva_contrasena } = req.body;

    if (!nueva_contrasena) {
      return res.status(400).json({ message: 'La nueva contraseña es obligatoria' });
    }

    if (!PASSWORD_POLICY.test(String(nueva_contrasena))) {
      return res.status(400).json({
        message: 'La contraseña debe tener al menos 8 caracteres, con una mayúscula, una minúscula, un número y un símbolo especial.',
      });
    }

    const [rows] = await pool.execute(
      `SELECT u.contrasena_hash, u.cedula, u.nombre, u.correo, u.departamento_id, u.debe_cambiar_contrasena,
              r.nombre AS rol
       FROM usuarios u
       INNER JOIN roles r ON r.id = u.rol_id
       WHERE u.id = ?
       LIMIT 1`,
      [req.user.id],
    );

    const usuario = rows[0];
    if (!usuario) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    // En el cambio obligatorio el usuario acaba de iniciar sesión con la contraseña
    // temporal, así que no se le vuelve a pedir; en cualquier otro caso sí.
    if (usuario.debe_cambiar_contrasena) {
      if (await bcrypt.compare(String(nueva_contrasena), usuario.contrasena_hash)) {
        return res.status(400).json({ message: 'La nueva contraseña debe ser diferente a la temporal' });
      }
    } else {
      if (!contrasena_actual) {
        return res.status(400).json({ message: 'La contraseña actual y la nueva son obligatorias' });
      }

      const passwordMatches = await bcrypt.compare(String(contrasena_actual), usuario.contrasena_hash);
      if (!passwordMatches) {
        return res.status(400).json({ message: 'La contraseña actual no coincide' });
      }
    }

    const nuevaHash = await bcrypt.hash(String(nueva_contrasena), 10);

    await pool.execute(
      'UPDATE usuarios SET contrasena_hash = ?, debe_cambiar_contrasena = FALSE WHERE id = ?',
      [nuevaHash, req.user.id],
    );

    // Las sesiones anteriores quedan inválidas con la contraseña nueva; esta es la sesión vigente.
    const token = signSessionToken({ id: req.user.id, contrasena_hash: nuevaHash });

    return res.json({
      message: 'Contraseña actualizada',
      token,
      usuario: {
        id: req.user.id,
        cedula: usuario.cedula,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol: usuario.rol,
        departamento_id: usuario.departamento_id,
        debe_cambiar_contrasena: false,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getPerfil, updatePerfil, updatePassword };
