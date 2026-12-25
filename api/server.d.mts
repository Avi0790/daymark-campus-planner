import type { Server } from "node:http";
export declare function hashPassword(password: string): Promise<string>;
export declare function makeApi(
  filename: string,
  clock?: () => number,
  options?: { allowedOrigins?: string[] },
): Server & { db: unknown };
