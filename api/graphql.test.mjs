import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { printSchema } from "graphql";
import { makeApi } from "./server.mjs";
import { schema } from "./graphql/schema.mjs";
import { createLoader } from "./graphql/loader.mjs";
import { LIMITS } from "./graphql/run.mjs";

const NOW = Date.parse("2026-11-19T12:15:00Z");
const FIRST_SLOT = "2026-11-19T14:00:00.000Z";

const SIGN_UP = `mutation ($input: RegisterInput!) { register(input: $input) { token user { id name email } } }`;

/** Starts a server and returns a GraphQL client for one new student. */
async function launch() {
  let now = NOW;
  const server = makeApi(":memory:", () => now);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/graphql";

  async function post(query, variables, token, extra = {}) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...extra.headers,
      },
      body: extra.body ?? JSON.stringify({ query, variables }),
    });
    return { status: res.status, type: res.headers.get("content-type"), ...(await res.json()) };
  }
  async function signup(name = "Avi", email = "avi@example.com") {
    const { data, errors } = await post(SIGN_UP, { input: { name, email, password: "correct-horse" } });
    assert.equal(errors, undefined);
    const token = data.register.token;
    return (query, variables) => post(query, variables, token);
  }
  const gql = await signup();
  const close = () => new Promise((resolve) => server.close(resolve));
  return { url, post, gql, signup, close, setNow: (t) => (now = t) };
}

const codes = (result) => result.errors?.map((e) => e.extensions.code);

test("the committed schema.graphql matches the schema the server runs", async () => {
  const file = await readFile(new URL("./graphql/schema.graphql", import.meta.url), "utf8");
  assert.equal(file.trim(), printSchema(schema).trim(), "Run `npm run schema` to refresh api/graphql/schema.graphql");
});

test("register returns a session that works for me", async (t) => {
  const { gql, close } = await launch();
  t.after(close);
  const result = await gql("{ me { name email } }");
  assert.equal(result.status, 200);
  assert.match(result.type, /application\/graphql-response\+json/);
  assert.deepEqual(result.data, { me: { name: "Avi", email: "avi@example.com" } });
});

test("signed-out requests get UNAUTHENTICATED with null data", async (t) => {
  const { post, close } = await launch();
  t.after(close);
  const result = await post("{ me { name } }");
  assert.equal(result.status, 200);
  assert.deepEqual(codes(result), ["UNAUTHENTICATED"]);
  assert.equal(result.data, null);
});

test("tasks: create, update, complete, page through and delete", async (t) => {
  const { gql, close } = await launch();
  t.after(close);
  const create = `mutation ($input: CreateTaskInput!) { createTask(input: $input) { id title done due } }`;
  const ids = [];
  for (const [title, due] of [["Essay", "2026-11-25"], ["Lab report", "2026-11-21"], ["Read ch. 4", null]]) {
    const { data } = await gql(create, { input: { title: "  " + title + "  ", due } });
    assert.equal(data.createTask.title, title);
    ids.push(data.createTask.id);
  }

  const done = await gql(`mutation ($id: ID!) { updateTask(id: $id, input: { done: true }) { done completedAt } }`, {
    id: ids[2],
  });
  assert.equal(done.data.updateTask.done, true);
  assert.equal(done.data.updateTask.completedAt, new Date(NOW).toISOString());

  const page = `query ($after: String) { tasks(first: 1, after: $after, status: OPEN) {
    totalCount pageInfo { hasNextPage endCursor } edges { node { title } } } }`;
  const first = (await gql(page)).data.tasks;
  assert.equal(first.totalCount, 2);
  assert.deepEqual(first.edges.map((e) => e.node.title), ["Lab report"]);
  assert.equal(first.pageInfo.hasNextPage, true);
  const second = (await gql(page, { after: first.pageInfo.endCursor })).data.tasks;
  assert.deepEqual(second.edges.map((e) => e.node.title), ["Essay"]);
  assert.equal(second.pageInfo.hasNextPage, false);

  const doneOnly = await gql(`{ tasks(status: DONE) { edges { node { title } } } }`);
  assert.deepEqual(doneOnly.data.tasks.edges.map((e) => e.node.title), ["Read ch. 4"]);

  const removed = await gql(`mutation ($id: ID!) { deleteTask(id: $id) }`, { id: ids[0] });
  assert.equal(removed.data.deleteTask, ids[0]);
  const again = await gql(`mutation ($id: ID!) { deleteTask(id: $id) }`, { id: ids[0] });
  assert.deepEqual(codes(again), ["NOT_FOUND"]);
});

test("bad input comes back as BAD_USER_INPUT with the same message REST uses", async (t) => {
  const { gql, close } = await launch();
  t.after(close);
  const blank = await gql(`mutation { createTask(input: { title: "   " }) { id } }`);
  assert.deepEqual(codes(blank), ["BAD_USER_INPUT"]);
  assert.equal(blank.errors[0].extensions.status, 400);
  const nothing = await gql(`mutation { updateTask(id: 1, input: {}) { id } }`);
  assert.deepEqual(codes(nothing), ["BAD_USER_INPUT"]);
  const cursor = await gql(`{ tasks(after: "not-a-cursor") { totalCount } }`);
  assert.deepEqual(codes(cursor), ["BAD_USER_INPUT"]);
});

