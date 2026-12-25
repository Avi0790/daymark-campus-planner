import type { BookingRow, Repo, TaskRow } from "../../../api/service.mjs";

export type DemoUser = { id: number; name: string; email: string; password: string };
export type DemoState = {
  users: DemoUser[];
  sessions: Record<string, number>; // token -> user id
  tasks: (TaskRow & { user_id: number })[];
  bookings: BookingRow[];
  nextId: number;
};

/**
 * The same storage contract as api/repo-sqlite.mjs, over plain arrays. Every method filters by user id
 * exactly as the SQL does, so the demo enforces the same privacy rules as the real server.
 */
export function memoryRepo(state: DemoState): Repo {
  const id = () => state.nextId++;
  const strip = ({ user_id: _, ...task }: DemoState["tasks"][number]): TaskRow => ({ ...task });
  return {
    tasksOf: (userId) => state.tasks.filter((t) => t.user_id === userId).map(strip),
    insertTask({ title, due, userId }) {
      const task = { id: id(), title, due, done: false, completed_at: null, user_id: userId };
      state.tasks.push(task);
      return task.id;
    },
    updateTask(taskId, userId, columns) {
      const task = state.tasks.find((t) => t.id === taskId && t.user_id === userId);
      if (!task) return 0;
      Object.assign(task, columns);
      return 1;
    },
    deleteTask(taskId, userId) {
      const before = state.tasks.length;
      state.tasks = state.tasks.filter((t) => !(t.id === taskId && t.user_id === userId));
      return before - state.tasks.length;
    },
    upcomingBookings: (afterIso) =>
      state.bookings
        .filter((b) => b.at > afterIso)
        .sort((a, b) => a.at.localeCompare(b.at) || a.room.localeCompare(b.room))
        .map((b) => ({ ...b })),
    countUpcomingFor: (userId, afterIso) => state.bookings.filter((b) => b.user_id === userId && b.at > afterIso).length,
    insertBooking({ room, at, userId }) {
      if (state.bookings.some((b) => b.room === room && b.at === at)) return null;
      const booking = { id: id(), room, at, user_id: userId };
      state.bookings.push(booking);
      return booking.id;
    },
    deleteBooking(bookingId, userId) {
      const before = state.bookings.length;
      state.bookings = state.bookings.filter((b) => !(b.id === bookingId && b.user_id === userId));
      return before - state.bookings.length;
    },
    ownedBookings: () => state.bookings.filter((b) => b.user_id !== null).map(({ room, at }) => ({ room, at })),
  };
}
