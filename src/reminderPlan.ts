import { fromKey } from "./dates";
import type { Agenda } from "./types";

export type Reminder = { key: string; title: string; body: string; date: Date };

export const TASK_REMINDER_HOUR = 9; // 9:00 on the due day, local time
export const BOOKING_LEAD_MINUTES = 15;
const LIMIT = 50; // iOS keeps at most 64 scheduled notifications per app

/** Which notifications should exist right now for this agenda. Pure, so it is easy to test. */
export function planReminders(agenda: Agenda, now = new Date()): Reminder[] {
  const list: Reminder[] = [];
  for (const t of agenda.tasks) {
    if (t.done || !t.due) continue;
    const date = fromKey(t.due);
    date.setHours(TASK_REMINDER_HOUR, 0, 0, 0);
    if (date > now) list.push({ key: "task-" + t.id, title: "Due today", body: t.title, date });
  }
  for (const b of agenda.bookings) {
    const date = new Date(Date.parse(b.at) - BOOKING_LEAD_MINUTES * 60000);
    if (date > now)
      list.push({ key: "booking-" + b.id, title: `${b.room} in ${BOOKING_LEAD_MINUTES} minutes`, body: "Your study room booking is about to start.", date });
  }
  return list.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, LIMIT);
}
