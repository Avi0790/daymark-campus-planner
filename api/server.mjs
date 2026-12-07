import { createServer } from "node:http";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { DatabaseSync } from "node:sqlite";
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
} from "./rules.mjs";

const scrypt = promisify(scryptCb);
const SESSION_DAYS = 30;
const LOGIN_LIMIT = 5; // failed attempts per email
const LOGIN_WINDOW = 15 * 60000;

async function body(req) {
  const parts = [];
  let bytes = 0;
  for await (const part of req) {
    bytes += part.length;
    if (bytes > 4096) throw new ClientError(413, "Request too large.");
    parts.push(part);
  }
  try {
    const value = JSON.parse(Buffer.concat(parts).toString());
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
  } catch {}
  throw new ClientError(400, "Expected a JSON object.");
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 32);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

async function verifyPassword(password, stored) {
  const [kind, salt, hash] = String(stored).split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await scrypt(password, Buffer.from(salt, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS bookings (id INTEGER PRIMARY KEY, room TEXT NOT NULL, at TEXT NOT NULL, UNIQUE(room, at));`);
  // Older databases get the newer columns. Rows from before accounts existed have no owner and stay hidden.
  const add = (table, column, type) => {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column))
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  };
  add("tasks", "due", "TEXT");
  add("tasks", "user_id", "INTEGER");
  add("tasks", "completed_at", "TEXT");
  add("bookings", "user_id", "INTEGER");
  db.exec(`CREATE INDEX IF NOT EXISTS tasks_user ON tasks(user_id);
    CREATE INDEX IF NOT EXISTS bookings_user ON bookings(user_id);`);
}

/**
 * Builds the HTTP server.
 * options.allowedOrigins: extra browser origins allowed to call the API (localhost is always allowed).
 */
export function makeApi(filename, clock = Date.now, options = {}) {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA foreign_keys = ON");
  migrate(db);
  const allowed = new Set(options.allowedOrigins ?? []);
  const failures = new Map(); // email -> { count, since }

  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

  function startSession(userId) {
    const token = randomBytes(32).toString("base64url");
    const expires = new Date(clock() + SESSION_DAYS * 86400000).toISOString();
    db.prepare("INSERT INTO sessions(token, user_id, expires_at) VALUES (?, ?, ?)").run(sha256(token), userId, expires);
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(new Date(clock()).toISOString());
    return token;
  }

  function currentUser(req) {
    const match = /^Bearer (\S+)$/.exec(req.headers.authorization ?? "");
    if (!match) return null;
    return db
      .prepare(
        `SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id
         WHERE sessions.token = ? AND sessions.expires_at > ?`,
      )
      .get(sha256(match[1]), new Date(clock()).toISOString()) ?? null;
  }

  function tasksOf(userId) {
    return db
      .prepare("SELECT id, title, done, due, completed_at FROM tasks WHERE user_id = ?")
      .all(userId)
      .map((t) => ({ ...t, done: Boolean(t.done) }));
  }

  function upcoming(now) {
    return db
      .prepare("SELECT id, room, at, user_id FROM bookings WHERE at > ? ORDER BY at, room")
      .all(new Date(now).toISOString());
  }

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin) {
      if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) && !allowed.has(origin)) {
        res.writeHead(403);
        return res.end();
      }
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
      }
    }
    const route = (req.url ?? "").split("?")[0];
    const method = req.method;
    function send(status, data) {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(data));
    }
    try {
      if (method === "GET" && route === "/api/health") return send(200, { ok: true });

      // Accounts
      if (method === "POST" && route === "/api/auth/register") {
        const input = await body(req);
        const name = cleanName(input.name);
        const email = cleanEmail(input.email);
        const password = checkPassword(input.password);
        if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email))
          throw new ClientError(409, "An account with that email already exists. Log in instead.");
        const result = db
          .prepare("INSERT INTO users(name, email, password, created_at) VALUES (?, ?, ?, ?)")
          .run(name, email, await hashPassword(password), new Date(clock()).toISOString());
        const id = Number(result.lastInsertRowid);
        return send(201, { token: startSession(id), user: { id, name, email } });
      }
      if (method === "POST" && route === "/api/auth/login") {
        const input = await body(req);
        const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
        const password = typeof input.password === "string" ? input.password : "";
        const record = failures.get(email);
        if (record && clock() - record.since < LOGIN_WINDOW && record.count >= LOGIN_LIMIT)
          throw new ClientError(429, "Too many attempts. Wait 15 minutes and try again.");
        const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
        if (!user || !(await verifyPassword(password, user.password))) {
          const fresh = !record || clock() - record.since >= LOGIN_WINDOW;
          failures.set(email, { count: fresh ? 1 : record.count + 1, since: fresh ? clock() : record.since });
          throw new ClientError(401, "Email or password is incorrect.");
        }
        failures.delete(email);
        return send(200, { token: startSession(user.id), user: publicUser(user) });
      }

      const user = currentUser(req);
      if (!user) throw new ClientError(401, "Please log in.");

      if (method === "POST" && route === "/api/auth/logout") {
        const token = /^Bearer (\S+)$/.exec(req.headers.authorization)[1];
        db.prepare("DELETE FROM sessions WHERE token = ?").run(sha256(token));
        return send(200, { ok: true });
      }
      if (method === "GET" && route === "/api/me") return send(200, { user: publicUser(user) });

      if (method === "GET" && route === "/api/agenda") {
        const now = clock();
        const all = upcoming(now);
        return send(200, {
          user: publicUser(user),
          rooms,
          slots: schedule(now),
          tasks: sortTasks(tasksOf(user.id)),
          bookings: all.filter((b) => b.user_id === user.id).map(({ user_id, ...b }) => b),
          taken: all.filter((b) => b.user_id !== user.id).map(({ room, at }) => ({ room, at })),
          maxBookings: MAX_UPCOMING_BOOKINGS,
        });
      }
      // Cheap call the Book screen polls so slots other people take disappear within seconds.
      if (method === "GET" && route === "/api/availability") {
        const all = upcoming(clock());
        return send(200, {
          taken: all.map(({ room, at, user_id }) => ({ room, at, mine: user_id === user.id })),
        });
      }
      if (method === "GET" && route === "/api/stats") {
        const bookings = db.prepare("SELECT room, at FROM bookings WHERE user_id IS NOT NULL").all();
        return send(200, buildStats(tasksOf(user.id), bookings, clock()));
      }

      if (method === "POST" && route === "/api/tasks") {
        const { title, due } = await body(req);
        const result = db
          .prepare("INSERT INTO tasks(title, due, user_id) VALUES (?, ?, ?)")
          .run(cleanTitle(title), cleanDue(due, clock()), user.id);
        return send(201, { id: Number(result.lastInsertRowid) });
      }
      if (method === "POST" && route === "/api/bookings") {
        const { room, at } = await body(req);
        const now = clock();
        if (!rooms.includes(room) || !schedule(now).includes(at))
          throw new ClientError(400, "Select an available future time.");
        const mine = db
          .prepare("SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND at > ?")
          .get(user.id, new Date(now).toISOString()).n;
        if (mine >= MAX_UPCOMING_BOOKINGS)
          throw new ClientError(409, `You can hold ${MAX_UPCOMING_BOOKINGS} upcoming bookings. Cancel one to book another.`);
        const result = db
          .prepare("INSERT INTO bookings(room, at, user_id) VALUES (?, ?, ?) ON CONFLICT(room, at) DO NOTHING")
          .run(room, at, user.id);
        if (!result.changes) throw new ClientError(409, "Someone just booked that time. Choose another.");
        return send(201, { id: Number(result.lastInsertRowid) });
      }

      const match = /^\/api\/(tasks|bookings)\/(\d+)$/.exec(route);
      if (match) {
        const [, kind, id] = match;
        let result;
        if (method === "PATCH" && kind === "tasks") {
          const patch = await body(req);
          const sets = [], values = [];
          if ("done" in patch) {
            if (typeof patch.done !== "boolean") throw new ClientError(400, "Expected a completion status.");
            sets.push("done=?", "completed_at=?");
            values.push(Number(patch.done), patch.done ? new Date(clock()).toISOString() : null);
          }
          if ("title" in patch) {
            sets.push("title=?");
            values.push(cleanTitle(patch.title));
          }
          if ("due" in patch) {
            sets.push("due=?");
            values.push(cleanDue(patch.due, clock()));
          }
          if (!sets.length) throw new ClientError(400, "Nothing to update.");
          result = db
            .prepare("UPDATE tasks SET " + sets.join(", ") + " WHERE id=? AND user_id=?")
            .run(...values, id, user.id);
        } else if (method === "DELETE") {
          result = db
            .prepare(`DELETE FROM ${kind === "tasks" ? "tasks" : "bookings"} WHERE id=? AND user_id=?`)
            .run(id, user.id);
        }
        if (result?.changes) return send(200, { ok: true });
      }
      throw new ClientError(404, "Item or endpoint not found.");
    } catch (e) {
      if (!(e instanceof ClientError)) console.error(e);
      send(e.status ?? 500, e instanceof ClientError ? { error: e.message } : { error: "Server error." });
    }
  });
  server.on("close", () => db.close());
  server.db = db; // used by start.mjs to seed the demo account
  return server;
}
