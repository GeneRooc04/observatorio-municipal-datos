const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const SESSION_DURATION = '8h';

// Huella corta del hash de la contraseña: va dentro del token y, si la
// contraseña cambia, deja de coincidir y todas las sesiones anteriores caducan.
function passwordFingerprint(contrasenaHash) {
  return crypto.createHash('sha256').update(String(contrasenaHash)).digest('hex').slice(0, 16);
}

// El token solo identifica al usuario y su contraseña vigente; el rol, el
// departamento y demás datos se leen de la base en cada petición (requireAuth).
function signSessionToken(usuario) {
  return jwt.sign(
    { id: usuario.id, pv: passwordFingerprint(usuario.contrasena_hash) },
    process.env.JWT_SECRET,
    { expiresIn: SESSION_DURATION },
  );
}

module.exports = { passwordFingerprint, signSessionToken };
