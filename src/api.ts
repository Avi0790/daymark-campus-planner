import { demoRequest } from "./demoApi";

export const base = (process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
/** True in the GitHub Pages build and standalone APK: the app talks to an on-device copy of the API. */
export const demo = process.env.EXPO_PUBLIC_DEMO === "1";

/** The server answered with an error (bad input, conflict, not logged in...). */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
/** The server couldn't be reached at all. */
export class NetworkError extends Error {}

let token: string | null = null;
let onUnauthorized: () => void = () => {};
export function setToken(value: string | null) {
  token = value;
}
export function whenUnauthorized(handler: () => void) {
  onUnauthorized = handler;
}

export async function request<T = any>(path: string, method = "GET", body?: object): Promise<T> {
  let status: number, data: any;
  if (demo) {
    try {
      return (await demoRequest(path, method, body, token)) as T;
    } catch (e: any) {
      if (!e?.status) throw e;
      status = e.status;
      data = { error: e.message };
    }
  } else {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(base + "/api" + path, {
        method,
        signal: controller.signal,
        headers: {
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: "Bearer " + token } : {}),
          // Lets the server count a task finished late in the evening on the student's own calendar day.
          "X-Time-Zone": Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new NetworkError("Can't reach the Daymark server.");
    } finally {
      clearTimeout(timer);
    }
    status = res.status;
    data = await res.json().catch(() => ({}));
    if (res.ok) return data as T;
  }
  if (status === 401 && !path.startsWith("/auth/")) onUnauthorized();
  throw new ApiError(status, data?.error || "Request failed.");
}
