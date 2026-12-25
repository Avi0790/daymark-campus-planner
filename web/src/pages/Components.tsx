import { useState, type ReactNode } from "react";
import {
  Badge,
  BarChart,
  Button,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  SegmentedControl,
  Skeleton,
  Tabs,
  TextField,
  useToast,
} from "../ui";

/** The component library, live. Every example here uses the same components as the app pages. */
export function Components() {
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"day" | "week" | "month">("week");
  const [checked, setChecked] = useState(true);
  return (
    <>
      <header className="page-head">
        <h1>Components</h1>
        <p className="page-head__sub">
          The parts this app is built from. Each one works with a keyboard alone, follows the matching WAI-ARIA
          pattern, and has an axe accessibility check in its tests. Colors come from tokens.css; switch the theme
          in the sidebar to see the dark set.
        </p>
      </header>
      <div className="gallery">
        <Specimen name="Button" note="Primary for the one main action on a screen. Loading keeps the label and sets aria-busy.">
          <Button variant="primary">Book room</Button>
          <Button>Refresh</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger">Delete task</Button>
          <Button variant="primary" loading>
            Saving
          </Button>
          <Button disabled>Unavailable</Button>
        </Specimen>
        <Specimen name="Text field" note="Label, hint and error are linked to the input with aria-describedby.">
          <TextField label="Email" type="email" placeholder="you@school.edu" hint="Use your school email." />
          <TextField label="Task title" defaultValue="   " error="Enter a task title." />
        </Specimen>
        <Specimen name="Checkbox" note="A native checkbox, restyled, so Space and forms behave as expected.">
          <Checkbox label="Finish CS 4113 problem set" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        </Specimen>
        <Specimen name="Segmented control" note="A radio group: one tab stop, arrow keys, Home and End move the choice.">
          <SegmentedControl
            label="Calendar view"
            value={view}
            onChange={setView}
            options={[
              { value: "day", label: "Day" },
              { value: "week", label: "Week" },
              { value: "month", label: "Month" },
            ]}
          />
        </Specimen>
        <Specimen name="Tabs" note="Automatic activation. Only the active panel is in the page.">
          <Tabs
            label="Example tabs"
            tabs={[
              { id: "overview", label: "Overview", content: <p>Tabs move with the arrow keys.</p> },
              { id: "details", label: "Details", content: <p>Tab moves focus into the panel.</p> },
            ]}
          />
        </Specimen>
        <Specimen name="Badge" note="Status next to an item. Color is never the only signal: the text says it too.">
          <Badge>Due Friday</Badge>
          <Badge tone="warn">Due today</Badge>
          <Badge tone="danger">Overdue by 2 days</Badge>
          <Badge tone="brand">Yours</Badge>
        </Specimen>
        <Specimen name="Dialog and toast" note="Native <dialog>: focus is trapped, Escape closes it, focus returns to the opener.">
          <Button onClick={() => setOpen(true)}>Open a dialog</Button>
          <Button onClick={() => notify("Booked Studio A, Mon 2:00 PM", { action: { label: "Undo", run: () => notify("Undone") } })}>
            Show a toast
          </Button>
          <Dialog
            open={open}
            onClose={() => setOpen(false)}
            title="Book this room?"
            description="Studio A, Monday at 2:00 PM for one hour."
            actions={
              <>
                <Button onClick={() => setOpen(false)}>Not now</Button>
                <Button variant="primary" onClick={() => setOpen(false)}>
                  Book room
                </Button>
              </>
            }
          />
        </Specimen>
        <Specimen name="Card" note="The hero tone is for the single most important fact on a page.">
          <Card tone="hero" aria-label="Example hero card">
            <p className="dm-eyebrow">Next room booking</p>
            <p className="hero-room">Quiet Room</p>
            <p>Mon, Dec 7 at 2:00 PM</p>
          </Card>
        </Specimen>
        <Specimen name="Empty state and skeleton" note="Empty screens say what to do next. Skeletons are hidden from screen readers.">
          <EmptyState title="No tasks here" action={<Button>Add a task</Button>}>
            Give a task a due date to see it on Today.
          </EmptyState>
          <div className="stack" style={{ width: "100%" }}>
            <Skeleton height={20} />
            <Skeleton height={20} width="70%" />
          </div>
        </Specimen>
        <Specimen name="Bar chart" note="CSS bars for sighted users, a hidden table with the same numbers for screen readers.">
          <BarChart
            title="Room hours, last 30 days"
            unit="Hours"
            bars={[
              { label: "Studio A", value: 20 },
              { label: "Studio B", value: 10 },
              { label: "Quiet Room", value: 12 },
            ]}
          />
        </Specimen>
      </div>
    </>
  );
}

function Specimen({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  const id = "spec-" + name.toLowerCase().replace(/\W+/g, "-");
  return (
    <section className="specimen" aria-labelledby={id}>
      <div className="specimen__label">
        <h2 id={id}>{name}</h2>
        <p>{note}</p>
      </div>
      <div className="specimen__stage">{children}</div>
    </section>
  );
}
