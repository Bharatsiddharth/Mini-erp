const { GSTIN_REGEX, STATE_CODE_BY_NAME } = require('../config/constants');

// Returns an error message, or null when the GSTIN is acceptable for the given state.
function checkGstin(gstin, state) {
  if (!gstin) return null;
  if (gstin.length !== 15 || !GSTIN_REGEX.test(gstin)) return 'GSTIN must be a valid 15-character number';
  const expected = STATE_CODE_BY_NAME[state];
  if (expected && gstin.slice(0, 2) !== expected) {
    return `GSTIN starts with state code ${gstin.slice(0, 2)} but ${state} is ${expected}`;
  }
  return null;
}

module.exports = { checkGstin };
