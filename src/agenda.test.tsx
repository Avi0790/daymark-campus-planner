import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useAgenda } from "./agenda";
import { ApiError, NetworkError, request } from "./api";
import { scheduleAll } from "./reminders";
import { store } from "./testStorage";

jest.mock("./storage", () => require("./testStorage"));
jest.mock("./reminders", () => ({ scheduleAll: jest.fn(async () => {}), remindersSupported: true }));
jest.mock("./api", () => {
  const actual = jest.requireActual("./api");
  return { ...actual, request: jest.fn() };
});

const user = { id: 1, name: "Avi", email: "avi@example.com" };
const server = {
  online: true,
  tasks: [{ id: 1, title: "Essay", done: false, due: null as string | null }],
  next: 10,
};
const agendaFrom = () => ({ tasks: server.tasks.map((t) => ({ ...t })), bookings: [], taken: [], rooms: ["Studio A"], slots: [] });

beforeEach(() => {
  store.clear();
  server.online = true;
  server.tasks = [{ id: 1, title: "Essay", done: false, due: null }];
  (request as jest.Mock).mockImplementation(async (path: string, method = "GET", body?: any) => {
    if (!server.online) throw new NetworkError("offline");
    if (path === "/agenda") return agendaFrom();
    if (path === "/tasks" && method === "POST") {
      server.tasks.push({ id: server.next, title: body.title, done: false, due: body.due });
      return { id: server.next++ };
    }
    if (path === "/bookings") throw new ApiError(409, "Someone just booked that time. Choose another.");
    const id = Number(path.split("/")[2]);
    if (method === "PATCH") server.tasks = server.tasks.map((t) => (t.id === id ? { ...t, ...body } : t));
    return { ok: true };
  });
});

it("loads the agenda and caches it for this account", async () => {
  const { result } = await renderHook(() => useAgenda(user, false));
  await waitFor(() => expect(result.current.online).toBe(true));
  expect(result.current.agenda?.tasks.map((t) => t.title)).toEqual(["Essay"]);
  expect(store.get("agenda-avi_example_com")).toContain("Essay");
});

it("keeps task edits made offline and syncs them when the server is back", async () => {
  const { result } = await renderHook(() => useAgenda(user, false));
  await waitFor(() => expect(result.current.online).toBe(true));

  server.online = false;
  await act(() => result.current.addTask("Read chapter 5", null));
  await act(() => result.current.updateTask(1, { done: true }));
  await waitFor(() => expect(result.current.online).toBe(false));
  // Shown right away and saved on the device, but not on the server yet.
  expect(result.current.agenda?.tasks.map((t) => [t.title, t.done])).toEqual([["Read chapter 5", false], ["Essay", true]]);
  expect(result.current.pending).toBe(2);
  expect(JSON.parse(store.get("queue-avi_example_com")!)).toHaveLength(2);
  expect(server.tasks).toHaveLength(1);

  server.online = true;
  await act(() => result.current.run());
  expect(result.current.pending).toBe(0);
  expect(server.tasks.map((t) => [t.title, t.done])).toEqual([["Essay", true], ["Read chapter 5", false]]);
  expect(result.current.message).toMatch(/Back online. Synced 2 offline changes/);
});

it("doesn't talk about offline changes when the app was online all along", async () => {
  const { result } = await renderHook(() => useAgenda(user, false));
  await waitFor(() => expect(result.current.online).toBe(true));
  await act(() => result.current.addTask("Quick one", null));
  await waitFor(() => expect(server.tasks).toHaveLength(2));
  expect(result.current.message).toBe("");
});

it("shows the server's reason when a booking is refused", async () => {
  const { result } = await renderHook(() => useAgenda(user, false));
  await waitFor(() => expect(result.current.online).toBe(true));
  let ok = true;
  await act(async () => {
    ok = await result.current.run("/bookings", "POST", { room: "Studio A", at: "x" });
  });
  expect(ok).toBe(false);
  expect(result.current.message).toBe("Someone just booked that time. Choose another.");
});

it("schedules reminders only when they are turned on", async () => {
  const { result, rerender } = await renderHook(({ on }: { on: boolean }) => useAgenda(user, on), { initialProps: { on: false } });
  await waitFor(() => expect(result.current.online).toBe(true));
  expect(scheduleAll).toHaveBeenLastCalledWith([]);
  server.tasks[0].due = "2099-01-01";
  await act(() => result.current.run());
  await rerender({ on: true });
  await waitFor(() => expect((scheduleAll as jest.Mock).mock.calls.at(-1)[0]).toHaveLength(1));
});
