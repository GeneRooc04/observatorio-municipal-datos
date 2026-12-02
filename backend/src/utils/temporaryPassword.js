const crypto = require('crypto');

// Se omiten caracteres fáciles de confundir al leerlos en un correo (I, l, O, 0, 1).
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const NUMBERS = '23456789';
const SYMBOLS = '!@$%*?&';
const ALL = UPPER + LOWER + NUMBERS + SYMBOLS;
const LENGTH = 12;

function pickRandomChar(chars) {
  return chars[crypto.randomInt(chars.length)];
}

// Genera una contraseña aleatoria que cumple la política de contraseñas:
// al menos una mayúscula, una minúscula, un número y un símbolo especial.
function generateTemporaryPassword() {
  const characters = [
    pickRandomChar(UPPER),
    pickRandomChar(LOWER),
    pickRandomChar(NUMBERS),
    pickRandomChar(SYMBOLS),
    ...Array.from({ length: LENGTH - 4 }, () => pickRandomChar(ALL)),
  ];

  for (let i = characters.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [characters[i], characters[j]] = [characters[j], characters[i]];
  }

  return characters.join('');
}

module.exports = { generateTemporaryPassword };
