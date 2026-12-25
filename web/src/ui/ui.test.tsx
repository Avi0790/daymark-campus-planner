import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { vi } from "vitest";
import { expectNoAxeViolations } from "../test/axe";
import {
  Badge,
  BarChart,
  Button,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  SegmentedControl,
  Tabs,
  TextField,
  ToastProvider,
  useToast,
} from ".";

describe("Button", () => {
  it("runs onClick, and ignores clicks while loading", async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <Button onClick={onClick} loading>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("aria-busy", "true");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("icon-only buttons still need and get an accessible name", async () => {
    const { container } = render(<Button icon={<svg aria-hidden="true" />} aria-label="Delete task" />);
    expect(screen.getByRole("button", { name: "Delete task" })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});

describe("TextField", () => {
  it("links the label, hint and error to the input", async () => {
    const { container } = render(<TextField label="Email" hint="Your school email" error="Enter an email." />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAccessibleDescription("Your school email Enter an email.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter an email.");
    await expectNoAxeViolations(container);
  });

  it("a hidden label is still the accessible name", () => {
    render(<TextField label="New task" hideLabel />);
    expect(screen.getByRole("textbox", { name: "New task" })).toBeInTheDocument();
  });
});

describe("Checkbox", () => {
  it("toggles with the keyboard", async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Done" onChange={onChange} />);
    screen.getByRole("checkbox", { name: "Done" }).focus();
    await userEvent.keyboard(" ");
    expect(onChange).toHaveBeenCalled();
  });
});

describe("SegmentedControl", () => {
  function Harness() {
    const [value, setValue] = useState<"all" | "open" | "done">("all");
    return (
      <SegmentedControl
        label="Show"
        value={value}
        onChange={setValue}
        options={[
          { value: "all", label: "All" },
          { value: "open", label: "Open" },
          { value: "done", label: "Done" },
        ]}
      />
    );
  }

  it("is one tab stop, and arrow keys, Home and End change the choice", async () => {
    const { container } = render(<Harness />);
    await userEvent.tab();
    expect(screen.getByRole("radio", { name: "All" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Open" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Open" })).toHaveFocus();
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("radio", { name: "Done" })).toBeChecked();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "All" })).toBeChecked();
    await userEvent.tab();
    expect(document.body).toHaveFocus();
    await expectNoAxeViolations(container);
  });
});

describe("Tabs", () => {
  it("follows the WAI-ARIA tabs pattern", async () => {
    const { container } = render(
      <Tabs
        label="Views"
        tabs={[
          { id: "a", label: "First", content: <p>One</p> },
          { id: "b", label: "Second", content: <p>Two</p> },
        ]}
      />,
    );
    expect(screen.getByRole("tabpanel")).toHaveTextContent("One");
    screen.getByRole("tab", { name: "First" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Second" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Second" })).toHaveTextContent("Two");
    await expectNoAxeViolations(container);
  });
});

describe("Dialog", () => {
  function Harness({ onConfirm }: { onConfirm: () => void }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Delete</Button>
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          title="Delete this task?"
          description="This cannot be undone."
          actions={
            <>
              <Button onClick={() => setOpen(false)}>Keep</Button>
              <Button variant="danger" onClick={onConfirm}>
                Delete task
              </Button>
            </>
          }
        />
      </>
    );
  }

  it("opens with a name and description, and closes back to its opener", async () => {
    const onConfirm = vi.fn();
    const { container } = render(<Harness onConfirm={onConfirm} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this task?" });
    expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
    await expectNoAxeViolations(container);
    await userEvent.click(screen.getByRole("button", { name: "Keep" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();
  });
});

describe("Toast", () => {
  function Harness({ onUndo }: { onUndo: () => void }) {
    const notify = useToast();
    return <Button onClick={() => notify("Task deleted", { action: { label: "Undo", run: onUndo } })}>Go</Button>;
  }

  it("announces in a polite live region and runs its action", async () => {
    const onUndo = vi.fn();
    render(
      <ToastProvider>
        <Harness onUndo={onUndo} />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(screen.getByRole("status")).toHaveTextContent("Task deleted");
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalled();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});

describe("BarChart", () => {
  it("gives screen readers a table with the same numbers", async () => {
    const { container } = render(
      <BarChart
        title="Room hours"
        unit="Hours"
        bars={[
          { label: "Studio A", value: 20 },
          { label: "Quiet Room", value: 5 },
        ]}
      />,
    );
    expect(screen.getByRole("figure", { name: "Room hours" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Studio A" }).nextSibling).toHaveTextContent("20");
    await expectNoAxeViolations(container);
  });
});

it("Card, Badge and EmptyState render without accessibility problems", async () => {
  const { container } = render(
    <main>
      <Card aria-label="Next booking">
        <Badge tone="brand">Today</Badge>
      </Card>
      <EmptyState title="Nothing due" action={<Button>Add a task</Button>}>
        Add a task to see it here.
      </EmptyState>
    </main>,
  );
  await expectNoAxeViolations(container);
});
