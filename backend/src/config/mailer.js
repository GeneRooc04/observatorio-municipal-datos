const nodemailer = require('nodemailer');

const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
    })
  : null;

// Remitente: SMTP_FROM, o la misma cuenta que envía si no está definido.
function sender() {
  return process.env.SMTP_FROM || process.env.SMTP_USER;
}

// Enlace a la pantalla de inicio de sesión: primer dominio de CLIENT_ORIGIN más
// la carpeta donde se publica el sistema (BASE_PATH), si tiene una.
function loginUrl() {
  const origin = (process.env.CLIENT_ORIGIN || '').split(',')[0].trim().replace(/\/+$/, '');
  const basePath = (process.env.BASE_PATH || '').trim().replace(/\/+$/, '');
  return origin ? `${origin}${basePath}/login` : null;
}

async function sendRecoveryCodeEmail(to, codigo) {
  const subject = 'Código para restablecer su contraseña - Observatorio Municipal de Datos';
  const text = `Su código para restablecer la contraseña es: ${codigo}\n\nEste código vence en 15 minutos. Si usted no solicitó este cambio, ignore este mensaje.`;

  if (!transporter) {
    if (process.env.NODE_ENV !== 'development') {
      throw new Error('SMTP no configurado: no se puede enviar el correo de recuperación.');
    }

    console.warn(`[mailer] SMTP no configurado. Código de recuperación para ${to}: ${codigo}`);
    return;
  }

  await transporter.sendMail({
    from: sender(),
    to,
    subject,
    text,
  });
}

async function sendNewUserEmail(to, { nombre, contrasenaTemporal }) {
  const subject = 'Acceso al Observatorio Municipal de Datos';
  const url = loginUrl();
  const linkLine = url ? `Ingrese al sistema aquí: ${url}\n\n` : '';
  const text =
    `Hola ${nombre},\n\n` +
    `Se creó una cuenta a su nombre en el Observatorio Municipal de Datos de la Municipalidad de Palmares.\n\n` +
    `${linkLine}` +
    `Su contraseña temporal es: ${contrasenaTemporal}\n\n` +
    `Por su seguridad, inicie sesión con esta contraseña y cámbiela desde su perfil.`;

  if (!transporter) {
    if (process.env.NODE_ENV !== 'development') {
      throw new Error('SMTP no configurado: no se puede enviar el correo de acceso al nuevo usuario.');
    }

    console.warn(`[mailer] SMTP no configurado. Contraseña temporal para ${to}: ${contrasenaTemporal}`);
    return;
  }

  await transporter.sendMail({
    from: sender(),
    to,
    subject,
    text,
  });
}

module.exports = { sendRecoveryCodeEmail, sendNewUserEmail };
