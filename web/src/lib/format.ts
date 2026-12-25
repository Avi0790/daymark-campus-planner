// Dates arrive as UTC instants (bookings) or calendar days (task due dates). Show both in local time.
const DAY = 86400000;

export function localToday(now = Date.now()) {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whole days from today to a YYYY-MM-DD date, in local time. */
export function daysUntil(due: string, now = Date.now()) {
  const [y, m, d] = due.split("-").map(Number);
  const [ty, tm, td] = localToday(now).split("-").map(Number);
  return Math.round((Date.UTC(y!, m! - 1, d!) - Date.UTC(ty!, tm! - 1, td!)) / DAY);
}

export function dueLabel(due: string | null, now = Date.now()): { text: string; tone: "danger" | "warn" | "neutral" } | null {
  if (!due) return null;
  const days = daysUntil(due, now);
  if (days < 0) return { text: days === -1 ? "Overdue since yesterday" : `Overdue by ${-days} days`, tone: "danger" };
  if (days === 0) return { text: "Due today", tone: "warn" };
  if (days === 1) return { text: "Due tomorrow", tone: "neutral" };
  return { text: "Due " + dayName(due, days < 7 ? { weekday: "long" } : { month: "short", day: "numeric" }), tone: "neutral" };
}

function dayName(due: string, options: Intl.DateTimeFormatOptions) {
  const [y, m, d] = due.split("-").map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString(undefined, options);
}

export const longDate = (now = Date.now()) =>
  new Date(now).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

export const slotTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
export const slotDay = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
export const slotFull = (iso: string) => `${slotDay(iso)}, ${slotTime(iso)}`;

export const hourLabel = (utcHour: number) => {
  const d = new Date();
  d.setUTCHours(utcHour, 0, 0, 0);
  return d.toLocaleTimeString(undefined, { hour: "numeric" });
};
