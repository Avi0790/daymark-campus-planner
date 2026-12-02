export declare const rooms: string[];
export declare class ClientError extends Error {
  status: number;
  constructor(status: number, message: string);
}
export declare function schedule(now: number): string[];
export declare function cleanTitle(title: unknown): string;
export declare function cleanDue(due: unknown, now: number): string | null;
export declare function sortTasks<T extends { id: number; done: boolean; due: string | null }>(tasks: T[]): T[];
