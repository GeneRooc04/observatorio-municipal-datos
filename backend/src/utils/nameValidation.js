const FULL_NAME_PATTERN = /^\S+(?:\s+\S+){2,}$/;

function formatPersonName(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es-CR')
    // Primera letra en mayúscula de cada palabra, incluidas las partes de nombres compuestos con guion.
    .replace(/(^|[\s-])(\p{L})/gu, (_, separator, letter) => separator + letter.toLocaleUpperCase('es-CR'));
}

function isFullName(value) {
  return FULL_NAME_PATTERN.test(formatPersonName(value));
}

module.exports = { formatPersonName, isFullName };