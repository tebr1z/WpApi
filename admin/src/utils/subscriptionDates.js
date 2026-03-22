/** Başlanğıc + N ay (təqvim) — UI üçün tarix önizləməsi */
export function addCalendarMonths(date, monthsToAdd) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = d.getMonth();
  const day = d.getDate();
  const lastDayOfTargetMonth = new Date(y, m + monthsToAdd + 1, 0).getDate();
  const dayClamped = Math.min(day, lastDayOfTargetMonth);
  return new Date(y, m + monthsToAdd, dayClamped);
}
