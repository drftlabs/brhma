// Date ranges for the dashboard and order filters. Everything is India time (UTC+05:30, no daylight saving).
// A "local" value is a text like 2026-12-01T18:30 meaning that clock time in India.
const IST = 330 * 60000;
const MIN = 60000;
export const DAY = 86400000;
export const PRESETS = [['today', 'Today'], ['yesterday', 'Yesterday'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['lastmonth', 'Last month'], ['90d', 'Last 90 days'], ['year', 'This year'], ['custom', 'Choose dates']];
export const COMPARES = [['previous', 'Previous period'], ['week', 'Same days last week'], ['month', 'Same dates last month'], ['year', 'Same dates last year'], ['custom', 'Dates I choose'], ['none', 'No comparison']];
export const BUCKETS = [['hour', 'By hour'], ['day', 'By day'], ['week', 'By week'], ['month', 'By month']];
const MAX_DAYS = 1100;
const MAX_POINTS = 750;

export const toLocal = (ms) => new Date(ms + IST).toISOString().slice(0, 16);
export const localDay = (ms) => toLocal(ms).slice(0, 10);
export function fromLocal(v) {
  const m = String(v || '').match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?$/);
  if (!m) return null;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) - IST;
  return localDay(ms) === `${m[1]}-${m[2]}-${m[3]}` ? ms : null; // rejects 31 February and similar
}
const monthStart = (ms, add = 0) => { const d = new Date(ms + IST); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + add, 1) - IST; };
/** The same clock time some months earlier; 31 March goes back to 28 or 29 February. */
export function shiftMonths(ms, by) {
  const d = new Date(ms + IST);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by + 1, 0)).getUTCDate();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + by, Math.min(d.getUTCDate(), last), d.getUTCHours(), d.getUTCMinutes()) - IST;
}
export function presetRange(key, now = Date.now()) {
  const today = fromLocal(localDay(now));
  const tomorrow = today + DAY;
  const map = {
    today: [today, tomorrow], yesterday: [today - DAY, today], '7d': [today - 6 * DAY, tomorrow], '30d': [today - 29 * DAY, tomorrow], '90d': [today - 89 * DAY, tomorrow],
    month: [monthStart(now), tomorrow], lastmonth: [monthStart(now, -1), monthStart(now)], year: [fromLocal(localDay(now).slice(0, 4) + '-01-01'), tomorrow],
  };
  const [from, end] = map[key] || map.today;
  return { from, end };
}
/**
 * Turns the choices on screen into exact times. "end" is not included in the range.
 * A range that runs past now is cut at now, and the comparison is cut to the same length, so
 * "today so far" is compared with the same hours of the earlier day.
 */
