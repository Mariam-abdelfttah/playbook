/* Date helpers. "Today" and "current hour" use the server's local time zone
   (run the server in the same time zone as your players). */
const pad = n => String(n).padStart(2, '0');

function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** True only for real calendar dates written as YYYY-MM-DD. */
function isValidISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function addDaysISO(days, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return todayISO(d);
}

module.exports = { todayISO, isValidISODate, addDaysISO };
