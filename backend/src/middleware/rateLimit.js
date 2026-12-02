const { rateLimit } = require('express-rate-limit');

const MINUTO = 60 * 1000;

function crearLimite({ ventanaMinutos, maximo, mensaje }) {
  return rateLimit({
    windowMs: ventanaMinutos * MINUTO,
    limit: maximo,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: mensaje },
  });
}

// Inicio de sesión: frena a quien intenta adivinar contraseñas.
const limiteLogin = crearLimite({
  ventanaMinutos: 15,
  maximo: 10,
  mensaje: 'Demasiados intentos de inicio de sesión. Espere 15 minutos e intente de nuevo.',
});

// Recuperación de contraseña: evita enviar correos masivos y adivinar códigos.
const limiteRecuperacion = crearLimite({
  ventanaMinutos: 15,
  maximo: 5,
  mensaje: 'Demasiadas solicitudes de recuperación. Espere 15 minutos e intente de nuevo.',
});

// Respuestas ciudadanas: evita que alguien llene la encuesta de respuestas automáticas.
const limiteRespuestas = crearLimite({
  ventanaMinutos: 1,
  maximo: 20,
  mensaje: 'Se enviaron demasiadas respuestas seguidas. Espere un momento e intente de nuevo.',
});

// Límite general para toda la API, como red de seguridad.
const limiteGeneral = crearLimite({
  ventanaMinutos: 1,
  maximo: 300,
  mensaje: 'Demasiadas solicitudes. Espere un momento e intente de nuevo.',
});

module.exports = { limiteLogin, limiteRecuperacion, limiteRespuestas, limiteGeneral };
