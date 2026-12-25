// The signed-in session, kept in localStorage so a reload stays signed in. Storage can be missing or
// throw (private windows, embedded previews), so every access is guarded and falls back to memory.
export type SessionUser = { id: string; name: string; email: string };
export type Session = { token: string; user: SessionUser };

const KEY = "daymark.web.session";
let memory: Session | null = null;

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Session;
  } catch {}
  return memory;
}

export function saveSession(session: Session | null) {
  memory = session;
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
  } catch {}
}
