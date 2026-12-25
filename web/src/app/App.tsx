import { QueryCache, QueryClient, QueryClientProvider, MutationCache } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ToastProvider, Button } from "../ui";
import { AuthProvider, useAuth } from "../lib/auth";
import { ApiError } from "../lib/client";
import { href, routes, useRoute, type Route } from "../lib/router";
import { SignIn } from "../pages/SignIn";
import { Today } from "../pages/Today";
import { Tasks } from "../pages/Tasks";
import { Rooms } from "../pages/Rooms";
import { Insights } from "../pages/Insights";
import { Components } from "../pages/Components";
import { resetDemoData } from "./demoControls";

const pages: Record<Route, () => ReactNode> = {
  today: () => <Today />,
  tasks: () => <Tasks />,
  rooms: () => <Rooms />,
  insights: () => <Insights />,
  components: () => <Components />,
};

/** Signs the student out everywhere a request comes back UNAUTHENTICATED (an expired session). */
function makeClient(onUnauthenticated: () => void) {
  const check = (error: unknown) => {
    if (error instanceof ApiError && error.code === "UNAUTHENTICATED") onUnauthenticated();
  };
  return new QueryClient({
    queryCache: new QueryCache({ onError: check }),
    mutationCache: new MutationCache({ onError: check }),
    defaultOptions: {
      queries: {
        staleTime: 10000,
        retry: (count, error) => !(error instanceof ApiError && error.code !== "NETWORK") && count < 2,
      },
    },
  });
}

export function App({ client }: { client?: QueryClient }) {
  const [expired, setExpired] = useState(0);
  const queryClient = useMemo(() => client ?? makeClient(() => setExpired((n) => n + 1)), [client]);
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <Expiry signal={expired} />
          <Shell />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function Expiry({ signal }: { signal: number }) {
  const { expire } = useAuth();
  useEffect(() => {
    if (signal) expire();
  }, [signal, expire]);
  return null;
}

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem("daymark.web.theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch {}
    return matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("daymark.web.theme", theme);
    } catch {}
  }, [theme]);
  return [theme, setTheme] as const;
}

function Shell() {
  const { session, signOut } = useAuth();
  const route = useRoute();
  const [theme, setTheme] = useTheme();

  useEffect(() => {
    const label = routes.find((r) => r.id === route)?.label;
    document.title = session ? `${label} | Daymark` : "Sign in | Daymark";
    // Move focus to the page heading on navigation, so screen reader users hear the new page.
    const heading = document.querySelector<HTMLElement>("main h1");
    heading?.setAttribute("tabindex", "-1");
    heading?.focus({ preventScroll: true });
  }, [route, session]);

  if (!session)
    return (
      <>
        <a className="dm-skip" href="#main">
          Skip to content
        </a>
        <SignIn />
      </>
    );

  return (
    <div className="shell">
      <a className="dm-skip" href="#main">
        Skip to content
      </a>
      <nav className="rail" aria-label="Main">
        <a className="brand-mark" href={href("today")}>
          Daymark
        </a>
        <ul>
          {routes.map((r) => (
            <li key={r.id}>
              <a href={href(r.id)} aria-current={r.id === route ? "page" : undefined}>
                {r.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="rail__foot">
          <p className="rail__user">{session.user.name}</p>
          <Button size="sm" variant="ghost" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-pressed={theme === "dark"}>
            Dark theme
          </Button>
          {__DEMO__ && (
            <Button size="sm" variant="ghost" onClick={resetDemoData}>
              Reset demo data
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => signOut()}>
            Sign out
          </Button>
        </div>
      </nav>
      <div className="content">
        {__DEMO__ && <p className="demo-note">Demo: everything runs in your browser and is saved on this device only.</p>}
        <main id="main" key={route}>
          {pages[route]()}
        </main>
      </div>
    </div>
  );
}
