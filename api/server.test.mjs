import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { makeApi } from "./server.mjs";
import { buildStats } from "./rules.mjs";

const NOW = Date.parse("2026-11-19T12:15:00Z");

/** Starts a server and signs up one student. `call` sends that student's token. */
async function launch(file = ":memory:", options = {}, account = "signup") {
  let now = NOW;
  const server = makeApi(file, () => now, options);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/";
  const raw = (path, method = "GET", data, headers = {}) =>
    fetch(url + path, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  const as = (token) => (path, method, data) => raw(path, method, data, { Authorization: "Bearer " + token });
  async function signup(name = "Avi", email = "avi@example.com", password = "correct-horse") {
    const res = await raw("auth/register", "POST", { name, email, password });
    assert.equal(res.status, 201, await res.clone().text());
    return as((await res.json()).token);
  }
  async function login(email = "avi@example.com", password = "correct-horse") {
    const res = await raw("auth/login", "POST", { email, password });
    assert.equal(res.status, 200);
    return as((await res.json()).token);
  }
  const call = account === "signup" ? await signup() : await login();
  const close = () => new Promise((resolve) => server.close(resolve));
  const setNow = (time) => (now = time);
  return { call, raw, as, signup, close, setNow };
}

test("tasks can be created, completed, reopened and removed", async (t) => {
  const { call, close } = await launch();
  t.after(close);
  const { id } = await (await call("tasks", "POST", { title: "  Review notes  " })).json();
  for (const done of [true, false]) {
    assert.equal((await call("tasks/" + id, "PATCH", { done })).status, 200);
    const [task] = (await (await call("agenda")).json()).tasks;
    assert.deepEqual({ id: task.id, title: task.title, done: task.done, due: task.due }, { id, title: "Review notes", done, due: null });
    assert.equal(Boolean(task.completed_at), done);
  }
  assert.equal((await call("tasks/" + id, "DELETE")).status, 200);
  assert.equal((await call("tasks/" + id, "DELETE")).status, 404);
});

test("concurrent bookings reserve once, then cancellation releases the slot", async (t) => {
  const { call, signup, close } = await launch();
  t.after(close);
  const other = await signup("Sam", "sam@example.com");
  const agenda = await (await call("agenda")).json();
  const data = { room: agenda.rooms[0], at: agenda.slots[0] };
  const responses = await Promise.all([call("bookings", "POST", data), other("bookings", "POST", data)]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  const loser = responses[0].status === 409 ? call : other;
  const winner = loser === call ? other : call;
  const mine = (await (await winner("agenda")).json()).bookings;
  assert.equal(mine.length, 1);
  // The other student sees the slot as taken, without seeing who has it.
  assert.deepEqual((await (await loser("agenda")).json()).taken, [{ room: data.room, at: data.at }]);
  assert.deepEqual((await (await loser("availability")).json()).taken, [{ ...data, mine: false }]);
  assert.equal((await loser("bookings/" + mine[0].id, "DELETE")).status, 404); // can't cancel someone else's
  assert.equal((await winner("bookings/" + mine[0].id, "DELETE")).status, 200);
  assert.equal((await loser("bookings", "POST", data)).status, 201);
});

test("a student can hold at most three upcoming bookings", async (t) => {
  const { call, close } = await launch();
  t.after(close);
  const { slots } = await (await call("agenda")).json();
  for (const at of slots.slice(0, 3)) assert.equal((await call("bookings", "POST", { room: "Studio B", at })).status, 201);
  const fourth = await call("bookings", "POST", { room: "Studio B", at: slots[3] });
  assert.equal(fourth.status, 409);
  assert.match((await fourth.json()).error, /3 upcoming/);
});

test("invalid inputs cannot create tasks or bookings", async (t) => {
  const { call, close } = await launch();
  t.after(close);
  for (const title of ["", null, 123, "a".repeat(121)]) assert.equal((await call("tasks", "POST", { title })).status, 400);
  assert.equal((await call("tasks/1", "PATCH", { done: "yes" })).status, 400);
  assert.equal((await call("bookings", "POST", { room: "Studio A", at: "2020-01-01" })).status, 400);
  assert.equal((await call("bookings", "POST", { room: "Unknown", at: "2026-11-19T14:00:00.000Z" })).status, 400);
});

test("everything except health and sign-in needs a valid session", async (t) => {
  const { raw, as, close } = await launch();
  t.after(close);
  assert.equal((await raw("health")).status, 200);
  for (const [path, method] of [["agenda"], ["stats"], ["availability"], ["tasks", "POST"], ["me"]])
    assert.equal((await raw(path, method, method ? { title: "x" } : undefined)).status, 401, path);
  assert.equal((await as("not-a-real-token")("agenda")).status, 401);
});

test("sign up, log in, log out, and bad passwords", async (t) => {
  const { raw, as, close } = await launch();
  t.after(close);
  assert.equal((await raw("auth/register", "POST", { name: "Avi", email: "AVI@example.com", password: "another-pass" })).status, 409);
  for (const bad of [
    { name: "", email: "a@b.co", password: "long-enough" },
    { name: "Kim", email: "not-an-email", password: "long-enough" },
    { name: "Kim", email: "kim@b.co", password: "short" },
  ])
    assert.equal((await raw("auth/register", "POST", bad)).status, 400);

  assert.equal((await raw("auth/login", "POST", { email: "avi@example.com", password: "wrong-pass" })).status, 401);
  const login = await raw("auth/login", "POST", { email: " Avi@Example.com ", password: "correct-horse" });
  assert.equal(login.status, 200);
  const { token, user } = await login.json();
  assert.deepEqual(user, { id: 1, name: "Avi", email: "avi@example.com" });
  const call = as(token);
  assert.equal((await (await call("me")).json()).user.name, "Avi");
  assert.equal((await call("auth/logout", "POST", {})).status, 200);
  assert.equal((await call("me")).status, 401);
});

test("repeated wrong passwords are slowed down", async (t) => {
  const { raw, close } = await launch();
  t.after(close);
  const attempt = (password) => raw("auth/login", "POST", { email: "avi@example.com", password });
  for (let i = 0; i < 5; i++) assert.equal((await attempt("guess-" + i)).status, 401);
  assert.equal((await attempt("correct-horse")).status, 429);
});

test("sessions expire after 30 days", async (t) => {
  const { call, setNow, close } = await launch();
  t.after(close);
  assert.equal((await call("me")).status, 200);
  setNow(NOW + 31 * 86400000);
  assert.equal((await call("me")).status, 401);
});

test("students only see and change their own tasks", async (t) => {
  const { call, signup, close } = await launch();
  t.after(close);
  const sam = await signup("Sam", "sam@example.com");
  const { id } = await (await call("tasks", "POST", { title: "Avi's essay" })).json();
  assert.deepEqual((await (await sam("agenda")).json()).tasks, []);
  assert.equal((await sam("tasks/" + id, "PATCH", { done: true })).status, 404);
  assert.equal((await sam("tasks/" + id, "DELETE")).status, 404);
  assert.equal((await (await call("agenda")).json()).tasks.length, 1);
});

test("agenda survives a server restart", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "daymark-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "test.sqlite");
  const first = await launch(file);
  try {
    await first.call("tasks", "POST", { title: "Persistent task" });
  } finally {
    await first.close();
  }
  const second = await launch(file, {}, "login"); // same account, same data
  t.after(second.close);
  assert.equal((await (await second.call("agenda")).json()).tasks[0].title, "Persistent task");
});

test("due dates are stored, sorted, edited and cleared", async (t) => {
  const { call, close } = await launch();
  t.after(close);
  const add = async (title, due) => (await (await call("tasks", "POST", { title, due })).json()).id;
  const later = await add("Lab report", "2026-11-25");
  const none = await add("Read chapter 4");
  const soon = await add("Problem set", "2026-11-20");
  let { tasks } = await (await call("agenda")).json();
  assert.deepEqual(tasks.map((t) => [t.id, t.due]), [[soon, "2026-11-20"], [later, "2026-11-25"], [none, null]]);
  assert.equal((await call("tasks/" + none, "PATCH", { due: "2026-11-19" })).status, 200);
  assert.equal((await call("tasks/" + soon, "PATCH", { due: null })).status, 200);
  ({ tasks } = await (await call("agenda")).json());
  assert.deepEqual(tasks.map((t) => t.id), [none, later, soon]);
  assert.equal((await call("tasks/" + later, "PATCH", { done: true })).status, 200);
  ({ tasks } = await (await call("agenda")).json());
  assert.equal(tasks.at(-1).id, later);
});

test("invalid due dates and empty updates are rejected", async (t) => {
  const { call, close } = await launch();
  t.after(close);
  for (const due of ["tomorrow", "2026-02-30", "2026-13-01", 20261120, "1999-01-01"])
    assert.equal((await call("tasks", "POST", { title: "x", due })).status, 400, String(due));
  const { id } = await (await call("tasks", "POST", { title: "x" })).json();
  assert.equal((await call("tasks/" + id, "PATCH", {})).status, 400);
  assert.equal((await call("tasks/" + id, "PATCH", { title: " " })).status, 400);
  assert.equal((await call("tasks/999", "PATCH", { done: true })).status, 404);
});

test("a database from before accounts is upgraded in place", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "daymark-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "old.sqlite");
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE tasks (id INTEGER PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0);
    INSERT INTO tasks(title) VALUES ('Old task');`);
  old.close();
  const { call, close } = await launch(file);
  t.after(close);
  // Rows from before accounts belong to nobody, so a new account starts empty.
  assert.deepEqual((await (await call("agenda")).json()).tasks, []);
  const { id } = await (await call("tasks", "POST", { title: "New task", due: "2026-11-21" })).json();
  assert.equal(id, 2);
});

test("browser origins must be localhost or explicitly allowed", async (t) => {
  const { raw, close } = await launch(":memory:", { allowedOrigins: ["https://avi0790.github.io"] });
  t.after(close);
  const from = (origin) => raw("health", "GET", undefined, { Origin: origin });
  assert.equal((await from("https://evil.example")).status, 403);
  const ok = await from("https://avi0790.github.io");
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://avi0790.github.io");
});

test("stats report on-time completion, weekly totals and room demand", async (t) => {
  const { call, signup, close } = await launch();
  t.after(close);
  const add = async (title, due) => (await (await call("tasks", "POST", { title, due })).json()).id;
  const early = await add("Essay", "2026-11-20");
  const late = await add("Quiz", "2026-11-18");
  await add("Open one", "2026-11-17"); // overdue and open
  await call("tasks/" + early, "PATCH", { done: true });
  await call("tasks/" + late, "PATCH", { done: true });
  const sam = await signup("Sam", "sam@example.com");
  const { slots } = await (await sam("agenda")).json();
  await sam("bookings", "POST", { room: "Quiet Room", at: slots[0] });
  await call("bookings", "POST", { room: "Studio A", at: slots[1] });
  const stats = await (await call("stats")).json();
  assert.deepEqual(stats.tasks, { open: 1, completed: 2, completedWithDue: 2, onTime: 1, late: 1, overdueOpen: 1, onTimeRate: 50 });
  assert.equal(stats.weekly.length, 6);
  assert.equal(stats.weekly.at(-1).week, "2026-11-16");
  assert.equal(stats.weekly.at(-1).completed, 2);
  assert.deepEqual(stats.rooms, [{ room: "Studio A", hours: 1 }, { room: "Studio B", hours: 0 }, { room: "Quiet Room", hours: 1 }]);
  assert.equal(stats.hours.reduce((n, h) => n + h.count, 0), 2);
  // Bookings older than 30 days drop out of room demand.
  const bookings = [{ room: "Studio A", at: "2026-11-19T15:00:00.000Z" }];
  assert.equal(buildStats([], bookings, NOW + 29 * 86400000).bookingsLast30Days, 1);
  assert.equal(buildStats([], bookings, NOW + 31 * 86400000).bookingsLast30Days, 0);
});

test("buildStats handles a brand-new account", () => {
  const stats = buildStats([], [], NOW);
  assert.equal(stats.tasks.onTimeRate, null);
  assert.deepEqual(stats.hours, []);
  assert.ok(stats.weekly.every((w) => w.completed === 0));
});

test("on-time stats use the student's time zone, not UTC", async (t) => {
  const { call, raw, close, setNow } = await launch();
  t.after(close);
  // Due Nov 20. Finished 9 PM Nov 20 in Indianapolis, which is already Nov 21 in UTC.
  const { id } = await (await call("tasks", "POST", { title: "Essay", due: "2026-11-20" })).json();
  setNow(Date.parse("2026-11-21T02:00:00Z"));
  await call("tasks/" + id, "PATCH", { done: true });
  const token = (await (await raw("auth/login", "POST", { email: "avi@example.com", password: "correct-horse" })).json()).token;
  const stats = (zone) =>
    raw("stats", "GET", undefined, { Authorization: "Bearer " + token, ...(zone ? { "X-Time-Zone": zone } : {}) }).then((r) => r.json());
  assert.equal((await stats("America/Indiana/Indianapolis")).tasks.onTime, 1);
  assert.equal((await stats()).tasks.onTime, 0, "without a zone the server falls back to UTC");
  assert.equal((await stats("Not/AZone")).tasks.onTime, 0, "unknown zones fall back to UTC");
});
