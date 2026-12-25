// On-device stand-in for the Node API, used by the live web demo and the standalone APK
// (EXPO_PUBLIC_DEMO=1). It applies the same rules as api/server.mjs (imported from api/rules.mjs)
// and keeps its data in this device's storage. Passwords are not stored or checked in the demo.
import {
  ClientError,
  MAX_UPCOMING_BOOKINGS,
  buildStats,
  checkPassword,
  cleanDue,
  cleanEmail,
  cleanName,
  cleanTitle,
  rooms,
  schedule,
  sortTasks,
} from "../api/rules.mjs";
import { getItem, removeItem, setItem } from "./storage";

type Row = { id: number; user: string; title: string; done: boolean; due: string | null; completed_at: string | null };
type Reservation = { id: number; user: string; room: string; at: string };
type Db = { next: number; users: Record<string, string>; tasks: Row[]; bookings: Reservation[] };

const KEY = "demo-db-v2";
export const DEMO_EMAIL = "demo@daymark.app";
const OTHERS = "other-students";
const DAY = 86400000;

function localDay(offset: number) {
  const d = new Date(Date.now() + offset * DAY);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function localNoon(offset: number) {
  const d = new Date(Date.now() + offset * DAY);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

function seed(): Db {
  const now = Date.now();
  const iso = (offset: number) => new Date(now + offset * DAY).toISOString();
  let id = 1;
  const task = (title: string, due: string | null, completed: number | null = null): Row => ({
    id: id++,
    user: DEMO_EMAIL,
    title,
    due,
    done: completed !== null,
    // Finished at noon local time, so the demo's on-time rate is the same in every time zone.
    completed_at: completed === null ? null : localNoon(completed),
  });
  const tasks = [
    task("Finish CS 4113 problem set", localDay(0)),
    task("Review capstone proposal with team", localDay(1)),
    task("Study for UNIX final", localDay(4)),
    task("Email advisor about spring schedule", null),
    task("Return library books", localDay(-2)),
    ...[[-3, -3], [-6, -5], [-9, -10], [-13, -13], [-17, -16], [-20, -22], [-26, -26], [-30, -31]].map(([due, done], i) =>
      task(`Weekly reading quiz ${i + 1}`, localDay(due), done),
    ),
  ];
  const bookings: Reservation[] = [];
  // A month of other students' room use, for the Insights screen.
  for (let i = 1; i <= 28; i++)
    for (const hour of [15, 18, 19, 20]) {
      if ((i * hour) % 3 === 0) continue;
      const at = new Date(now - i * DAY);
      at.setUTCHours(hour, 0, 0, 0);
      bookings.push({ id: id++, user: OTHERS, room: rooms[(i + hour) % 3], at: at.toISOString() });
    }
  const slots = schedule(now);
  if (slots[3]) bookings.push({ id: id++, user: DEMO_EMAIL, room: "Quiet Room", at: slots[3] });
  // A few upcoming slots already taken by other students.
  [1, 5, 9].forEach((i) => slots[i] && bookings.push({ id: id++, user: OTHERS, room: rooms[i % 3], at: slots[i] }));
  return { next: id, users: { [DEMO_EMAIL]: "Demo Student" }, tasks, bookings };
}

let memory: Db | null = null;
async function load(): Promise<Db> {
  if (memory) return memory;
  try {
    const raw = await getItem(KEY);
    if (raw) return (memory = JSON.parse(raw));
  } catch {}
  memory = seed();
  await save(memory);
  return memory;
}
async function save(db: Db) {
  memory = db;
  try {
    await setItem(KEY, JSON.stringify(db));
  } catch {}
}

export async function resetDemo() {
  memory = null;
  await removeItem(KEY);
}

// Demo tokens are just "demo:<email>".
const userFrom = (token: string | null, db: Db) => {
  const email = token?.startsWith("demo:") ? token.slice(5) : "";
  return db.users[email] ? { email, name: db.users[email] } : null;
};
const publicUser = (u: { email: string; name: string }) => ({ id: u.email, name: u.name, email: u.email });

export async function demoRequest(path: string, method = "GET", body?: any, token: string | null = null) {
  await new Promise((r) => setTimeout(r, 120)); // feel like a network call
  const db = await load();
  const now = Date.now();
  try {
    if (method === "POST" && path === "/auth/register") {
      const name = cleanName(body?.name), email = cleanEmail(body?.email);
      checkPassword(body?.password);
      if (db.users[email]) throw new ClientError(409, "An account with that email already exists. Log in instead.");
      db.users[email] = name;
      await save(db);
      return { token: "demo:" + email, user: publicUser({ email, name }) };
    }
    if (method === "POST" && path === "/auth/login") {
      const email = String(body?.email ?? "").trim().toLowerCase();
      if (!db.users[email]) throw new ClientError(401, "Email or password is incorrect.");
      return { token: "demo:" + email, user: publicUser({ email, name: db.users[email] }) };
    }
    const user = userFrom(token, db);
    if (!user) throw new ClientError(401, "Please log in.");
    if (method === "POST" && path === "/auth/logout") return { ok: true };
    if (method === "GET" && path === "/me") return { user: publicUser(user) };

    const mine = db.tasks.filter((t) => t.user === user.email);
    const upcoming = db.bookings
      .filter((b) => b.at > new Date(now).toISOString())
      .sort((a, b) => a.at.localeCompare(b.at) || a.room.localeCompare(b.room));
    if (method === "GET" && path === "/agenda")
      return {
        user: publicUser(user),
        rooms,
        slots: schedule(now),
        tasks: sortTasks(mine.map(({ user: _, ...t }) => t)),
        bookings: upcoming.filter((b) => b.user === user.email).map(({ id, room, at }) => ({ id, room, at })),
        taken: upcoming.filter((b) => b.user !== user.email).map(({ room, at }) => ({ room, at })),
        maxBookings: MAX_UPCOMING_BOOKINGS,
      };
    if (method === "GET" && path === "/availability")
      return { taken: upcoming.map(({ room, at, user: u }) => ({ room, at, mine: u === user.email })) };
    if (method === "GET" && path === "/stats") return buildStats(mine, db.bookings, now, Intl.DateTimeFormat().resolvedOptions().timeZone);

    if (method === "POST" && path === "/tasks") {
      const task: Row = {
        id: db.next++,
        user: user.email,
        title: cleanTitle(body?.title),
        done: false,
        due: cleanDue(body?.due, now),
        completed_at: null,
      };
      db.tasks.push(task);
      await save(db);
      return { id: task.id };
    }
    if (method === "POST" && path === "/bookings") {
      const { room, at } = body ?? {};
      if (!rooms.includes(room) || !schedule(now).includes(at)) throw new ClientError(400, "Select an available future time.");
      if (upcoming.filter((b) => b.user === user.email).length >= MAX_UPCOMING_BOOKINGS)
        throw new ClientError(409, `You can hold ${MAX_UPCOMING_BOOKINGS} upcoming bookings. Cancel one to book another.`);
      if (db.bookings.some((b) => b.room === room && b.at === at))
        throw new ClientError(409, "Someone just booked that time. Choose another.");
      const booking = { id: db.next++, user: user.email, room, at };
      db.bookings.push(booking);
      await save(db);
      return { id: booking.id };
    }
    const match = /^\/(tasks|bookings)\/(\d+)$/.exec(path);
    if (match) {
      const [, kind, raw] = match;
      const id = Number(raw);
      if (kind === "tasks" && method === "PATCH") {
        const task = mine.find((t) => t.id === id);
        if (!task) throw new ClientError(404, "Item or endpoint not found.");
        const patch = body ?? {};
        if (!("done" in patch) && !("title" in patch) && !("due" in patch)) throw new ClientError(400, "Nothing to update.");
        if ("done" in patch) {
          if (typeof patch.done !== "boolean") throw new ClientError(400, "Expected a completion status.");
          task.done = patch.done;
          task.completed_at = patch.done ? new Date(now).toISOString() : null;
        }
        if ("title" in patch) task.title = cleanTitle(patch.title);
        if ("due" in patch) task.due = cleanDue(patch.due, now);
        await save(db);
        return { ok: true };
      }
      if (method === "DELETE") {
        const list: { id: number; user: string }[] = kind === "tasks" ? db.tasks : db.bookings;
        const index = list.findIndex((item) => item.id === id && item.user === user.email);
        if (index >= 0) {
          list.splice(index, 1);
          await save(db);
          return { ok: true };
        }
      }
    }
    throw new ClientError(404, "Item or endpoint not found.");
  } catch (e) {
    if (e instanceof ClientError) throw Object.assign(new Error(e.message), { status: (e as any).status });
    throw e;
  }
}
