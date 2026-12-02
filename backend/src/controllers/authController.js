const crypto = require('crypto');
const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { sendRecoveryCodeEmail } = require('../config/mailer');
const { signSessionToken } = require('../utils/sessionToken');

const RECOVERY_CODE_TTL_MINUTES = 15;
const RECOVERY_CODE_MAX_ATTEMPTS = 5;
const PASSWORD_POLICY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const RECOVERY_SENT_MESSAGE = 'Si el correo está registrado, recibirá un código para restablecer su contraseña.';

// Hash de relleno: cuando la cédula no existe se compara igual contra este valor,
// para que la respuesta tarde lo mismo y no revele qué cédulas están registradas.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);

async function findUsuarioByCorreo(correo) {
  const value = String(correo || '').trim().toLowerCase();

  const [rows] = await pool.execute(
    'SELECT id, correo, activo FROM usuarios WHERE correo = ? LIMIT 1',
    [value],
  );

  return rows[0] || null;
}

async function login(req, res, next) {
  try {
    const { cedula, correo, contrasena } = req.body;

    if ((!cedula && !correo) || !contrasena) {
      return res.status(400).json({ message: 'Cédula y contraseña son obligatorios' });
    }

    const identifier = String((cedula ?? correo) || '').trim();
    const normalizedIdentifier = identifier.toLowerCase();

    const [rows] = await pool.execute(
      `SELECT u.id, u.cedula, u.nombre, u.correo, u.contrasena_hash, u.activo,
              u.departamento_id, u.debe_cambiar_contrasena, r.nombre AS rol
       FROM usuarios u
       INNER JOIN roles r ON r.id = u.rol_id
       WHERE ${cedula ? 'u.cedula = ?' : 'u.correo = ?'}
       LIMIT 1`,
      [cedula ? identifier : normalizedIdentifier],
    );

    const usuario = rows[0];
    const passwordMatches = await bcrypt.compare(String(contrasena), usuario?.contrasena_hash || DUMMY_HASH);

    if (!usuario || !usuario.activo || !passwordMatches) {
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }

    await pool.execute('UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = ?', [usuario.id]);

    const token = signSessionToken(usuario);

    return res.json({
      token,
      usuario: {
        id: usuario.id,
        cedula: usuario.cedula,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol: usuario.rol,
        departamento_id: usuario.departamento_id,
        debe_cambiar_contrasena: Boolean(usuario.debe_cambiar_contrasena),
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { correo } = req.body;

    if (!String(correo || '').trim()) {
      return res.status(400).json({ message: 'El correo es obligatorio' });
    }

    const usuario = await findUsuarioByCorreo(correo);

    // Misma respuesta exista o no el correo, para no revelar qué cuentas hay.
    if (!usuario || !usuario.activo) {
      return res.json({ message: RECOVERY_SENT_MESSAGE });
    }

    const codigo = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const codigoHash = await bcrypt.hash(codigo, 10);
    const expiraEn = new Date(Date.now() + RECOVERY_CODE_TTL_MINUTES * 60 * 1000);

    await pool.execute(
      'UPDATE codigos_recuperacion SET usado = TRUE WHERE usuario_id = ? AND usado = FALSE',
      [usuario.id],
    );
    await pool.execute(
      'INSERT INTO codigos_recuperacion (usuario_id, codigo_hash, expira_en) VALUES (?, ?, ?)',
      [usuario.id, codigoHash, expiraEn],
    );

    await sendRecoveryCodeEmail(usuario.correo, codigo);

    return res.json({ message: RECOVERY_SENT_MESSAGE });
  } catch (error) {
    return next(error);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { correo, codigo, nueva_contrasena } = req.body;

    if (!String(correo || '').trim() || !String(codigo || '').trim() || !nueva_contrasena) {
      return res.status(400).json({ message: 'Correo, código y nueva contraseña son obligatorios' });
    }

    const usuario = await findUsuarioByCorreo(correo);
    const invalidCodeMessage = { message: 'El código es inválido o ha expirado.' };

    if (!usuario || !usuario.activo) {
      return res.status(400).json(invalidCodeMessage);
    }

    const [codigoRows] = await pool.execute(
      `SELECT id, codigo_hash, expira_en, intentos
       FROM codigos_recuperacion
       WHERE usuario_id = ? AND usado = FALSE
       ORDER BY fecha_creacion DESC
       LIMIT 1`,
      [usuario.id],
    );

    const registro = codigoRows[0];
    const vigente = registro && new Date(registro.expira_en) >= new Date() && registro.intentos < RECOVERY_CODE_MAX_ATTEMPTS;
    const codigoValido = vigente ? await bcrypt.compare(String(codigo), registro.codigo_hash) : false;

    if (!codigoValido) {
      // Cada intento fallido cuenta; al llegar al máximo el código queda anulado.
      if (vigente) {
        await pool.execute(
          // MySQL aplica las asignaciones en orden: "usado" ya ve el valor incrementado.
          'UPDATE codigos_recuperacion SET intentos = intentos + 1, usado = (intentos >= ?) WHERE id = ?',
          [RECOVERY_CODE_MAX_ATTEMPTS, registro.id],
        );
      }
      return res.status(400).json(invalidCodeMessage);
    }

    if (!PASSWORD_POLICY.test(String(nueva_contrasena))) {
      return res.status(400).json({
        message: 'La contraseña debe tener al menos 8 caracteres, con una mayúscula, una minúscula, un número y un símbolo especial.',
      });
    }

    const nuevaHash = await bcrypt.hash(String(nueva_contrasena), 10);

    await pool.execute('UPDATE usuarios SET contrasena_hash = ? WHERE id = ?', [nuevaHash, usuario.id]);
    await pool.execute('UPDATE codigos_recuperacion SET usado = TRUE WHERE id = ?', [registro.id]);

    return res.json({ message: 'Su contraseña ha sido cambiada exitosamente. Puede iniciar sesión.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = { login, forgotPassword, resetPassword, PASSWORD_POLICY };
