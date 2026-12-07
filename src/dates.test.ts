import { dayKey, fromKey, toKey, weekOf } from "./dates";
import { itemsByDay } from "./screens/CalendarScreen";

jest.mock("./storage", () => require("./testStorage"));

it("builds a Monday-to-Sunday week and moves by whole weeks", () => {
  const wed = new Date(2026, 11, 9);
  expect(weekOf(wed)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  expect(weekOf(new Date(2026, 11, 13))[0]).toBe("2026-12-07"); // Sunday belongs to the week before
  expect(weekOf(wed, 1)[0]).toBe("2026-12-14");
  expect(weekOf(wed, -1)[6]).toBe("2026-12-06");
});

it("crosses month and year boundaries", () => {
  expect(weekOf(new Date(2026, 11, 31))).toContain("2027-01-03");
  expect(dayKey(1, new Date(2026, 11, 31))).toBe("2027-01-01");
  expect(toKey(fromKey("2028-02-29"))).toBe("2028-02-29");
});

it("puts bookings and due tasks under the right day", () => {
  const days = weekOf(new Date(2026, 11, 9));
  const local2pm = new Date(2026, 11, 8, 14).toISOString();
  const map = itemsByDay(
    {
      tasks: [{ id: 1, title: "Essay", done: false, due: "2026-12-10" }, { id: 2, title: "Someday", done: false, due: null }],
      bookings: [{ id: 3, room: "Studio A", at: local2pm }],
      taken: [],
      rooms: [],
      slots: [],
    },
    days,
  );
  expect(map.get("2026-12-08")!.bookings.map((b) => b.id)).toEqual([3]);
  expect(map.get("2026-12-10")!.tasks.map((t) => t.id)).toEqual([1]);
  expect([...map.values()].flatMap((d) => d.tasks).length).toBe(1);
});
