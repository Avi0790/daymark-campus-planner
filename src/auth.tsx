import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { request, setToken, whenUnauthorized } from "./api";
import { getItem, getSecret, removeItem, removeSecret, setItem, setSecret } from "./storage";
import type { User } from "./types";

type Status = "loading" | "signedOut" | "signedIn";
type AuthValue = {
  status: Status;
  user: User | null;
  notice: string;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthValue>(null as any);
export const useAuth = () => useContext(AuthContext);

/** Storage keys for one account's offline data, so two accounts on one phone never mix. */
export const userKey = (user: User, what: string) => `${what}-${String(user.email).replace(/[^a-z0-9]/gi, "_")}`;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [notice, setNotice] = useState("");

  const clear = useCallback(async (current: User | null) => {
    setToken(null);
    await removeSecret("token");
    await removeItem("user");
    if (current) {
      await removeItem(userKey(current, "agenda"));
      await removeItem(userKey(current, "queue"));
    }
    setUser(null);
    setStatus("signedOut");
  }, []);

  useEffect(() => {
    (async () => {
      // Stays signed in across restarts, and works offline: the token is checked on the next sync.
      const [token, saved] = await Promise.all([getSecret("token").catch(() => null), getItem("user")]);
      if (token && saved) {
        setToken(token);
        setUser(JSON.parse(saved));
        setStatus("signedIn");
      } else setStatus("signedOut");
    })();
  }, []);

  useEffect(() => {
    whenUnauthorized(() => {
      setNotice("Your session ended. Please log in again.");
      void clear(user);
    });
  }, [user, clear]);

  async function start({ token, user: next }: { token: string; user: User }) {
    setToken(token);
    await setSecret("token", token);
    await setItem("user", JSON.stringify(next));
    setNotice("");
    setUser(next);
    setStatus("signedIn");
  }

  const value: AuthValue = {
    status,
    user,
    notice,
    login: async (email, password) => start(await request("/auth/login", "POST", { email, password })),
    register: async (name, email, password) => start(await request("/auth/register", "POST", { name, email, password })),
    logout: async () => {
      await request("/auth/logout", "POST", {}).catch(() => {});
      await clear(user);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
