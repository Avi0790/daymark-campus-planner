import { useState } from "react";
import type { TaskFieldsFragment } from "../gql/graphql";
import { Badge, Button, Checkbox, Dialog, TextField, useToast } from "../ui";
import { dueLabel } from "../lib/format";
import { useCreateTask, useDeleteTask, useEditTask, useToggleTask } from "../lib/queries";

/** One task row: tick it off, edit it in place, or delete it with an undo. */
export function TaskItem({ task, editable = false }: { task: TaskFieldsFragment; editable?: boolean }) {
  const toggle = useToggleTask();
  const edit = useEditTask();
  const remove = useDeleteTask();
  const create = useCreateTask();
  const notify = useToast();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [due, setDue] = useState(task.due ?? "");
  const [confirming, setConfirming] = useState(false);
  const label = task.done ? null : dueLabel(task.due);

  function save() {
    edit.mutate(
      { id: task.id, title, due: due || null },
      {
        onSuccess: () => setEditing(false),
        onError: (e) => notify(e.message, { tone: "error" }),
      },
    );
  }

  function destroy() {
    setConfirming(false);
    remove.mutate(task.id, {
      onSuccess: () =>
        notify(`Deleted "${task.title}"`, {
          action: { label: "Undo", run: () => create.mutate({ title: task.title, due: task.due }) },
        }),
      onError: (e) => notify(e.message, { tone: "error" }),
    });
  }

  if (editing)
    return (
      <li className="task task--editing">
        <form
          className="task__edit"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          <TextField label="Due date" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <div className="task__edit-actions">
            <Button type="submit" variant="primary" size="sm" loading={edit.isPending}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </li>
    );

  return (
    <li className={task.done ? "task task--done" : "task"}>
      <Checkbox
        checked={task.done}
        onChange={(e) =>
          toggle.mutate(
            { id: task.id, done: e.target.checked },
            { onError: (error) => notify(error.message, { tone: "error" }) },
          )
        }
        label={<span className="task__title">{task.title}</span>}
      />
      {label && <Badge tone={label.tone}>{label.text}</Badge>}
      {editable && (
        <span className="task__actions">
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)} aria-label={`Edit "${task.title}"`}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Delete "${task.title}"`}>
            Delete
          </Button>
        </span>
      )}
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Delete this task?"
        description={`"${task.title}" will be removed. You can undo right after.`}
        actions={
          <>
            <Button onClick={() => setConfirming(false)}>Keep task</Button>
            <Button variant="danger" onClick={destroy}>
              Delete task
            </Button>
          </>
        }
      />
    </li>
  );
}
