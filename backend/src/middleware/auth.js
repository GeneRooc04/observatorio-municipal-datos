const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { passwordFingerprint } = require('../utils/sessionToken');

// Valida el token y carga los datos vigentes del usuario desde la base: así un
// cambio de rol, de departamento o una desactivación aplican de inmediato, y
// un cambio de contraseña cierra las sesiones abiertas con la contraseña anterior.
async function requireAuth(req, res, next) {
  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Token no proporcionado' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    return res.status(401).json({ message: 'Token inválido o expirado' });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.nombre, u.correo, u.activo, u.departamento_id, u.debe_cambiar_contrasena,
              u.contrasena_hash, r.nombre AS rol
       FROM usuarios u
       INNER JOIN roles r ON r.id = u.rol_id
       WHERE u.id = ?
       LIMIT 1`,
      [payload.id],
    );

    const usuario = rows[0];
    if (!usuario || !usuario.activo) {
      return res.status(401).json({ message: 'La cuenta se encuentra inactiva' });
    }

    if (payload.pv !== passwordFingerprint(usuario.contrasena_hash)) {
      return res.status(401).json({ message: 'La sesión expiró. Inicie sesión nuevamente.' });
    }

    req.user = {
      id: usuario.id,
      nombre: usuario.nombre,
      correo: usuario.correo,
      rol: usuario.rol,
      departamento_id: usuario.departamento_id,
      debe_cambiar_contrasena: Boolean(usuario.debe_cambiar_contrasena),
    };
  } catch (error) {
    return next(error);
  }

  return next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Autenticación requerida' });
    }

    if (!allowedRoles.includes(req.user.rol)) {
      return res.status(403).json({ message: 'No autorizado para este recurso' });
    }

    return next();
  };
}

function blockPendingPasswordChange(req, res, next) {
  if (req.user?.debe_cambiar_contrasena) {
    return res.status(403).json({ message: 'Debe cambiar su contraseña temporal antes de continuar' });
  }

  return next();
}

module.exports = {
  requireAuth,
  requireRole,
  blockPendingPasswordChange,
};
