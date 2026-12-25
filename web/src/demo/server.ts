// The demo "server": the real GraphQL schema, resolvers and service from api/, running in the browser
// over memoryRepo. Accounts and sessions are simplified (no password hashing); everything else, including
// validation, ownership checks, the booking limit and error codes, is the production code path.
import { ClientError, checkPassword, cleanEmail, cleanName } from "../../../api/rules.mjs";
import { createService } from "../../../api/service.mjs";
import { createLoaders } from "../../../api/graphql/resolvers.mjs";
import { runGraphQL, type GraphQLBody } from "../../../api/graphql/run.mjs";
import { memoryRepo, type DemoState } from "./memoryRepo";
import { seedState } from "./seed";

const KEY = "daymark.web.demo.v1";
let state: DemoState | null = null;

function load(): DemoState {
  if (state) return state;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return (state = JSON.parse(saved) as DemoState);
  } catch {}
  return (state = seedState());
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
}

/** Puts the demo back to its starting data. */
export function resetDemo(now = Date.now()) {
  state = seedState(now);
  save();
}

const newToken = () => {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
};

function demoAuth(db: DemoState) {
  const start = (userId: number) => {
    const token = newToken();
    db.sessions[token] = userId;
    return token;
  };
  const view = ({ id, name, email }: DemoState["users"][number]) => ({ id, name, email });
  return {
    async register(input: { name?: unknown; email?: unknown; password?: unknown } = {}) {
      const name = cleanName(input.name);
      const email = cleanEmail(input.email);
      const password = checkPassword(input.password);
      if (db.users.some((u) => u.email === email))
        throw new ClientError(409, "An account with that email already exists. Log in instead.");
      const user = { id: db.nextId++, name, email, password };
      db.users.push(user);
      return { token: start(user.id), user: view(user) };
    },
    async login(input: { email?: unknown; password?: unknown } = {}) {
      const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
      const user = db.users.find((u) => u.email === email && u.password === input.password);
      if (!user) throw new ClientError(401, "Email or password is incorrect.");
      return { token: start(user.id), user: view(user) };
    },
    logout(token: string) {
      delete db.sessions[token];
    },
  };
}

export async function handleDemoRequest(
  request: { query: string; variables?: unknown },
  token: string | null,
  clock: () => number = Date.now,
): Promise<GraphQLBody> {
  const db = load();
  const service = createService({ repo: memoryRepo(db), clock });
  const userId = token ? db.sessions[token] : undefined;
  const user = db.users.find((u) => u.id === userId) ?? null;
  const context = {
    service,
    auth: demoAuth(db),
    user,
    token,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    loaders: createLoaders(service, user?.id),
  };
  const { body } = await runGraphQL(request as { query: string; variables?: Record<string, unknown> }, context);
  save();
  return body;
}
