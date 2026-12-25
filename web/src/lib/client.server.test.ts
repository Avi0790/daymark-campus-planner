// @vitest-environment node
// The web client against the real Node API (api/server.mjs with SQLite), over HTTP.
import { once } from "node:events";
import type { Server } from "node:http";
import { makeApi } from "../../../api/server.mjs";
import { ApiError, execute, httpTransport, setTransport } from "./client";
import { saveSession } from "./session";
import { RegisterMutation, CreateTaskMutation, StatsQuery, TasksQuery } from "./operations";

let server: Server;

beforeAll(async () => {
  server = makeApi(":memory:") as Server;
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as { port: number };
  setTransport(httpTransport(`http://127.0.0.1:${port}`));
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

it("registers, creates a task and reads it back with typed results", async () => {
  const { register } = await execute(RegisterMutation, { input: { name: "Avi", email: "avi@example.com", password: "correct-horse" } });
  saveSession(register);
  const { createTask } = await execute(CreateTaskMutation, { input: { title: "Lab report", due: null } });
  expect(createTask.title).toBe("Lab report");
  const { tasks } = await execute(TasksQuery, { status: "ALL", first: 10 });
  expect(tasks.edges.map((e) => e.node.title)).toEqual(["Lab report"]);
  const { stats } = await execute(StatsQuery, { timeZone: "America/Indiana/Indianapolis" });
  expect(stats.tasks.open).toBe(1);
});

it("turns GraphQL errors into ApiError with the server's code", async () => {
  saveSession(null);
  await expect(execute(TasksQuery, { status: "ALL", first: 10 })).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
});

it("reports a network failure as code NETWORK", async () => {
  setTransport(httpTransport("http://127.0.0.1:9", 2000));
  const error = await execute(TasksQuery, { status: "ALL", first: 1 }).catch((e) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error.code).toBe("NETWORK");
});