test("rooms show each slot as OPEN, MINE or TAKEN without naming other students", async (t) => {
  const { gql, signup, close } = await launch();
  t.after(close);
  const sam = await signup("Sam", "sam@example.com");
  const book = `mutation ($input: BookRoomInput!) { bookRoom(input: $input) { id room at } }`;
  await gql(book, { input: { room: "Studio A", at: FIRST_SLOT } });
  await sam(book, { input: { room: "Studio B", at: FIRST_SLOT } });

  const { data } = await gql(`{ rooms { name slots { at status } } }`);
  const status = (room) => data.rooms.find((r) => r.name === room).slots.find((s) => s.at === FIRST_SLOT).status;
  assert.deepEqual(data.rooms.map((r) => r.name), ["Studio A", "Studio B", "Quiet Room"]);
  assert.equal(status("Studio A"), "MINE");
  assert.equal(status("Studio B"), "TAKEN");
  assert.equal(status("Quiet Room"), "OPEN");
  assert.ok(data.rooms[0].slots.length > 20);
});

test("two students racing for one slot: one wins, the other gets CONFLICT", async (t) => {
  const { gql, signup, close } = await launch();
  t.after(close);
  const sam = await signup("Sam", "sam@example.com");
  const book = `mutation ($input: BookRoomInput!) { bookRoom(input: $input) { id } }`;
  const input = { input: { room: "Quiet Room", at: FIRST_SLOT } };
  const results = await Promise.all([gql(book, input), sam(book, input)]);
  assert.equal(results.filter((r) => r.data?.bookRoom).length, 1);
  assert.deepEqual(results.flatMap(codes).filter(Boolean), ["CONFLICT"]);
});

test("the booking limit and cancellation work through GraphQL", async (t) => {
  const { gql, close } = await launch();
  t.after(close);
  const { data } = await gql(`{ bookingLimit rooms { slots { at } } }`);
  const slots = data.rooms[0].slots.map((s) => s.at);
  const book = `mutation ($at: DateTime!) { bookRoom(input: { room: "Studio A", at: $at }) { id } }`;
  const ids = [];
  for (const at of slots.slice(0, data.bookingLimit)) ids.push((await gql(book, { at })).data.bookRoom.id);
  const over = await gql(book, { at: slots[data.bookingLimit] });
  assert.deepEqual(codes(over), ["CONFLICT"]);
  assert.match(over.errors[0].message, /Cancel one/);

  await gql(`mutation ($id: ID!) { cancelBooking(id: $id) }`, { id: ids[0] });
  const mine = await gql(`{ myBookings { id } }`);
  assert.deepEqual(mine.data.myBookings.map((b) => b.id), ids.slice(1));
});

test("students cannot read or change each other's tasks", async (t) => {
  const { gql, signup, close } = await launch();
  t.after(close);
  const sam = await signup("Sam", "sam@example.com");
  const { data } = await gql(`mutation { createTask(input: { title: "Private" }) { id } }`);
  const id = data.createTask.id;
  assert.equal((await sam(`query ($id: ID!) { task(id: $id) { title } }`, { id })).data.task, null);
  const edit = await sam(`mutation ($id: ID!) { updateTask(id: $id, input: { title: "Mine now" }) { id } }`, { id });
  assert.deepEqual(codes(edit), ["NOT_FOUND"]);
});

test("stats match the shape the REST endpoint returns", async (t) => {
  const { gql, close } = await launch();
  t.after(close);
  const { data } = await gql(`{ stats { tasks { open completed onTimeRate } weekly { week completed }
    rooms { room hours } hours { hour count } bookingsLast30Days } }`);
  assert.deepEqual(data.stats.tasks, { open: 0, completed: 0, onTimeRate: null });
  assert.equal(data.stats.weekly.length, 6);
  assert.equal(data.stats.rooms.length, 3);
});

test("login, logout and the wrong-password limit", async (t) => {
  const { post, close } = await launch();
  t.after(close);
  const login = `mutation ($p: String!) { login(input: { email: "avi@example.com", password: $p }) { token } }`;
  const ok = await post(login, { p: "correct-horse" });
  const token = ok.data.login.token;
  assert.equal((await post("{ me { name } }", null, token)).data.me.name, "Avi");
  assert.equal((await post("mutation { logout }", null, token)).data.logout, true);
  assert.deepEqual(codes(await post("{ me { name } }", null, token)), ["UNAUTHENTICATED"]);

  for (let i = 0; i < 5; i++) assert.deepEqual(codes(await post(login, { p: "wrong" })), ["UNAUTHENTICATED"]);
  assert.deepEqual(codes(await post(login, { p: "correct-horse" })), ["RATE_LIMITED"]);
});

