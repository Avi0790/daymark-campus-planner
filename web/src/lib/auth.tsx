import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { ApiError, execute } from "./client";
import { RegisterMutation, SignInMutation, SignOutMutation } from "./operations";
import { loadSession, saveSession, type Session } from "./session";

type Auth = {
  session: Session | null;
  signIn: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Called when the API says the session is no longer valid. */
  expire: () => void;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(loadSession);
  const client = useQueryClient();

  const start = useCallback((next: Session | null) => {
    saveSession(next);
    client.clear();
    setSession(next);
  }, [client]);

  const value = useMemo<Auth>(
    () => ({
      session,
      async signIn(email, password) {
        start((await execute(SignInMutation, { input: { email, password } })).login);
      },
      async register(name, email, password) {
        start((await execute(RegisterMutation, { input: { name, email, password } })).register);
      },
      async signOut() {
        try {
          await execute(SignOutMutation);
        } catch (error) {
          if (!(error instanceof ApiError)) throw error;
        }
        start(null);
      },
      expire: () => start(null),
    }),
    [session, start],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used inside AuthProvider");
  return auth;
}
