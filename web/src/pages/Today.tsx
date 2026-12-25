import { Button, Card, EmptyState, Skeleton } from "../ui";
import { href } from "../lib/router";
import { longDate, slotDay, slotTime } from "../lib/format";
import { useToday } from "../lib/queries";
import { QueryError } from "./QueryError";
import { TaskItem } from "./TaskItem";

export function Today() {
  const today = useToday();
  const data = today.data;
  const next = data?.myBookings[0];
  const firstName = data?.me.name.split(" ")[0];

  return (
    <>
      <header className="page-head">
        <p className="page-head__date">{longDate()}</p>
        <h1>{firstName ? `Good to see you, ${firstName}` : "Your day"}</h1>
      </header>
      {today.isError ? (
        <QueryError error={today.error} retry={() => today.refetch()} />
      ) : (
        <div className="today">
          <section aria-labelledby="open-title" className="today__tasks">
            <div className="section-head">
              <h2 id="open-title">Open tasks</h2>
              {data && <span className="count">{data.tasks.totalCount}</span>}
              <a className="dm-button dm-button--ghost dm-button--sm" href={href("tasks")}>
                All tasks
              </a>
            </div>
            {!data ? (
              <div role="status" aria-label="Loading tasks" className="stack">
                <Skeleton height={28} />
                <Skeleton height={28} width="80%" />
                <Skeleton height={28} width="60%" />
              </div>
            ) : data.tasks.edges.length ? (
              <ul className="tasks">
                {data.tasks.edges.map(({ node }) => (
                  <TaskItem key={node.id} task={node} />
                ))}
              </ul>
            ) : (
              <EmptyState title="Nothing open" action={<a className="dm-button dm-button--secondary" href={href("tasks")}>Add a task</a>}>
                Everything is done. Add the next thing when it comes up.
              </EmptyState>
            )}
          </section>

          <aside className="today__side" aria-label="Room bookings">
            <Card tone="hero" aria-labelledby="next-title">
              <p className="dm-eyebrow" id="next-title">
                Next room booking
              </p>
              {next ? (
                <>
                  <p className="hero-room">{next.room}</p>
                  <p>
                    {slotDay(next.at)} at {slotTime(next.at)}
                  </p>
                </>
              ) : (
                <p className="hero-room hero-room--empty">{data ? "No room booked" : " "}</p>
              )}
              <a className="hero-link" href={href("rooms")}>
                {next ? "See all rooms" : "Book a room"}
              </a>
            </Card>
            {data && data.myBookings.length > 1 && (
              <section aria-labelledby="later-title" className="later">
                <h2 id="later-title">Later</h2>
                <ul>
                  {data.myBookings.slice(1).map((b) => (
                    <li key={b.id}>
                      <strong>{b.room}</strong> {slotDay(b.at)}, {slotTime(b.at)}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {data && (
              <p className="muted">
                {data.myBookings.length} of {data.bookingLimit} bookings used.
              </p>
            )}
            <Button variant="ghost" size="sm" onClick={() => today.refetch()} loading={today.isFetching}>
              Refresh
            </Button>
          </aside>
        </div>
      )}
    </>
  );
}
