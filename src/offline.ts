// Task edits made without a connection. They are applied to the screen right away, saved on the
// device, and sent to the server in order once it can be reached. Bookings are not queued: a room
// can only be promised by the server.
import { sortTasks } from "../api/rules.mjs";
import type { Agenda, Task } from "./types";

export type TaskPatch = { done?: boolean; title?: string; due?: string | null };
export type Op =
  | { type: "create"; id: number; title: string; due: string | null } // id < 0 until the server assigns one
  | { type: "update"; id: number; patch: TaskPatch }
  | { type: "delete"; id: number };

/** Adds an op to the queue, folding it into earlier ops where that keeps the queue short. */
export function enqueue(queue: Op[], op: Op): Op[] {
  if (op.type === "delete" && op.id < 0) {
    // Deleting a task that was never sent: forget it entirely.
    return queue.filter((q) => q.id !== op.id);
  }
  if (op.type === "update") {
    const createIndex = queue.findIndex((q) => q.type === "create" && q.id === op.id);
    if (createIndex >= 0 && !("done" in op.patch)) {
      const create = queue[createIndex] as Extract<Op, { type: "create" }>;
      const merged = { ...create, ...("title" in op.patch ? { title: op.patch.title! } : {}), ...("due" in op.patch ? { due: op.patch.due ?? null } : {}) };
      return queue.map((q, i) => (i === createIndex ? merged : q));
    }
    const last = queue[queue.length - 1];
    if (last?.type === "update" && last.id === op.id) return [...queue.slice(0, -1), { ...last, patch: { ...last.patch, ...op.patch } }];
  }
  return [...queue, op];
}

/** The agenda as the user should see it: server data plus edits still waiting to be sent. */
export function applyOps(agenda: Agenda, queue: Op[]): Agenda {
  let tasks: Task[] = agenda.tasks.map((t) => ({ ...t }));
  for (const op of queue) {
    if (op.type === "create") tasks.push({ id: op.id, title: op.title, due: op.due, done: false, completed_at: null });
    else if (op.type === "delete") tasks = tasks.filter((t) => t.id !== op.id);
    else
      tasks = tasks.map((t) =>
        t.id === op.id
          ? { ...t, ...op.patch, ...("done" in op.patch ? { completed_at: op.patch.done ? new Date().toISOString() : null } : {}) }
          : t,
      );
  }
  return { ...agenda, tasks: sortTasks(tasks) };
}

export type Sender = (path: string, method: string, body?: object) => Promise<any>;
export type ReplayResult = { remaining: Op[]; errors: string[]; sent: number };

/**
 * Sends queued ops in order. Stops at the first network failure and returns what is left.
 * An op the server rejects (task deleted elsewhere, invalid title) is dropped and reported.
 */
export async function replay(queue: Op[], send: Sender, isNetworkError: (e: unknown) => boolean): Promise<ReplayResult> {
  const ids = new Map<number, number>();
  const real = (id: number) => ids.get(id) ?? id;
  const errors: string[] = [];
  let sent = 0;
  for (let i = 0; i < queue.length; i++) {
    const op = queue[i];
    try {
      if (op.type === "create") {
        const { id } = await send("/tasks", "POST", { title: op.title, due: op.due });
        ids.set(op.id, id);
      } else if (op.id < 0 && !ids.has(op.id)) {
        continue; // its create was rejected, so there is nothing to change
      } else if (op.type === "update") await send("/tasks/" + real(op.id), "PATCH", op.patch);
      else await send("/tasks/" + real(op.id), "DELETE");
      sent++;
    } catch (e) {
      if (isNetworkError(e)) {
        const remaining = queue.slice(i).map((q) => ({ ...q, id: real(q.id) }));
        return { remaining, errors, sent };
      }
      const what = op.type === "create" ? `"${op.title}"` : "a task";
      errors.push(`Couldn't sync ${what}: ${(e as Error).message}`);
    }
  }
  return { remaining: [], errors, sent };
}
