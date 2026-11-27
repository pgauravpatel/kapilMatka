export function mergeOpenJodi(existingJodi, openResult) {
  if (typeof openResult !== 'string' || !/^\d$/.test(openResult)) return null;
  const existing = typeof existingJodi === 'string' ? existingJodi : '';
  return `${openResult}${/^\d{2}$/.test(existing) ? existing[1] : ''}`;
}

export function mergeCloseJodi(existingJodi, openResult, closeResult, fullJodi = null) {
  if (typeof fullJodi === 'string' && /^\d{2}$/.test(fullJodi)) return fullJodi;
  if (typeof closeResult !== 'string' || !/^\d$/.test(closeResult)) return null;
  const existing = typeof existingJodi === 'string' ? existingJodi : '';
  const openDigit = /^\d{2}$/.test(existing)
    ? existing[0]
    : /^\d$/.test(existing) ? existing : openResult;
  return typeof openDigit === 'string' && /^\d$/.test(openDigit)
    ? `${openDigit}${closeResult}`
    : null;
}

