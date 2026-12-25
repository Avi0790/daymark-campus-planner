import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { ClientError } from "./rules.mjs";
import { bearer, createAuth, publicUser } from "./auth.mjs";
import { createService } from "./service.mjs";
import { sqliteRepo } from "./repo-sqlite.mjs";
import { createLoaders } from "./graphql/resolvers.mjs";
import { runGraphQL } from "./graphql/run.mjs";
import { graphiqlPage } from "./graphql/graphiql.mjs";

export { hashPassword } from "./auth.mjs";

const REST_BODY_LIMIT = 4096;
const GRAPHQL_BODY_LIMIT = 16384;

async function readJson(req, limit) {
  const parts = [];
  let bytes = 0;
  for await (const part of req) {
    bytes += part.length;
    if (bytes > limit) throw new ClientError(413, "Request too large.");
    parts.push(part);
  }
  try {
    const value = JSON.parse(Buffer.concat(parts).toString());
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
  } catch {}
  throw new ClientError(400, "Expected a JSON object.");
}

const body = (req) => readJson(req, REST_BODY_LIMIT);

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS bookings (id INTEGER PRIMARY KEY, room TEXT NOT NULL, at TEXT NOT NULL, UNIQUE(room, at));`);
  // Older databases get the newer columns. Rows from before accounts existed have no owner and stay hidden.
  const add = (table, column, type) => {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column))
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  };
  add("tasks", "due", "TEXT");
  add("tasks", "user_id", "INTEGER");
  add("tasks", "completed_at", "TEXT");
  add("bookings", "user_id", "INTEGER");
  db.exec(`CREATE INDEX IF NOT EXISTS tasks_user ON tasks(user_id);
    CREATE INDEX IF NOT EXISTS bookings_user ON bookings(user_id);`);
}

/**
 * Builds the HTTP server.
 * options.allowedOrigins: extra browser origins allowed to call the API (localhost is always allowed).
 */
export function makeApi(filename, clock = Date.now, options = {}) {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA foreign_keys = ON");
  migrate(db);
  const allowed = new Set(options.allowedOrigins ?? []);
  const auth = createAuth(db, clock);
  const service = createService({ repo: sqliteRepo(db), clock });

  async function graphql(req, res, send) {
    const accept = req.headers.accept ?? "";
    if (req.method === "GET" && accept.includes("text/html") && !req.url.includes("query=")) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(graphiqlPage());
    }
    let request;
    if (req.method === "POST") {
      if (!(req.headers["content-type"] ?? "").includes("application/json"))
        throw new ClientError(415, "Send GraphQL requests as application/json.");
      request = await readJson(req, GRAPHQL_BODY_LIMIT);
    } else if (req.method === "GET") {
      const params = new URL(req.url, "http://local").searchParams;
      let variables;
      try {
        variables = params.has("variables") ? JSON.parse(params.get("variables")) : undefined;
      } catch {
        throw new ClientError(400, "variables must be JSON.");
      }
      request = { query: params.get("query"), variables, operationName: params.get("operationName") ?? undefined };
    } else {
      res.setHeader("Allow", "GET, POST");
      throw new ClientError(405, "Use GET or POST.");
    }
    const token = bearer(req.headers.authorization);
    const user = auth.userForToken(token);
    const context = {
      service,
      auth,
      user,
      token,
      timeZone: req.headers["x-time-zone"],
      loaders: createLoaders(service, user?.id),
    };
    const { status, body: result } = await runGraphQL(request, context, { method: req.method });
    // Auth failures stay HTTP 200 with errors[].extensions.code, as GraphQL clients expect.
    send(status, result, "application/graphql-response+json; charset=utf-8");
  }

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin) {
      if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) && !allowed.has(origin)) {
        res.writeHead(403);
        return res.end();
      }
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Time-Zone");
      if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
      }
    }
    const route = (req.url ?? "").split("?")[0];
    const method = req.method;
    function send(status, data, type = "application/json") {
      res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
      res.end(JSON.stringify(data));
    }
    try {
      if (method === "GET" && route === "/api/health") return send(200, { ok: true });
      if (route === "/api/graphql") return await graphql(req, res, send);

      // Accounts
      if (method === "POST" && route === "/api/auth/register") return send(201, await auth.register(await body(req)));
      if (method === "POST" && route === "/api/auth/login") return send(200, await auth.login(await body(req)));

      const token = bearer(req.headers.authorization);
      const user = auth.userForToken(token);
      if (!user) throw new ClientError(401, "Please log in.");

      if (method === "POST" && route === "/api/auth/logout") {
        auth.logout(token);
        return send(200, { ok: true });
      }
      if (method === "GET" && route === "/api/me") return send(200, { user: publicUser(user) });
      if (method === "GET" && route === "/api/agenda") return send(200, { user: publicUser(user), ...service.agenda(user) });
      // Cheap call the Book screen polls so slots other people take disappear within seconds.
      if (method === "GET" && route === "/api/availability") return send(200, { taken: service.availability(user.id) });
      if (method === "GET" && route === "/api/stats") return send(200, service.stats(user.id, req.headers["x-time-zone"]));
      if (method === "POST" && route === "/api/tasks") return send(201, { id: service.createTask(user.id, await body(req)) });
      if (method === "POST" && route === "/api/bookings")
        return send(201, { id: service.createBooking(user.id, await body(req)) });

      const match = /^\/api\/(tasks|bookings)\/(\d+)$/.exec(route);
      if (match) {
        const [, kind, id] = match;
        if (method === "PATCH" && kind === "tasks") {
          service.updateTask(user.id, id, await body(req));
          return send(200, { ok: true });
        }
        if (method === "DELETE") {
          if (kind === "tasks") service.deleteTask(user.id, id);
          else service.cancelBooking(user.id, id);
          return send(200, { ok: true });
        }
      }
      throw new ClientError(404, "Item or endpoint not found.");
    } catch (e) {
      if (!(e instanceof ClientError)) console.error(e);
      send(e.status ?? 500, e instanceof ClientError ? { error: e.message } : { error: "Server error." });
    }
  });
  server.on("close", () => db.close());
  server.db = db; // used by start.mjs to seed the demo account
  return server;
}
