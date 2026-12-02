// In-browser stand-in for the Node API, used by the live demo (EXPO_PUBLIC_DEMO=1).
// It applies the same rules as api/server.mjs and keeps its data in this browser's storage.
import {
  ClientError,
  cleanDue,
  cleanTitle,
  rooms,
  schedule,
  sortTasks,
} from "../api/rules.mjs";

type Row = { id: number; title: string; done: boolean; due: string | null };
type Reservation = { id: number; room: string; at: string };
type Db = { next: number; tasks: Row[]; bookings: Reservation[] };

const KEY = "daymark-demo-db-v1";

function localDay(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function seed(): Db {
  const tasks: Row[] = [
    { id: 1, title: "Finish CS 4113 problem set", done: false, due: localDay(0) },
    { id: 2, title: "Review capstone proposal with team", done: false, due: localDay(1) },
    { id: 3, title: "Study for UNIX final", done: false, due: localDay(4) },
    { id: 4, title: "Email advisor about spring schedule", done: false, due: null },
    { id: 7, title: "Return library books", done: false, due: localDay(-2) },
    { id: 5, title: "Submit lab report", done: true, due: localDay(-1) },
  ];
  const slots = schedule(Date.now());
  const bookings: Reservation[] = slots.length
    ? [{ id: 6, room: "Quiet Room", at: slots[Math.min(3, slots.length - 1)] }]
    : [];
  return { next: 8, tasks, bookings };
}

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const db = seed();
  save(db);
  return db;
}

function save(db: Db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {}
}

export function resetDemo() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

export async function demoRequest(path: string, method = "GET", body?: any) {
  await new Promise((r) => setTimeout(r, 150)); // feel like a network call
  const db = load();
  const now = Date.now();
  try {
    if (method === "GET" && path === "/agenda")
      return {
        rooms,
        slots: schedule(now),
        tasks: sortTasks(db.tasks),
        bookings: db.bookings
          .filter((b) => b.at > new Date(now).toISOString())
          .sort((a, b) => a.at.localeCompare(b.at) || a.room.localeCompare(b.room)),
      };
    if (method === "POST" && path === "/tasks") {
      const task = { id: db.next++, title: cleanTitle(body?.title), done: false, due: cleanDue(body?.due, now) };
      db.tasks.push(task);
      save(db);
      return { id: task.id };
    }
    if (method === "POST" && path === "/bookings") {
      const { room, at } = body ?? {};
      if (!rooms.includes(room) || !schedule(now).includes(at))
        throw new ClientError(400, "Select an available future time.");
      if (db.bookings.some((b) => b.room === room && b.at === at))
        throw new ClientError(409, "That time was just booked. Choose another.");
      const booking = { id: db.next++, room, at };
      db.bookings.push(booking);
      save(db);
      return { id: booking.id };
    }
    const match = /^\/(tasks|bookings)\/(\d+)$/.exec(path);
    if (match) {
      const [, kind, raw] = match;
      const id = Number(raw);
      if (kind === "tasks" && method === "PATCH") {
        const task = db.tasks.find((t) => t.id === id);
        if (!task) throw new ClientError(404, "Item or endpoint not found.");
        const patch = body ?? {};
        if (!("done" in patch) && !("title" in patch) && !("due" in patch))
          throw new ClientError(400, "Nothing to update.");
        if ("done" in patch) {
          if (typeof patch.done !== "boolean") throw new ClientError(400, "Expected a completion status.");
          task.done = patch.done;
        }
        if ("title" in patch) task.title = cleanTitle(patch.title);
        if ("due" in patch) task.due = cleanDue(patch.due, now);
        save(db);
        return { ok: true };
      }
      if (method === "DELETE") {
        const list = kind === "tasks" ? db.tasks : db.bookings;
        const index = list.findIndex((item) => item.id === id);
        if (index >= 0) {
          list.splice(index, 1);
          save(db);
          return { ok: true };
        }
      }
    }
    throw new ClientError(404, "Item or endpoint not found.");
  } catch (e) {
    if (e instanceof ClientError) throw Object.assign(new Error(e.message), { status: e.status });
    throw e;
  }
}