test("queries that are too deep, too wide or too long are refused before they run", async (t) => {
  const { gql, close } = await launch();
  t.after(close);
  const deep = await gql(`query { me { ...A } } fragment A on User { id ...B } fragment B on User { id }`);
  assert.equal(deep.status, 200, "fragments are followed, and this one is shallow");

  const aliases = Array.from({ length: LIMITS.aliases + 1 }, (_, i) => `a${i}: bookingLimit`).join(" ");
  const wide = await gql(`{ ${aliases} }`);
  assert.equal(wide.status, 400);
  assert.ok(wide.errors.some((e) => /aliases/.test(e.message)));

  const long = await gql(`{ ${"a ".repeat(LIMITS.tokens)} }`);
  assert.equal(long.status, 400);
  assert.deepEqual(codes(long), ["GRAPHQL_PARSE_FAILED"]);

  const tooDeep = await gql(`{ __schema { types { fields { type { ofType { ofType { ofType { ofType { name } } } } } } } } }`);
  assert.equal(tooDeep.status, 400);
  assert.ok(tooDeep.errors.some((e) => /levels deep/.test(e.message)));

  const unknown = await gql(`{ password }`);
  assert.equal(unknown.status, 400);
  assert.deepEqual(codes(unknown), ["GRAPHQL_VALIDATION_FAILED"]);
});

test("GET runs queries, refuses mutations, and serves GraphiQL to browsers", async (t) => {
  const { url, close } = await launch();
  t.after(close);
  const query = await fetch(url + "?query=" + encodeURIComponent("{ __typename }"));
  assert.deepEqual((await query.json()).data, { __typename: "Query" });
  const mutation = await fetch(url + "?query=" + encodeURIComponent("mutation { logout }"));
  assert.equal(mutation.status, 405);
  const page = await fetch(url, { headers: { Accept: "text/html" } });
  assert.match(await page.text(), /GraphiQL/);
});

test("malformed requests are rejected with clear errors", async (t) => {
  const { post, close } = await launch();
  t.after(close);
  assert.equal((await post(null, null, null, { body: "[1]" })).status, 400);
  assert.equal((await post("", null)).status, 400);
  assert.equal((await post("{ __typename }", null, null, { body: JSON.stringify({ query: "x".repeat(20000) }) })).status, 413);
  const wrongType = await post("{ __typename }", null, null, { headers: { "Content-Type": "text/plain" } });
  assert.equal(wrongType.status, 415);
});

test("the loader batches keys asked for in the same tick and caches them", async () => {
  const calls = [];
  const loader = createLoader(async (keys) => {
    calls.push(keys);
    return keys.map((k) => k * 2);
  });
  assert.deepEqual(await Promise.all([loader.load(1), loader.load(2), loader.load(1)]), [2, 4, 2]);
  assert.deepEqual(await loader.load(2), 4);
  assert.deepEqual(calls, [[1, 2]]);
});

test("runGraphQL works without HTTP, and three rooms read bookings once", async () => {
  const { runGraphQL } = await import("./graphql/run.mjs");
  const { createLoaders } = await import("./graphql/resolvers.mjs");
  const { createService } = await import("./service.mjs");
  let reads = 0;
  const repo = {
    upcomingBookings: () => (reads++, [{ id: 1, room: "Studio A", at: FIRST_SLOT, user_id: 2 }]),
    tasksOf: () => [],
  };
  const service = createService({ repo, clock: () => NOW });
  const user = { id: 1 };
  const context = { service, auth: null, user, loaders: createLoaders(service, user.id) };
  const { status, body } = await runGraphQL({ query: "{ rooms { name slots { status } } }" }, context);
  assert.equal(status, 200);
  assert.equal(reads, 1);
  assert.equal(body.data.rooms[0].slots[0].status, "TAKEN");
});

test("the Docker image installs the same graphql version the tests use", async () => {
  const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
  const [root, api] = await Promise.all([read("../package.json"), read("./package.json")]);
  assert.equal(api.dependencies.graphql, root.dependencies.graphql);
});

test("stats(timeZone:) decides which day a late-evening completion counts on", async (t) => {
  const { gql, setNow, close } = await launch();
  t.after(close);
  const { data } = await gql(`mutation { createTask(input: { title: "Essay", due: "2026-11-20" }) { id } }`);
  setNow(Date.parse("2026-11-21T02:00:00Z"));
  await gql(`mutation ($id: ID!) { updateTask(id: $id, input: { done: true }) { id } }`, { id: data.createTask.id });
  const onTime = async (zone) => (await gql(`query ($z: String) { stats(timeZone: $z) { tasks { onTime late } } }`, { z: zone })).data.stats.tasks;
  assert.deepEqual(await onTime("America/Indiana/Indianapolis"), { onTime: 1, late: 0 });
  assert.deepEqual(await onTime("UTC"), { onTime: 0, late: 1 });
});
