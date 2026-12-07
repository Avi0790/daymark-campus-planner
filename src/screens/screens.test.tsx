import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { AuthProvider } from "../auth";
import { ThemeProvider } from "../theme";
import Login from "./Login";
import { TaskRow } from "./TaskRow";
import InsightsScreen from "./InsightsScreen";
import { request } from "../api";

jest.mock("../storage", () => require("../testStorage"));
jest.mock("../api", () => ({ ...jest.requireActual("../api"), request: jest.fn() }));

beforeEach(() => (request as jest.Mock).mockReset());

const wrap = (ui: React.ReactElement) =>
  render(
    <ThemeProvider>
      <AuthProvider>{ui}</AuthProvider>
    </ThemeProvider>,
  );

describe("Login", () => {
  it("only enables Log in once email and password are filled", async () => {
    await wrap(<Login />);
    const button = await screen.findByRole("button", { name: "Log in" });
    expect(button).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Email"), "avi@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "correct-horse");
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("switches to sign-up and asks for a name", async () => {
    await wrap(<Login />);
    await fireEvent.press(await screen.findByRole("button", { name: "New here? Create an account" }));
    expect(screen.getByLabelText("Name")).toBeTruthy();
    expect(screen.getByText("At least 8 characters.")).toBeTruthy();
  });

  it("shows the server's error message", async () => {
    const { ApiError } = jest.requireActual("../api");
    (request as jest.Mock).mockRejectedValueOnce(new ApiError(401, "Email or password is incorrect."));
    await wrap(<Login />);
    await fireEvent.changeText(await screen.findByLabelText("Email"), "avi@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "wrong-password");
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Email or password is incorrect.")).toBeTruthy();
  });
});

describe("TaskRow", () => {
  it("is a labelled checkbox that screen readers can toggle", async () => {
    const onToggle = jest.fn();
    await render(<TaskRow task={{ id: -1, title: "Essay", done: false, due: null }} onToggle={onToggle} />);
    const box = screen.getByRole("checkbox", { name: "Essay, not synced yet" });
    expect(box).not.toBeChecked();
    await fireEvent.press(box);
    expect(onToggle).toHaveBeenCalled();
    expect(screen.getByText("Waiting to sync")).toBeTruthy();
  });
});

describe("Insights", () => {
  it("shows on-time rate and room demand", async () => {
    (request as jest.Mock).mockResolvedValueOnce({
      tasks: { open: 2, completed: 4, completedWithDue: 4, onTime: 3, late: 1, overdueOpen: 1, onTimeRate: 75 },
      weekly: [{ week: "2026-11-30", completed: 4 }],
      rooms: [{ room: "Studio A", hours: 12 }],
      hours: [{ hour: 19, count: 9 }],
      bookingsLast30Days: 12,
    });
    const a: any = { agenda: { tasks: [] } };
    await render(<InsightsScreen a={a} go={() => {}} />);
    await waitFor(() => expect(screen.getByLabelText("finished on time: 75%")).toBeTruthy());
    expect(screen.getByLabelText("Studio A: 12 hours booked")).toBeTruthy();
    expect(screen.getByText(/3 of 4 tasks/)).toBeTruthy();
  });

  it("explains that insights need a connection", async () => {
    (request as jest.Mock).mockRejectedValueOnce(new Error("offline"));
    await render(<InsightsScreen a={{ agenda: null } as any} go={() => {}} />);
    expect(await screen.findByText(/Insights need a connection/)).toBeTruthy();
  });
});
