const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD in the device's local time zone. */
export const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** HH:MM in the device's local time zone. */
export const localTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Shift a YYYY-MM-DD date by a number of days. */
export const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + n));
};

export const lastDayOfMonth = (day: string) => {
  const [y, m] = day.split('-').map(Number);
  return localDate(new Date(y, m, 0));
};

/** Whole days from `from` to `to` (both YYYY-MM-DD); negative when `to` is earlier. */
export const daysBetween = (from: string, to: string) => {
  const [a, b] = [from, to].map(d => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd); });
  return Math.round((b - a) / 86400000);
};
