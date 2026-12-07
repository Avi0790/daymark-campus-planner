// Drives the whole app in demo mode, the way a visitor to the live demo would.
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

jest.mock("./storage", () => require("./testStorage"));
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("./reminders", () => ({
  remindersSupported: true,
  askPermission: jest.fn(async () => true),
  scheduleAll: jest.fn(async () => {}),
  clearAll: jest.fn(async () => {}),
}));

let App: React.ComponentType;
beforeAll(() => {
  process.env.EXPO_PUBLIC_DEMO = "1"; // read when ./api loads, so set it before requiring the app
  App = require("../App").default;
});
jest.setTimeout(30000);

const tab = (name: string) => fireEvent.press(screen.getByRole("tab", { name }));

it("logs in to the demo account and uses every screen", async () => {
  const { scheduleAll } = require("./reminders");
  await render(<App />);
  await fireEvent.press(await screen.findByRole("button", { name: "Use the demo account" }));
  expect(await screen.findByText("Your day")).toBeTruthy();
  expect(await screen.findByText("Finish CS 4113 problem set")).toBeTruthy();

  // Tasks: add one with a due date, complete it, delete another.
  await fireEvent.press(screen.getByRole("button", { name: "Manage tasks" }));
  await fireEvent.changeText(await screen.findByLabelText("New task"), "Print lab handout");
  await fireEvent.press(screen.getByRole("button", { name: "Due Tomorrow" }));
  await fireEvent.press(screen.getByRole("button", { name: "Add task" }));
  const added = await screen.findByRole("checkbox", { name: /Print lab handout, Due tomorrow/ });
  await fireEvent.press(added);
  await waitFor(() => expect(screen.getByRole("checkbox", { name: /Print lab handout/ })).toBeChecked());

  // Calendar: this week with today's booking.
  await tab("Calendar");
  expect(await screen.findByText("Your week")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Next week" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Back to this week" }));

  // Book: pick a free time and confirm.
  await tab("Book");
  expect(await screen.findByText(/1 of 3 bookings used/)).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Studio B" }));
  const times = screen.getAllByRole("button").filter((b) => /AM|PM/.test(String(b.props.accessibilityLabel)));
  await fireEvent.press(times[0]);
  await waitFor(() => expect(screen.getByRole("button", { name: "Confirm booking" })).toBeEnabled());
  await fireEvent.press(screen.getByRole("button", { name: "Confirm booking" }));
  expect(await screen.findByText("UPCOMING BOOKINGS · 2")).toBeTruthy();

  // Insights.
  await tab("Insights");
  expect(await screen.findByLabelText(/finished on time/)).toBeTruthy();

  // Settings: dark mode, reminders, log out.
  await fireEvent.press(screen.getByRole("button", { name: "Account and settings" }));
  await fireEvent.press(await screen.findByRole("button", { name: "Dark" }));
  await fireEvent.press(screen.getByRole("button", { name: "Turn on reminders" }));
  await waitFor(() => expect((scheduleAll as jest.Mock).mock.calls.at(-1)[0].length).toBeGreaterThan(0));
  await fireEvent.press(screen.getByRole("button", { name: "Log out" }));
  expect(await screen.findByText("Welcome back")).toBeTruthy();
});
