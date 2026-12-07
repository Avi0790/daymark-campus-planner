import { planReminders } from "./reminderPlan";
import type { Agenda } from "./types";

const base: Agenda = { tasks: [], bookings: [], taken: [], rooms: [], slots: [] };

it("reminds at 9:00 on the due day and 15 minutes before bookings, soonest first", () => {
  const now = new Date(2026, 11, 7, 8, 0); // Dec 7, 8:00 local
  const at = new Date(2026, 11, 7, 14, 0).toISOString();
  const plan = planReminders(
    {
      ...base,
      tasks: [
        { id: 1, title: "Essay", done: false, due: "2026-12-08" },
        { id: 2, title: "Quiz", done: false, due: "2026-12-07" },
        { id: 3, title: "Done already", done: true, due: "2026-12-09" },
        { id: 4, title: "No date", done: false, due: null },
        { id: 5, title: "Last week", done: false, due: "2026-12-01" },
      ],
      bookings: [{ id: 9, room: "Studio A", at }],
    },
    now,
  );
  expect(plan.map((r) => r.key)).toEqual(["task-2", "booking-9", "task-1"]);
  expect(plan[0].date).toEqual(new Date(2026, 11, 7, 9, 0));
  expect(plan[1].date.getTime()).toBe(Date.parse(at) - 15 * 60000);
  expect(plan[1].title).toBe("Studio A in 15 minutes");
});

it("skips reminders whose time has already passed", () => {
  const now = new Date(2026, 11, 7, 10, 0);
  expect(planReminders({ ...base, tasks: [{ id: 1, title: "Today", done: false, due: "2026-12-07" }] }, now)).toEqual([]);
});

it("never schedules more than iOS allows", () => {
  const tasks = Array.from({ length: 80 }, (_, i) => ({ id: i, title: "t" + i, done: false, due: "2026-12-20" }));
  expect(planReminders({ ...base, tasks }, new Date(2026, 11, 7)).length).toBe(50);
});
