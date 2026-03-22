/**

 * Başlanğıc tarixindən N ay sonra (təqvim günü)

 */

function addCalendarMonths(date, monthsToAdd) {

  const d = new Date(date);

  const y = d.getFullYear();

  const m = d.getMonth();

  const day = d.getDate();

  const lastDayOfTargetMonth = new Date(y, m + monthsToAdd + 1, 0).getDate();

  const dayClamped = Math.min(day, lastDayOfTargetMonth);

  return new Date(

    y,

    m + monthsToAdd,

    dayClamped,

    d.getHours(),

    d.getMinutes(),

    d.getSeconds(),

    d.getMilliseconds()

  );

}



function startOfDay(d) {

  const x = new Date(d);

  x.setHours(0, 0, 0, 0);

  return x;

}



function sameCalendarDay(a, b) {

  return startOfDay(a).getTime() === startOfDay(b).getTime();

}

/**
 * Next recurring billing datetime based on the original start datetime.
 * Keeps the same local day/time every month (day is clamped for short months).
 */
function computeNextBillingDateTime(startDate, now = new Date()) {
  const start = new Date(startDate);
  if (Number.isNaN(start.getTime())) return null;

  const current = new Date(now);
  if (start.getTime() > current.getTime()) return start;

  const monthsSinceStart =
    (current.getFullYear() - start.getFullYear()) * 12 + (current.getMonth() - start.getMonth());

  let candidate = addCalendarMonths(start, Math.max(0, monthsSinceStart));
  if (candidate.getTime() <= current.getTime()) {
    candidate = addCalendarMonths(start, Math.max(0, monthsSinceStart) + 1);
  }
  return candidate;
}



/**

 * Bitmə tarixinin təqvim günündən `daysBefore` gün əvvəlki gün + saat (məs. bitmə 24.03, daysBefore=3 → 21.03 HH:mm)

 */

function computeReminderSlotDateTime(endDate, daysBefore, timeHHmm) {

  const end = new Date(endDate);

  const endDay = startOfDay(end);

  const targetDay = new Date(endDay);

  targetDay.setDate(targetDay.getDate() - Number(daysBefore || 0));

  const str = String(timeHHmm || '09:00').trim();

  const parts = str.match(/^(\d{1,2}):(\d{2})/);

  if (!parts) return null;

  const h = Math.min(23, Math.max(0, parseInt(parts[1], 10)));

  const m = Math.min(59, Math.max(0, parseInt(parts[2], 10)));

  targetDay.setHours(h, m, 0, 0);

  return targetDay;

}



module.exports = {

  addCalendarMonths,

  startOfDay,

  sameCalendarDay,
  computeNextBillingDateTime,

  computeReminderSlotDateTime

};

