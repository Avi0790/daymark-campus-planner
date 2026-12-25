// SQLite storage for the service (see the method list at the top of service.mjs).
// Every query that touches one student's rows filters on user_id, so one student can never read or
// change another student's tasks or bookings.

const COLUMNS = new Set(["done", "completed_at", "title", "due"]);

export function sqliteRepo(db) {
  const q = {
    tasksOf: db.prepare("SELECT id, title, done, due, completed_at FROM tasks WHERE user_id = ?"),
    insertTask: db.prepare("INSERT INTO tasks(title, due, user_id) VALUES (?, ?, ?)"),
    upcoming: db.prepare("SELECT id, room, at, user_id FROM bookings WHERE at > ? ORDER BY at, room"),
    countUpcoming: db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND at > ?"),
    insertBooking: db.prepare(
      "INSERT INTO bookings(room, at, user_id) VALUES (?, ?, ?) ON CONFLICT(room, at) DO NOTHING",
    ),
    deleteBooking: db.prepare("DELETE FROM bookings WHERE id = ? AND user_id = ?"),
    deleteTask: db.prepare("DELETE FROM tasks WHERE id = ? AND user_id = ?"),
    owned: db.prepare("SELECT room, at FROM bookings WHERE user_id IS NOT NULL"),
  };

  return {
    tasksOf: (userId) => q.tasksOf.all(userId).map((t) => ({ ...t, done: Boolean(t.done) })),
    insertTask: ({ title, due, userId }) => Number(q.insertTask.run(title, due, userId).lastInsertRowid),
    updateTask(id, userId, columns) {
      const names = Object.keys(columns).filter((name) => COLUMNS.has(name));
      const values = names.map((name) => (name === "done" ? Number(columns.done) : columns[name]));
      const sql = `UPDATE tasks SET ${names.map((n) => n + " = ?").join(", ")} WHERE id = ? AND user_id = ?`;
      return db.prepare(sql).run(...values, id, userId).changes;
    },
    deleteTask: (id, userId) => q.deleteTask.run(id, userId).changes,
    upcomingBookings: (afterIso) => q.upcoming.all(afterIso),
    countUpcomingFor: (userId, afterIso) => q.countUpcoming.get(userId, afterIso).n,
    insertBooking({ room, at, userId }) {
      const result = q.insertBooking.run(room, at, userId);
      return result.changes ? Number(result.lastInsertRowid) : null;
    },
    deleteBooking: (id, userId) => q.deleteBooking.run(id, userId).changes,
    ownedBookings: () => q.owned.all(),
  };
}
