'use strict';

// Date helpers. Users are in different time zones, so the frontend sends
// `tzOffset` = minutes AHEAD of UTC (Ethiopia = 180, i.e. -new Date().getTimezoneOffset()).
// Database timestamps are stored in UTC.

/** Start of the local calendar day "YYYY-MM-DD" as a UTC Date. */
function dayStartUtc(dateText, tzOffset = 0) {
  const [y, m, d] = dateText.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - tzOffset * 60000);
}

/** Prisma-style range { gte, lt } covering local days from..to inclusive. */
function dayRange(from, to, tzOffset = 0) {
  const range = {};
  if (from) range.gte = dayStartUtc(from, tzOffset);
  if (to) {
    const end = dayStartUtc(to, tzOffset);
    end.setUTCDate(end.getUTCDate() + 1);
    range.lt = end;
  }
  return range;
}

/** The local calendar date ("YYYY-MM-DD") of an instant. */
function localDateString(date, tzOffset = 0) {
  return new Date(date.getTime() + tzOffset * 60000).toISOString().slice(0, 10);
}

/** The last `days` local dates ending today, plus the UTC instant the window starts. */
function dayWindow(days, tzOffset = 0, now = new Date()) {
  const [y, m, d] = localDateString(now, tzOffset).split('-').map(Number);
  const dates = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    dates.push(new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10));
  }
  return { since: dayStartUtc(dates[0], tzOffset), dates };
}

module.exports = { dayStartUtc, dayRange, localDateString, dayWindow };