export function resolveRange(q = {}, now = Date.now()) {
  let from; let end;
  if (q.preset === 'custom') {
    from = fromLocal(q.fromDate ? `${q.fromDate}T${q.fromTime || '00:00'}` : null);
    if (from === null) throw new Error('Choose a start date.');
    if (!q.toDate) throw new Error('Choose an end date.');
    // An end time of 18:00 includes the whole of that minute. No end time means the whole day.
    const to = fromLocal(`${q.toDate}T${q.toTime || '23:59'}`);
    if (to === null) throw new Error('Choose an end date.');
    end = to + MIN;
    if (end <= from) throw new Error('The end must be after the start.');
    if (end - from > MAX_DAYS * DAY) throw new Error('Choose three years or less.');
  } else ({ from, end } = presetRange(q.preset, now));
  const cut = Math.min(end, Math.max(from, now));
  const running = cut < end && cut > from;
  const to = running ? cut : end;
  const mode = COMPARES.some(([k]) => k === q.compare) ? q.compare : 'previous';
  let compare = null;
  if (mode !== 'none') {
    const length = to - from;
    let start;
    if (mode === 'week') start = from - 7 * DAY;
    else if (mode === 'month') start = shiftMonths(from, -1);
    else if (mode === 'year') start = shiftMonths(from, -12);
    else if (mode === 'custom') { start = fromLocal(q.compareFrom ? `${q.compareFrom}T${q.fromTime || '00:00'}` : null); if (start === null) throw new Error('Choose the date to compare from.'); }
    // The period just before. Calendar presets step back in whole days or months so clock times line up.
    else if (q.preset === 'month' || q.preset === 'lastmonth') start = shiftMonths(from, -1);
    else start = from - Math.ceil((end - from) / DAY) * DAY;
    // Comparing with a month-based period keeps the same end date rather than the same number of hours.
    const stop = mode === 'month' || mode === 'year' ? shiftMonths(to, mode === 'month' ? -1 : -12)
      : q.preset === 'lastmonth' && mode === 'previous' ? from : start + length;
    compare = { from: start, to: Math.max(start + MIN, stop), mode };
  }
  return { from, to, end, running, compare };
}
export function autoBucket(from, to) {
  const days = (to - from) / DAY;
  return days <= 2 ? 'hour' : days <= 92 ? 'day' : days <= 400 ? 'week' : 'month';
}
export function startOfBucket(ms, bucket) {
  const d = new Date(ms + IST);
  if (bucket === 'month') return monthStart(ms);
  if (bucket === 'hour') return Math.floor((ms + IST) / 3600000) * 3600000 - IST;
  const day = Math.floor((ms + IST) / DAY) * DAY - IST;
  return bucket === 'week' ? day - ((d.getUTCDay() + 6) % 7) * DAY : day; // weeks start on Monday
}
export const nextBucket = (ms, b) => (b === 'month' ? monthStart(ms, 1) : ms + (b === 'hour' ? 3600000 : b === 'week' ? 7 * DAY : DAY));
export function bucketFor(wanted, from, to) {
  const size = { hour: 3600000, day: DAY, week: 7 * DAY, month: 28 * DAY };
  return size[wanted] && (to - from) / size[wanted] <= MAX_POINTS ? wanted : autoBucket(from, to);
}
export function bucketKeys(from, to, bucket) {
  const keys = [];
  for (let t = startOfBucket(from, bucket); t < to && keys.length <= MAX_POINTS + 2; t = nextBucket(t, bucket)) keys.push(toLocal(t));
  return keys;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const clock = (h) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
export function bucketLabel(key, bucket) {
  const [y, m, d] = key.slice(0, 10).split('-').map(Number);
  const date = `${d} ${MONTHS[m - 1]}`;
  if (bucket === 'month') return `${MONTHS[m - 1]} ${y}`;
  if (bucket === 'week') return `Week of ${date}`;
  return bucket === 'hour' ? `${date}, ${clock(Number(key.slice(11, 13)))}` : date;
}
export const describe = (from, to) => {
  const one = (ms) => { const v = toLocal(ms); const [y, m, d] = v.slice(0, 10).split('-').map(Number); return { day: `${d} ${MONTHS[m - 1]} ${y}`, time: v.slice(11) }; };
  const a = one(from); const b = one(to - MIN);
  if (a.time === '00:00' && b.time === '23:59') return a.day === b.day ? a.day : `${a.day} to ${b.day}`;
  return `${a.day} ${a.time} to ${a.day === b.day ? '' : b.day + ' '}${b.time}`;
};

/** Hours of the day and weekdays to keep. 1 = Monday ... 7 = Sunday. */
export function resolveSlice(q = {}) {
  const hour = (v, d) => { const n = Number(v); return v !== '' && v !== undefined && v !== null && Number.isInteger(n) && n >= 0 && n <= 23 ? n : d; };
  const days = String(q.days || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 7);
  return { hourFrom: hour(q.hourFrom, 0), hourTo: hour(q.hourTo, 23), days: days.length ? [...new Set(days)].sort() : [1, 2, 3, 4, 5, 6, 7] };
}
export function inSlice(time, { hourFrom, hourTo, days }) {
  const d = new Date(new Date(time).getTime() + IST);
  const h = d.getUTCHours();
  if (!days.includes(((d.getUTCDay() + 6) % 7) + 1)) return false;
  return hourFrom <= hourTo ? h >= hourFrom && h <= hourTo : h >= hourFrom || h <= hourTo;
}
/** Says which hours and weekdays are left in, or nothing when all of them are. */
export function sliceNote({ hourFrom, hourTo, days }) {
  const parts = [];
  if (days.length < 7) parts.push('Only ' + days.map((d) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][d - 1]).join(', '));
  if (hourFrom !== 0 || hourTo !== 23) parts.push(`${String(hourFrom).padStart(2, '0')}:00 to ${String(hourTo).padStart(2, '0')}:59`);
  return parts.join(' · ');
}
