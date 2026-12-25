import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";
import { resetDemo } from "../demo/server";
import { setTransport, demoTransport, type Transport } from "../lib/client";
import { saveSession } from "../lib/session";
import { expectNoAxeViolations } from "../test/axe";

// These tests drive the whole app against the in-browser demo backend, which runs the real GraphQL
// schema, resolvers and service code from api/. Nothing about the API is mocked.
beforeEach(() => {
  resetDemo();
  saveSession(null);
  setTransport(demoTransport());
  location.hash = "";
});

async function signInAsDemo() {
  const user = userEvent.setup();
  const view = render(<App />);
  await user.click(screen.getByRole("button", { name: "Open the demo account" }));
  await screen.findByRole("heading", { name: "Open tasks" });
  return { user, ...view };
}

async function go(route: string) {
  location.hash = "#/" + route;
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

it("signs in with the demo account and shows today's open tasks and next booking", async () => {
  const { container } = await signInAsDemo();
  expect(await screen.findByRole("heading", { level: 1, name: /Good to see you, Demo/ })).toBeInTheDocument();
  expect(await screen.findByText("Return library books")).toBeInTheDocument();
  expect(screen.getByText("Overdue by 2 days")).toBeInTheDocument();
  expect(screen.getByText("Quiet Room")).toBeInTheDocument();
  await expectNoAxeViolations(container);
});

it("shows the server's message when the password is wrong", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByLabelText("Email"), "demo@daymark.app");
  await user.type(screen.getByLabelText("Password"), "wrong-password");
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
});

it("creates an account, adds a task with a due date, ticks it off and finds it under Done", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("radio", { name: "New account" }));
  await user.type(screen.getByLabelText("Name"), "Avi Khadka");
  await user.type(screen.getByLabelText("Email"), "avi@example.com");
  await user.type(screen.getByLabelText("Password"), "correct-horse");
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await screen.findByRole("heading", { name: /Good to see you, Avi/ });
  expect(screen.getByText("Nothing open")).toBeInTheDocument();

  await go("tasks");
  await user.type(await screen.findByLabelText("New task"), "Write cover letter");
  await user.click(screen.getByRole("button", { name: "Add task" }));
  const box = await screen.findByRole("checkbox", { name: "Write cover letter" });
  expect(screen.getByRole("status")).toHaveTextContent('Added "Write cover letter"');

  await user.click(box);
  await waitFor(() => expect(screen.queryByRole("checkbox", { name: "Write cover letter" })).not.toBeInTheDocument());
  await user.click(screen.getByRole("radio", { name: "Done" }));
  expect(await screen.findByRole("checkbox", { name: "Write cover letter" })).toBeChecked();
});

it("rejects a blank task with the API's validation message", async () => {
  const { user } = await signInAsDemo();
  await go("tasks");
  await user.type(await screen.findByLabelText("New task"), "   ");
  await user.click(screen.getByRole("button", { name: "Add task" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Enter a task between 1 and 120 characters.");
  expect(screen.getByLabelText("New task")).toHaveAttribute("aria-invalid", "true");
});

it("deletes a task after confirming, and Undo puts it back", async () => {
  const { user } = await signInAsDemo();
  await go("tasks");
  await user.click(await screen.findByRole("button", { name: 'Delete "Study for UNIX final"' }));
  const dialog = screen.getByRole("dialog", { name: "Delete this task?" });
  await user.click(within(dialog).getByRole("button", { name: "Delete task" }));
  await waitFor(() => expect(screen.queryByText("Study for UNIX final")).not.toBeInTheDocument());
  await user.click(await screen.findByRole("button", { name: "Undo" }));
  expect(await screen.findByText("Study for UNIX final")).toBeInTheDocument();
});

it("books a room from the board and cancels it again", async () => {
  const { user, container } = await signInAsDemo();
  await go("rooms");
  expect(await screen.findByText(/1 of 3 bookings used/)).toBeInTheDocument();
  await expectNoAxeViolations(container);

  const open = screen.getAllByRole("button", { name: /^Studio B, .*: open\. Book$/ })[0]!;
  const slot = open.getAttribute("aria-label")!.replace(": open. Book", "");
  await user.click(open);
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Book room" }));
  expect(await screen.findByText(/2 of 3 bookings used/)).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: `${slot}: your booking. Cancel` }));
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel booking" }));
  expect(await screen.findByText(/1 of 3 bookings used/)).toBeInTheDocument();
});

it("tells the student when someone else took the slot first", async () => {
  const { user } = await signInAsDemo();
  await go("rooms");
  const open = (await screen.findAllByRole("button", { name: /^Quiet Room, .*: open\. Book$/ }))[0]!;
  await user.click(open);
  // Another student books the same slot between loading the board and confirming.
  const real = demoTransport();
  const racing: Transport = async (request, token) => {
    if (request.query.includes("BookRoom")) {
      const other = await real({ query: 'mutation { register(input: { name: "Sam", email: "sam@example.com", password: "correct-horse" }) { token } }' }, null);
      const at = (request.variables as { input: { at: string } }).input.at;
      await real({ query: `mutation { bookRoom(input: { room: "Quiet Room", at: "${at}" }) { id } }` }, (other.data as { register: { token: string } }).register.token);
    }
    return real(request, token);
  };
  setTransport(racing);
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Book room" }));
  expect(await screen.findByText("Someone just booked that time. Choose another.")).toBeInTheDocument();
});

it("shows insights with an accessible table behind every chart", async () => {
  const { container } = await signInAsDemo();
  await go("insights");
  expect(await screen.findByText("75%")).toBeInTheDocument();
  expect(screen.getByRole("figure", { name: /Room hours booked/ })).toBeInTheDocument();
  expect(screen.getAllByRole("table")).toHaveLength(3);
  await expectNoAxeViolations(container);
});

it("the component gallery passes axe", async () => {
  const { container } = await signInAsDemo();
  await go("components");
  await screen.findByRole("heading", { level: 1, name: "Components" });
  await expectNoAxeViolations(container);
});

it("signs out when the session is no longer valid", async () => {
  await signInAsDemo();
  resetDemo(); // drops every session, like a server restart that cleared them
  await go("tasks");
  expect(await screen.findByRole("button", { name: "Open the demo account" })).toBeInTheDocument();
});
