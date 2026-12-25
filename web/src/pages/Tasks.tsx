import { useRef, useState, type FormEvent } from "react";
import type { TaskStatus } from "../gql/graphql";
import { Button, EmptyState, SegmentedControl, Skeleton, TextField, useToast } from "../ui";
import { localToday } from "../lib/format";
import { useCreateTask, useTasks } from "../lib/queries";
import { QueryError } from "./QueryError";
import { TaskItem } from "./TaskItem";

export function Tasks() {
  const [status, setStatus] = useState<TaskStatus>("OPEN");
  const tasks = useTasks(status);
  const create = useCreateTask();
  const notify = useToast();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  function add(e: FormEvent) {
    e.preventDefault();
    setError(null);
    create.mutate(
      { title, due: due || null },
      {
        onSuccess: (data) => {
          setTitle("");
          setDue("");
          notify(`Added "${data.createTask.title}"`);
          titleRef.current?.focus();
        },
        onError: (e) => setError(e.message),
      },
    );
  }

  const edges = tasks.data?.pages.flatMap((p) => p.tasks.edges) ?? [];
  const total = tasks.data?.pages[0]?.tasks.totalCount;

  return (
    <>
      <header className="page-head">
        <h1>Tasks</h1>
      </header>
      <form className="add-task" onSubmit={add} aria-label="Add a task">
        <TextField ref={titleRef} label="New task" value={title} onChange={(e) => setTitle(e.target.value)} error={error} maxLength={120} />
        <TextField label="Due date (optional)" type="date" min={localToday()} value={due} onChange={(e) => setDue(e.target.value)} />
        <Button type="submit" variant="primary" loading={create.isPending}>
          Add task
        </Button>
      </form>

      <div className="section-head">
        <SegmentedControl<TaskStatus>
          label="Show tasks"
          value={status}
          onChange={setStatus}
          options={[
            { value: "OPEN", label: "Open" },
            { value: "DONE", label: "Done" },
            { value: "ALL", label: "All" },
          ]}
        />
        {total !== undefined && (
          <span className="muted" aria-live="polite">
            {total} {total === 1 ? "task" : "tasks"}
          </span>
        )}
      </div>

      {tasks.isError ? (
        <QueryError error={tasks.error} retry={() => tasks.refetch()} />
      ) : tasks.isPending ? (
        <div role="status" aria-label="Loading tasks" className="stack">
          {[90, 70, 80, 60].map((w) => (
            <Skeleton key={w} height={28} width={`${w}%`} />
          ))}
        </div>
      ) : edges.length ? (
        <>
          <ul className="tasks">
            {edges.map(({ node }) => (
              <TaskItem key={node.id} task={node} editable />
            ))}
          </ul>
          {tasks.hasNextPage && (
            <Button onClick={() => tasks.fetchNextPage()} loading={tasks.isFetchingNextPage}>
              Show more tasks
            </Button>
          )}
        </>
      ) : (
        <EmptyState title={status === "DONE" ? "Nothing finished yet" : "No tasks here"}>
          {status === "DONE" ? "Tick a task off and it moves here." : "Add one above. Give it a due date to see it on Today."}
        </EmptyState>
      )}
    </>
  );
}
