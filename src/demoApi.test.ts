import { DEMO_EMAIL, demoRequest, resetDemo } from "./demoApi";

jest.mock("./storage", () => require("./testStorage"));

beforeEach(() => resetDemo());

const as = (email: string) => (path: string, method = "GET", body?: object): Promise<any> => demoRequest(path, method, body, "demo:" + email);

it("seeds a demo account with tasks, a booking and a month of room use", async () => {
  const { token, user }: any = await demoRequest("/auth/login", "POST", { email: DEMO_EMAIL });
  expect(user.name).toBe("Demo Student");
  const call = (path: string): Promise<any> => demoRequest(path, "GET", undefined, token);
  const agenda = await call("/agenda");
  expect(agenda.tasks.length).toBeGreaterThan(5);
  expect(agenda.bookings).toHaveLength(1);
  expect(agenda.taken.length).toBeGreaterThan(0);
  const stats = await call("/stats");
  expect(stats.tasks.onTimeRate).toBe(75);
  expect(stats.bookingsLast30Days).toBeGreaterThan(20);
});

it("requires a session and keeps accounts apart", async () => {
  await expect(demoRequest("/agenda")).rejects.toMatchObject({ status: 401 });
  await demoRequest("/auth/register", "POST", { name: "Kim", email: "kim@example.com", password: "long-enough" });
  const kim = as("kim@example.com");
  expect((await kim("/agenda")).tasks).toEqual([]);
  const { id } = await kim("/tasks", "POST", { title: "Kim's task" });
  await expect(as(DEMO_EMAIL)(`/tasks/${id}`, "DELETE")).rejects.toMatchObject({ status: 404 });
  await expect(demoRequest("/auth/register", "POST", { name: "Kim", email: "kim@example.com", password: "long-enough" })).rejects.toMatchObject({ status: 409 });
});

it("applies the same booking rules as the server", async () => {
  const demo = as(DEMO_EMAIL);
  const { slots, taken } = await demo("/agenda");
  await expect(demo("/bookings", "POST", { room: taken[0].room, at: taken[0].at })).rejects.toMatchObject({ status: 409 });
  const free = slots.filter((s: string) => !taken.some((t: any) => t.at === s));
  await demo("/bookings", "POST", { room: "Studio B", at: free[0] });
  await demo("/bookings", "POST", { room: "Studio B", at: free[1] });
  await expect(demo("/bookings", "POST", { room: "Studio B", at: free[2] })).rejects.toThrow(/3 upcoming/);
});

it("records when a task was completed", async () => {
  const demo = as(DEMO_EMAIL);
  const { id } = await demo("/tasks", "POST", { title: "New", due: null });
  await demo(`/tasks/${id}`, "PATCH", { done: true });
  const task = (await demo("/agenda")).tasks.find((t: any) => t.id === id);
  expect(task.completed_at).toBeTruthy();
});
