import { useEffect, useState } from "react";

// A hash router: GitHub Pages serves one index.html, so #/rooms works on reload where /rooms would 404.
export type Route = "today" | "tasks" | "rooms" | "insights" | "components";
export const routes: { id: Route; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "tasks", label: "Tasks" },
  { id: "rooms", label: "Rooms" },
  { id: "insights", label: "Insights" },
  { id: "components", label: "Components" },
];

function current(): Route {
  const id = location.hash.replace(/^#\/?/, "");
  return routes.some((r) => r.id === id) ? (id as Route) : "today";
}

export function useRoute(): Route {
  const [route, setRoute] = useState(current);
  useEffect(() => {
    const onChange = () => setRoute(current());
    addEventListener("hashchange", onChange);
    return () => removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

export const href = (route: Route) => "#/" + route;
