// Accounts and sessions, shared by the REST routes and the GraphQL resolvers.
// Passwords are hashed with scrypt and a random salt. Session tokens are random and only their
// SHA-256 hash is stored, so a copy of the database cannot be used to sign in.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { ClientError, checkPassword, cleanEmail, cleanName } from "./rules.mjs";

const scrypt = promisify(scryptCb);
const SESSION_DAYS = 30;
const LOGIN_LIMIT = 5; // failed attempts per email
const LOGIN_WINDOW = 15 * 60000;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 32);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

async function verifyPassword(password, stored) {
  const [kind, salt, hash] = String(stored).split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await scrypt(password, Buffer.from(salt, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

/** Reads "Bearer <token>" from an Authorization header value. */
export function bearer(header) {
  return /^Bearer (\S+)$/.exec(header ?? "")?.[1] ?? null;
}

export function createAuth(db, clock = Date.now) {
  const failures = new Map(); // email -> { count, since }

  function startSession(userId) {
    const token = randomBytes(32).toString("base64url");
    const expires = new Date(clock() + SESSION_DAYS * 86400000).toISOString();
    db.prepare("INSERT INTO sessions(token, user_id, expires_at) VALUES (?, ?, ?)").run(sha256(token), userId, expires);
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(new Date(clock()).toISOString());
    return token;
  }

  async function register(input = {}) {
    const name = cleanName(input.name);
    const email = cleanEmail(input.email);
    const password = checkPassword(input.password);
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email))
      throw new ClientError(409, "An account with that email already exists. Log in instead.");
    const result = db
      .prepare("INSERT INTO users(name, email, password, created_at) VALUES (?, ?, ?, ?)")
      .run(name, email, await hashPassword(password), new Date(clock()).toISOString());
    const id = Number(result.lastInsertRowid);
    return { token: startSession(id), user: { id, name, email } };
  }

  async function login(input = {}) {
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input.password === "string" ? input.password : "";
    const record = failures.get(email);
    if (record && clock() - record.since < LOGIN_WINDOW && record.count >= LOGIN_LIMIT)
      throw new ClientError(429, "Too many attempts. Wait 15 minutes and try again.");
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (!user || !(await verifyPassword(password, user.password))) {
      const fresh = !record || clock() - record.since >= LOGIN_WINDOW;
      failures.set(email, { count: fresh ? 1 : record.count + 1, since: fresh ? clock() : record.since });
      throw new ClientError(401, "Email or password is incorrect.");
    }
    failures.delete(email);
    return { token: startSession(user.id), user: publicUser(user) };
  }

  function logout(token) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(sha256(token));
  }

  /** The signed-in user for a raw token, or null if it is missing, unknown or expired. */
  function userForToken(token) {
    if (!token) return null;
    return (
      db
        .prepare(
          `SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id
           WHERE sessions.token = ? AND sessions.expires_at > ?`,
        )
        .get(sha256(token), new Date(clock()).toISOString()) ?? null
    );
  }

  return { register, login, logout, userForToken };
}
