// Business rules shared by the Node API (api/server.mjs) and the in-browser demo (src/demoApi.ts).

export const rooms = ["Studio A", "Studio B", "Quiet Room"];

export class ClientError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Bookable one-hour slots over the next 72 hours, 14:00-22:00 UTC, as ISO instants.
export function schedule(now) {
  const slots = [];
  const start = new Date(now);
  start.setUTCMinutes(0, 0, 0);
  for (let hour = 1; hour <= 72; hour++) {
    const at = new Date(start.getTime() + hour * 3600000);
    if (at.getUTCHours() >= 14 && at.getUTCHours() < 23) slots.push(at.toISOString());
  }
  return slots;
}

export function cleanTitle(title) {
  if (typeof title !== "string" || !title.trim() || title.trim().length > 120)
    throw new ClientError(400, "Enter a task between 1 and 120 characters.");
  return title.trim();
}

// Due dates are calendar days (YYYY-MM-DD) or null. Accept dates within two years of today.
export function cleanDue(due, now) {
  if (due === undefined || due === null || due === "") return null;
  if (typeof due !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(due))
    throw new ClientError(400, "Use a due date like 2026-12-15.");
  const day = Date.parse(due + "T00:00:00Z");
  if (Number.isNaN(day) || new Date(day).toISOString().slice(0, 10) !== due)
    throw new ClientError(400, "That due date does not exist.");
  if (Math.abs(day - now) > 2 * 366 * 86400000)
    throw new ClientError(400, "Pick a due date within two years.");
  return due;
}

// Open tasks first; within each group, dated tasks by due date, then undated, newest first.
export function sortTasks(tasks) {
  return [...tasks].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
      b.id - a.id,
  );
}

// Accounts

export const MAX_UPCOMING_BOOKINGS = 3;

export function cleanName(name) {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 60)
    throw new ClientError(400, "Enter your name (up to 60 characters).");
  return name.trim();
}

export function cleanEmail(email) {
  const value = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    throw new ClientError(400, "Enter a valid email address.");
  return value;
}

export function checkPassword(password) {
  if (typeof password !== "string" || password.length < 8 || password.length > 200)
    throw new ClientError(400, "Use a password of at least 8 characters.");
  return password;
}

// Insights. Used by GET /api/stats and the browser demo so both report the same numbers.
// tasks: [{ due, done, completed_at }] for one user. bookings: [{ room, at }] for everyone (no names).

const DAY = 86400000;

function mondayOf(time) {
  const d = new Date(time);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.getTime();
}

/** An IANA time zone name such as "America/Indiana/Indianapolis", or "UTC" if it is missing or unknown. */
export function cleanTimeZone(value) {
  if (typeof value !== "string" || !value || value.length > 64) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value;
  } catch {
    return "UTC";
  }
}

/** The calendar date (YYYY-MM-DD) that an instant falls on in a time zone. */
export function dateIn(instant, timeZone = "UTC") {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(instant),
  );
}

/**
 * Task and room statistics. Due dates are calendar days in the student's own time zone, so completion
 * times are turned into dates in that zone before comparing: a task finished at 9 PM in Indiana on its
 * due date is on time, even though it is already the next day in UTC.
 */
export function buildStats(tasks, bookings, now, timeZone = "UTC") {
  const zone = cleanTimeZone(timeZone);
  const completed = tasks.filter((t) => t.done && t.completed_at);
  const withDue = completed.filter((t) => t.due);
  const onTime = withDue.filter((t) => dateIn(t.completed_at, zone) <= t.due).length;
  const today = dateIn(now, zone);
  const overdueOpen = tasks.filter((t) => !t.done && t.due && t.due < today).length;

  const thisWeek = mondayOf(now);
  const weekly = [];
  for (let i = 5; i >= 0; i--) {
    const start = thisWeek - i * 7 * DAY;
    weekly.push({
      week: new Date(start).toISOString().slice(0, 10),
      completed: completed.filter((t) => {
        const at = Date.parse(t.completed_at);
        return at >= start && at < start + 7 * DAY;
      }).length,
    });
  }

  const from = now - 30 * DAY;
  const recent = bookings.filter((b) => Date.parse(b.at) >= from);
  const roomHours = rooms.map((room) => ({ room, hours: recent.filter((b) => b.room === room).length }));
  const byHour = new Map();
  for (const b of recent) {
    const hour = new Date(b.at).getUTCHours();
    byHour.set(hour, (byHour.get(hour) ?? 0) + 1);
  }
  const hours = [...byHour.entries()].sort((a, b) => a[0] - b[0]).map(([hour, count]) => ({ hour, count }));

  return {
    tasks: {
      open: tasks.filter((t) => !t.done).length,
      completed: completed.length,
      completedWithDue: withDue.length,
      onTime,
      late: withDue.length - onTime,
      overdueOpen,
      onTimeRate: withDue.length ? Math.round((onTime / withDue.length) * 100) : null,
    },
    weekly,
    rooms: roomHours,
    hours,
    bookingsLast30Days: recent.length,
  };
}
