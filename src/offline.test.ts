import { ApiError, NetworkError } from "./api";
import { applyOps, enqueue, replay, type Op } from "./offline";
import type { Agenda } from "./types";

jest.mock("./storage", () => require("./testStorage"));

const agenda: Agenda = {
  tasks: [
    { id: 1, title: "Essay", done: false, due: "2026-12-10" },
    { id: 2, title: "Lab", done: false, due: null },
  ],
  bookings: [],
  taken: [],
  rooms: [],
  slots: [],
};
const isNet = (e: unknown) => e instanceof NetworkError;

describe("enqueue", () => {
  it("folds edits to an unsent task into its create", () => {
    let q: Op[] = enqueue([], { type: "create", id: -1, title: "Draft", due: null });
    q = enqueue(q, { type: "update", id: -1, patch: { title: "Final draft", due: "2026-12-12" } });
    expect(q).toEqual([{ type: "create", id: -1, title: "Final draft", due: "2026-12-12" }]);
  });

  it("forgets an unsent task that is deleted", () => {
    let q: Op[] = enqueue([], { type: "create", id: -1, title: "Oops", due: null });
    q = enqueue(q, { type: "update", id: -1, patch: { done: true } });
    q = enqueue(q, { type: "delete", id: -1 });
    expect(q).toEqual([]);
  });

  it("merges back-to-back updates to the same task", () => {
    let q: Op[] = enqueue([], { type: "update", id: 1, patch: { done: true } });
    q = enqueue(q, { type: "update", id: 1, patch: { done: false } });
    expect(q).toEqual([{ type: "update", id: 1, patch: { done: false } }]);
  });
});

describe("applyOps", () => {
  it("shows queued changes on top of the server data", () => {
    const view = applyOps(agenda, [
      { type: "create", id: -1, title: "New", due: "2026-12-08" },
      { type: "update", id: 1, patch: { done: true } },
      { type: "delete", id: 2 },
    ]);
    expect(view.tasks.map((t) => [t.id, t.done])).toEqual([
      [-1, false],
      [1, true],
    ]);
    expect(view.tasks[1].completed_at).toBeTruthy();
    expect(agenda.tasks[0].done).toBe(false); // original untouched
  });
});

describe("replay", () => {
  it("sends ops in order and swaps temporary ids for real ones", async () => {
    const calls: string[] = [];
    const send = jest.fn(async (path: string, method: string) => {
      calls.push(`${method} ${path}`);
      return method === "POST" ? { id: 41 } : { ok: true };
    });
    const queue: Op[] = [
      { type: "create", id: -1, title: "A", due: null },
      { type: "update", id: -1, patch: { done: true } },
      { type: "delete", id: 2 },
    ];
    const result = await replay(queue, send, isNet);
    expect(calls).toEqual(["POST /tasks", "PATCH /tasks/41", "DELETE /tasks/2"]);
    expect(result).toEqual({ remaining: [], errors: [], sent: 3 });
  });

  it("stops at a network failure and keeps the rest, with ids already mapped", async () => {
    let n = 0;
    const send = jest.fn(async (_p: string, method: string) => {
      if (++n === 2) throw new NetworkError("offline");
      return method === "POST" ? { id: 7 } : {};
    });
    const result = await replay(
      [
        { type: "create", id: -3, title: "A", due: null },
        { type: "update", id: -3, patch: { done: true } },
      ],
      send,
      isNet,
    );
    expect(result.remaining).toEqual([{ type: "update", id: 7, patch: { done: true } }]);
    expect(result.sent).toBe(1);
  });

  it("drops ops the server rejects and reports them", async () => {
    const send = jest.fn(async (path: string) => {
      if (path === "/tasks") throw new ApiError(400, "Enter a task between 1 and 120 characters.");
      return {};
    });
    const result = await replay(
      [
        { type: "create", id: -1, title: "x".repeat(200), due: null },
        { type: "update", id: -1, patch: { done: true } },
        { type: "update", id: 5, patch: { done: true } },
      ],
      send,
      isNet,
    );
    expect(send).toHaveBeenCalledTimes(2); // the update to the rejected task is skipped
    expect(result.remaining).toEqual([]);
    expect(result.errors[0]).toMatch(/Couldn't sync/);
  });
});
