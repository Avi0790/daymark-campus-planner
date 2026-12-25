export declare const rooms: string[];
export declare class ClientError extends Error {
  status: number;
  constructor(status: number, message: string);
}
export declare function schedule(now: number): string[];
export declare function cleanTitle(title: unknown): string;
export declare function cleanDue(due: unknown, now: number): string | null;
export declare function sortTasks<T extends { id: number; done: boolean; due: string | null }>(tasks: T[]): T[];
export declare const MAX_UPCOMING_BOOKINGS: number;
export declare function cleanName(name: unknown): string;
export declare function cleanEmail(email: unknown): string;
export declare function checkPassword(password: unknown): string;
export type Stats = {
  tasks: {
    open: number;
    completed: number;
    completedWithDue: number;
    onTime: number;
    late: number;
    overdueOpen: number;
    onTimeRate: number | null;
  };
  weekly: { week: string; completed: number }[];
  rooms: { room: string; hours: number }[];
  hours: { hour: number; count: number }[];
  bookingsLast30Days: number;
};
export declare function buildStats(
  tasks: { done: boolean; due: string | null; completed_at: string | null }[],
  bookings: { room: string; at: string }[],
  now: number,
  timeZone?: string,
): Stats;
export declare function cleanTimeZone(value: unknown): string;
export declare function dateIn(instant: string | number, timeZone?: string): string;
