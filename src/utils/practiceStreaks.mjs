const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function dayNumber(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return Math.floor(timestamp / DAY_MS);
}

function dateFromDayNumber(number) {
  return new Date(number * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Summarise practice dates using calendar days, not elapsed 24-hour periods.
 * A streak remains current through today or, if today has not been practised,
 * yesterday. Invalid dates are ignored and duplicates count only once.
 */
export function calculatePracticeStreaks(practiceDates, today, previousLongestStreak = 0) {
  const todayNumber = dayNumber(today);
  if (todayNumber === null) throw new TypeError("today must be a valid YYYY-MM-DD date");

  const days = [...new Set((Array.isArray(practiceDates) ? practiceDates : [])
    .map(dayNumber)
    .filter(value => value !== null && value <= todayNumber))].sort((a, b) => a - b);

  let longestStreak = 0;
  let run = 0;
  let previous = null;
  for (const day of days) {
    run = previous !== null && day === previous + 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    previous = day;
  }

  const active = new Set(days);
  let currentStreak = 0;
  let cursor = active.has(todayNumber) ? todayNumber : active.has(todayNumber - 1) ? todayNumber - 1 : null;
  while (cursor !== null && active.has(cursor)) {
    currentStreak += 1;
    cursor -= 1;
  }

  const savedLongest = Number.isSafeInteger(previousLongestStreak) && previousLongestStreak > 0 ? previousLongestStreak : 0;

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, savedLongest),
    activeDays: days.length,
    lastPracticeDate: days.length ? dateFromDayNumber(days[days.length - 1]) : null
  };
}
