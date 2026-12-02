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
