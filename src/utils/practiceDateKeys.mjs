const DATE_KEY_PATTERN = /^(\\d{4})-(\\d{2})-(\\d{2})$/;

export function isValidPracticeDateKey(value) {
  if (typeof value !== "string") return false;
  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function normalizePracticeDateKeys(values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter(isValidPracticeDateKey))].slice(-90);
}
