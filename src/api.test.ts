import { ApiError, NetworkError, request, setToken, whenUnauthorized } from "./api";

jest.mock("./storage", () => require("./testStorage"));

const reply = (status: number, body: object) => Promise.resolve({ ok: status < 400, status, json: async () => body } as Response);

afterEach(() => setToken(null));

it("sends JSON with the login token and returns the data", async () => {
  const fetchMock = jest.fn(() => reply(200, { ok: true }));
  globalThis.fetch = fetchMock as any;
  setToken("abc");
  expect(await request("/tasks", "POST", { title: "x" })).toEqual({ ok: true });
  const [url, init] = fetchMock.mock.calls[0] as any;
  expect(url).toBe("http://localhost:4000/api/tasks");
  expect(init.headers).toEqual({
    "Content-Type": "application/json",
    Authorization: "Bearer abc",
    "X-Time-Zone": expect.any(String),
  });
  expect(init.body).toBe('{"title":"x"}');
});

it("turns server errors into ApiError with the server's message", async () => {
  globalThis.fetch = jest.fn(() => reply(409, { error: "Someone just booked that time." })) as any;
  await expect(request("/bookings", "POST", {})).rejects.toEqual(new ApiError(409, "Someone just booked that time."));
});

it("signs the user out when the session is no longer valid", async () => {
  const handler = jest.fn();
  whenUnauthorized(handler);
  globalThis.fetch = jest.fn(() => reply(401, { error: "Please log in." })) as any;
  await expect(request("/agenda")).rejects.toBeInstanceOf(ApiError);
  expect(handler).toHaveBeenCalledTimes(1);
  // A wrong password on the login screen is not a lost session.
  await expect(request("/auth/login", "POST", {})).rejects.toBeInstanceOf(ApiError);
  expect(handler).toHaveBeenCalledTimes(1);
});

it("reports an unreachable server as NetworkError", async () => {
  globalThis.fetch = jest.fn(() => Promise.reject(new TypeError("Network request failed"))) as any;
  await expect(request("/agenda")).rejects.toBeInstanceOf(NetworkError);
});
