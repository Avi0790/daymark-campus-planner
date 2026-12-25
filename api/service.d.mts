import type { Stats } from "./rules.mjs";

export interface TaskRow {
  id: number;
  title: string;
  done: boolean;
  due: string | null;
  completed_at: string | null;
}
export interface BookingRow {
  id: number;
  room: string;
  at: string;
  user_id: number | null;
}

/** Storage the service runs on. api/repo-sqlite.mjs is the server's; web/src/demo has an in-memory one. */
export interface Repo {
  tasksOf(userId: number): TaskRow[];
  insertTask(input: { title: string; due: string | null; userId: number }): number;
  updateTask(id: number, userId: number, columns: Partial<Pick<TaskRow, "done" | "completed_at" | "title" | "due">>): number;
  deleteTask(id: number, userId: number): number;
  upcomingBookings(afterIso: string): BookingRow[];
  countUpcomingFor(userId: number, afterIso: string): number;
  insertBooking(input: { room: string; at: string; userId: number }): number | null;
  deleteBooking(id: number, userId: number): number;
  ownedBookings(): { room: string; at: string }[];
}

export declare const NOT_FOUND: string;
export type Service = ReturnType<typeof createService>;
export declare function createService(options: { repo: Repo; clock?: () => number }): {
  rooms: string[];
  maxBookings: number;
  now: () => number;
  tasks(userId: number): TaskRow[];
  task(userId: number, id: number | string): TaskRow | null;
  createTask(userId: number, input: { title?: unknown; due?: unknown }): number;
  updateTask(userId: number, id: number | string, patch: Record<string, unknown>): void;
  deleteTask(userId: number, id: number | string): void;
  slots(): string[];
  upcoming(): BookingRow[];
  stats(userId: number, timeZone?: string): Stats;
  createBooking(userId: number, input: { room?: unknown; at?: unknown }): number;
  cancelBooking(userId: number, id: number | string): void;
};
