export function validateDigit(value, fieldName) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d$/.test(value)) {
    throw Object.assign(new Error(`${fieldName} must be exactly one digit`), { status: 400, code: 'INVALID_RESULT_FORMAT' });
  }
  return value;
}

export function validateTwoDigits(value, fieldName) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{2}$/.test(value)) {
    throw Object.assign(new Error(`${fieldName} must be exactly two digits`), { status: 400, code: 'INVALID_RESULT_FORMAT' });
  }
  return value;
}

export function validateThreeDigits(value, fieldName) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{3}$/.test(value)) {
    throw Object.assign(new Error(`${fieldName} must be exactly three digits`), { status: 400, code: 'INVALID_RESULT_FORMAT' });
  }
  return value;
}

export function validateResult(payload = {}) {
  return {
    openResult: validateDigit(payload.openResult, 'openResult'),
    closeResult: validateDigit(payload.closeResult, 'closeResult'),
    jodi: validateTwoDigits(payload.jodi, 'jodi'),
    openPanel: validateThreeDigits(payload.openPanel, 'openPanel'),
    closePanel: validateThreeDigits(payload.closePanel, 'closePanel')
  };
}

export default validateResult;
