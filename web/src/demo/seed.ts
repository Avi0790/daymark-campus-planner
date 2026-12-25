import { rooms, schedule } from "../../../api/rules.mjs";
import type { DemoState } from "./memoryRepo";

export const DEMO_EMAIL = "demo@daymark.app";
export const DEMO_PASSWORD = "daymark-demo";
const DAY = 86400000;
const OTHERS = 0; // owner id for other students' bookings

const pad = (n: number) => String(n).padStart(2, "0");
/** A calendar date in the viewer's own time zone, offset by whole days. */
function localDay(now: number, offset: number) {
  const d = new Date(now + offset * DAY);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** Noon local time on a day, so the on-time numbers are the same wherever the demo is opened. */
function localNoon(now: number, offset: number) {
  const d = new Date(now + offset * DAY);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

/** A demo student with a realistic month: open and overdue tasks, on-time and late quizzes, room use. */
export function seedState(now = Date.now()): DemoState {
  const state: DemoState = {
    users: [{ id: 1, name: "Demo Student", email: DEMO_EMAIL, password: DEMO_PASSWORD }],
    sessions: {},
    tasks: [],
    bookings: [],
    nextId: 100,
  };
  const task = (title: string, due: number | null, finished: number | null = null) =>
    state.tasks.push({
      id: state.nextId++,
      user_id: 1,
      title,
      due: due === null ? null : localDay(now, due),
      done: finished !== null,
      completed_at: finished === null ? null : localNoon(now, finished),
    });
  task("Finish CS 4113 problem set", 0);
  task("Review capstone proposal with team", 1);
  task("Study for UNIX final", 4);
  task("Email advisor about spring schedule", null);
  task("Return library books", -2);
  task("Draft database project ER diagram", 6);
  task("Submit internship timesheet", 2);
  [[-3, -3], [-6, -5], [-9, -10], [-13, -13], [-17, -16], [-20, -22], [-26, -26], [-30, -31]].forEach(([due, done], i) =>
    task(`Weekly reading quiz ${i + 1}`, due!, done!),
  );

  // A month of other students' room use, for Insights.
  for (let i = 1; i <= 28; i++)
    for (const hour of [15, 18, 19, 20, 21]) {
      if ((i * hour) % 3 === 0) continue;
      const at = new Date(now - i * DAY);
      at.setUTCHours(hour, 0, 0, 0);
      state.bookings.push({ id: state.nextId++, room: rooms[(i + hour) % 3]!, at: at.toISOString(), user_id: OTHERS });
    }
  // Upcoming: one of yours and a few of other students', so the room grid shows every state.
  const slots = schedule(now);
  const upcoming: [number, number, number][] = [
    [3, 2, 1],
    [1, 0, OTHERS],
    [5, 1, OTHERS],
    [6, 1, OTHERS],
    [9, 2, OTHERS],
    [12, 0, OTHERS],
  ];
  for (const [slot, room, owner] of upcoming)
    if (slots[slot]) state.bookings.push({ id: state.nextId++, room: rooms[room]!, at: slots[slot]!, user_id: owner });
  return state;
}
