import type { TypedDocumentString } from "../gql/graphql";
import { loadSession } from "./session";

/** One error from the API, with the machine-readable code from errors[].extensions.code. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type GraphQLBody = {
  data?: unknown;
  errors?: { message: string; extensions?: { code?: string; status?: number } }[];
};

/** Sends a query string and returns the raw GraphQL response body. */
export type Transport = (request: { query: string; variables?: unknown }, token: string | null) => Promise<GraphQLBody>;

export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Talks to a real Daymark API over HTTP. */
export function httpTransport(baseUrl: string, timeoutMs = 10000): Transport {
  return async (request, token) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(baseUrl.replace(/\/$/, "") + "/api/graphql", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/graphql-response+json, application/json",
          "X-Time-Zone": timeZone(),
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(request),
      });
      const body = (await res.json().catch(() => null)) as GraphQLBody | null;
      if (!body) throw new ApiError("The server sent an unexpected response.", "BAD_RESPONSE", res.status);
      return body;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError("Can't reach the Daymark server. Check your connection and try again.", "NETWORK");
    } finally {
      clearTimeout(timer);
    }
  };
}

/** The in-browser demo: loads the real GraphQL engine and service code on first use, as its own chunk. */
export function demoTransport(): Transport {
  return async (request, token) => {
    const { handleDemoRequest } = await import("../demo/server");
    return handleDemoRequest(request, token);
  };
}

let transport: Transport = __DEMO__ ? demoTransport() : httpTransport(import.meta.env.VITE_API_URL ?? "http://localhost:4000");

/** Swaps the transport. Tests use this. */
export function setTransport(next: Transport) {
  transport = next;
}

/** Runs a typed operation. Throws ApiError for the first error, so React Query can show it. */
export async function execute<TResult, TVariables>(
  document: TypedDocumentString<TResult, TVariables>,
  ...[variables]: TVariables extends Record<string, never> ? [] : [TVariables]
): Promise<TResult> {
  const body = await transport({ query: document.toString(), variables }, loadSession()?.token ?? null);
  const first = body.errors?.[0];
  if (first) throw new ApiError(first.message, first.extensions?.code ?? "UNKNOWN", first.extensions?.status);
  return body.data as TResult;
}
