export function isValidPracticeDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

export function normalizePracticeDateKeys(values, limit = 90) {
  if (!Array.isArray(values)) return [];
  const valid = [...new Set(values.filter(isValidPracticeDateKey))];
  return valid.slice(-Math.max(0, Number.isFinite(limit) ? Math.floor(limit) : 90));
}
