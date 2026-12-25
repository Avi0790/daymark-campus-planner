// Resolvers for schema.mjs. They only translate between GraphQL and the service: every rule
// (validation, ownership, the booking limit) lives in service.mjs, which the REST API uses too.
//
// Context (built per request by http.mjs, or by the web app's in-browser demo):
//   service  createService(...) bound to this request's clock and storage
//   auth     register/login/logout, or null where accounts are not available
//   user     the signed-in student, or null
//   token    the raw session token, for logout
//   loaders  per-request batch loaders (see createLoaders)
import { ClientError } from "../rules.mjs";
import { createLoader } from "./loader.mjs";

const MAX_PAGE = 100;

function requireUser(ctx) {
  if (!ctx.user) throw new ClientError(401, "Please log in.");
  return ctx.user;
}

const toTask = (t) => t && { ...t, id: String(t.id) };
const toBooking = (b) => ({ id: String(b.id), room: b.room, at: b.at });

const encodeCursor = (id) => btoa(`task:${id}`).replace(/=+$/, "");
function decodeCursor(cursor) {
  let text = "";
  try {
    text = atob(cursor);
  } catch {}
  const match = /^task:(\d+)$/.exec(text);
  if (!match) throw new ClientError(400, "That page cursor is not valid.");
  return Number(match[1]);
}

/** Loaders that batch work across fields resolved in the same request. */
export function createLoaders(service, userId) {
  return {
    // Every Room.slots field needs the upcoming bookings. Loading them by room through one loader
    // means a query asking for all three rooms reads the bookings table once, not three times.
    bookingsByRoom: createLoader((roomNames) => {
      const all = service.upcoming();
      return roomNames.map((room) => all.filter((b) => b.room === room));
    }),
    userId,
  };
}

export const resolvers = {
  Query: {
    me: (_, __, ctx) => {
      const { id, name, email } = requireUser(ctx);
      return { id: String(id), name, email };
    },
    tasks(_, { status, first, after }, ctx) {
      const user = requireUser(ctx);
      const size = Math.max(1, Math.min(first ?? 50, MAX_PAGE));
      let list = ctx.service.tasks(user.id);
      if (status === "OPEN") list = list.filter((t) => !t.done);
      if (status === "DONE") list = list.filter((t) => t.done);
      let start = 0;
      if (after) {
        const id = decodeCursor(after);
        const index = list.findIndex((t) => t.id === id);
        if (index < 0) throw new ClientError(400, "That page cursor is not valid.");
        start = index + 1;
      }
      const page = list.slice(start, start + size);
      return {
        edges: page.map((t) => ({ cursor: encodeCursor(t.id), node: toTask(t) })),
        pageInfo: {
          hasNextPage: start + size < list.length,
          endCursor: page.length ? encodeCursor(page[page.length - 1].id) : null,
        },
        totalCount: list.length,
      };
    },
    task: (_, { id }, ctx) => toTask(ctx.service.task(requireUser(ctx).id, id)),
    rooms(_, __, ctx) {
      requireUser(ctx);
      return ctx.service.rooms.map((name) => ({ name }));
    },
    myBookings: (_, __, ctx) => ctx.service.myBookings(requireUser(ctx).id).map(toBooking),
    bookingLimit(_, __, ctx) {
      requireUser(ctx);
      return ctx.service.maxBookings;
    },
    stats: (_, { timeZone }, ctx) => ctx.service.stats(requireUser(ctx).id, timeZone ?? ctx.timeZone),
  },

  Mutation: {
    register(_, { input }, ctx) {
      if (!ctx.auth) throw new ClientError(403, "Accounts are not available here.");
      return ctx.auth.register(input).then(({ token, user }) => ({ token, user: { ...user, id: String(user.id) } }));
    },
    login(_, { input }, ctx) {
      if (!ctx.auth) throw new ClientError(403, "Accounts are not available here.");
      return ctx.auth.login(input).then(({ token, user }) => ({ token, user: { ...user, id: String(user.id) } }));
    },
    logout(_, __, ctx) {
      requireUser(ctx);
      ctx.auth?.logout(ctx.token);
      return true;
    },
    createTask(_, { input }, ctx) {
      const user = requireUser(ctx);
      const id = ctx.service.createTask(user.id, input);
      return toTask(ctx.service.task(user.id, id));
    },
    updateTask(_, { id, input }, ctx) {
      const user = requireUser(ctx);
      ctx.service.updateTask(user.id, id, input);
      return toTask(ctx.service.task(user.id, id));
    },
    deleteTask(_, { id }, ctx) {
      ctx.service.deleteTask(requireUser(ctx).id, id);
      return String(id);
    },
    bookRoom(_, { input }, ctx) {
      const user = requireUser(ctx);
      const id = ctx.service.createBooking(user.id, input);
      return { id: String(id), room: input.room, at: input.at };
    },
    cancelBooking(_, { id }, ctx) {
      ctx.service.cancelBooking(requireUser(ctx).id, id);
      return String(id);
    },
  },

  Task: {
    completedAt: (task) => task.completed_at ?? null,
  },

  Room: {
    async slots(room, _, ctx) {
      const taken = new Map((await ctx.loaders.bookingsByRoom.load(room.name)).map((b) => [b.at, b.user_id]));
      return ctx.service.slots().map((at) => {
        const owner = taken.get(at);
        const status = owner === undefined ? "OPEN" : owner === ctx.loaders.userId ? "MINE" : "TAKEN";
        return { room: room.name, at, status };
      });
    },
  },
};

/** Field resolver for graphql-js execute(): uses the map above, else reads the property. */
export function fieldResolver(source, args, ctx, info) {
  const resolve = resolvers[info.parentType.name]?.[info.fieldName];
  if (resolve) return resolve(source, args, ctx, info);
  const value = source?.[info.fieldName];
  return typeof value === "function" ? value.call(source, args, ctx, info) : value;
}
