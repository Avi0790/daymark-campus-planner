// The application's use cases: tasks, room bookings and insights.
//
// Both front doors call this module: the REST routes in server.mjs and the GraphQL resolvers in
// graphql/resolvers.mjs. It has no Node-only imports and talks to storage only through `repo`, so the
// browser demo of the web app can run the same code against an in-memory store (web/src/demo).
//
// repo is an object with these methods (see repo-sqlite.mjs for the SQLite version):
//   tasksOf(userId)                          -> [{ id, title, done, due, completed_at }]
//   insertTask({ title, due, userId })       -> new id
//   updateTask(id, userId, columns)          -> number of rows changed (0 or 1)
//   deleteTask(id, userId)                   -> number of rows changed
//   upcomingBookings(afterIso)               -> [{ id, room, at, user_id }] ordered by time, then room
//   countUpcomingFor(userId, afterIso)       -> number
//   insertBooking({ room, at, userId })      -> new id, or null if the slot was already taken
//   deleteBooking(id, userId)                -> number of rows changed
//   ownedBookings()                          -> [{ room, at }] for every booking made by a student
import {
  ClientError,
  MAX_UPCOMING_BOOKINGS,
  buildStats,
  cleanDue,
  cleanTitle,
  rooms,
  schedule,
  sortTasks,
} from "./rules.mjs";

export const NOT_FOUND = "Item or endpoint not found.";

export function createService({ repo, clock = Date.now }) {
  const nowIso = () => new Date(clock()).toISOString();

  function tasks(userId) {
    return sortTasks(repo.tasksOf(userId));
  }

  function task(userId, id) {
    return repo.tasksOf(userId).find((t) => t.id === Number(id)) ?? null;
  }

  function createTask(userId, { title, due } = {}) {
    return repo.insertTask({ title: cleanTitle(title), due: cleanDue(due, clock()), userId });
  }

  // patch may hold done, title and due. Fields that are absent are left alone.
  function updateTask(userId, id, patch) {
    const columns = {};
    if ("done" in patch) {
      if (typeof patch.done !== "boolean") throw new ClientError(400, "Expected a completion status.");
      columns.done = patch.done;
      columns.completed_at = patch.done ? nowIso() : null;
    }
    if ("title" in patch) columns.title = cleanTitle(patch.title);
    if ("due" in patch) columns.due = cleanDue(patch.due, clock());
    if (!Object.keys(columns).length) throw new ClientError(400, "Nothing to update.");
    if (!repo.updateTask(Number(id), userId, columns)) throw new ClientError(404, NOT_FOUND);
  }

  function deleteTask(userId, id) {
    if (!repo.deleteTask(Number(id), userId)) throw new ClientError(404, NOT_FOUND);
  }

  const slots = () => schedule(clock());
  const upcoming = () => repo.upcomingBookings(nowIso());

  function myBookings(userId, all = upcoming()) {
    return all.filter((b) => b.user_id === userId).map(({ user_id, ...b }) => b);
  }

  function agenda(user) {
    const all = upcoming();
    return {
      rooms,
      slots: slots(),
      tasks: tasks(user.id),
      bookings: myBookings(user.id, all),
      taken: all.filter((b) => b.user_id !== user.id).map(({ room, at }) => ({ room, at })),
      maxBookings: MAX_UPCOMING_BOOKINGS,
    };
  }

  function availability(userId) {
    return upcoming().map(({ room, at, user_id }) => ({ room, at, mine: user_id === userId }));
  }

  // timeZone: the student's IANA zone, for deciding which calendar day a task was finished on.
  function stats(userId, timeZone) {
    return buildStats(repo.tasksOf(userId), repo.ownedBookings(), clock(), timeZone);
  }

  function createBooking(userId, { room, at } = {}) {
    if (!rooms.includes(room) || !slots().includes(at)) throw new ClientError(400, "Select an available future time.");
    if (repo.countUpcomingFor(userId, nowIso()) >= MAX_UPCOMING_BOOKINGS)
      throw new ClientError(
        409,
        `You can hold ${MAX_UPCOMING_BOOKINGS} upcoming bookings. Cancel one to book another.`,
      );
    const id = repo.insertBooking({ room, at, userId });
    if (id == null) throw new ClientError(409, "Someone just booked that time. Choose another.");
    return id;
  }

  function cancelBooking(userId, id) {
    if (!repo.deleteBooking(Number(id), userId)) throw new ClientError(404, NOT_FOUND);
  }

  return {
    rooms,
    maxBookings: MAX_UPCOMING_BOOKINGS,
    now: clock,
    tasks,
    task,
    createTask,
    updateTask,
    deleteTask,
    slots,
    upcoming,
    myBookings,
    agenda,
    availability,
    stats,
    createBooking,
    cancelBooking,
  };
}
