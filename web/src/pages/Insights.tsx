import { BarChart, Skeleton } from "../ui";
import { hourLabel } from "../lib/format";
import { useStats } from "../lib/queries";
import { QueryError } from "./QueryError";

const weekLabel = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export function Insights() {
  const stats = useStats();
  const s = stats.data?.stats;
  return (
    <>
      <header className="page-head">
        <h1>Insights</h1>
        <p className="page-head__sub">Your own task record, and how busy the study rooms have been for everyone.</p>
      </header>
      {stats.isError ? (
        <QueryError error={stats.error} retry={() => stats.refetch()} />
      ) : !s ? (
        <div role="status" aria-label="Loading insights">
          <Skeleton height={240} />
        </div>
      ) : (
        <div className="insights">
          <section aria-labelledby="record-title" className="record">
            <h2 id="record-title" className="dm-visually-hidden">
              Your record
            </h2>
            <dl className="figures">
              <div>
                <dt>Finished on time</dt>
                <dd>{s.tasks.onTimeRate === null ? "None yet" : `${s.tasks.onTimeRate}%`}</dd>
              </div>
              <div>
                <dt>Tasks done</dt>
                <dd>{s.tasks.completed}</dd>
              </div>
              <div>
                <dt>Overdue now</dt>
                <dd className={s.tasks.overdueOpen ? "figure--alert" : undefined}>{s.tasks.overdueOpen}</dd>
              </div>
            </dl>
            <p className="muted">
              {s.tasks.completedWithDue
                ? `${s.tasks.onTime} of ${s.tasks.completedWithDue} tasks with a due date were finished on or before the day, counted in your time zone.`
                : "Finish a task that has a due date to start your on-time record."}
            </p>
          </section>
          <BarChart
            title="Tasks finished per week"
            unit="Tasks"
            bars={s.weekly.map((w) => ({ label: weekLabel(w.week), value: w.completed }))}
          />
          <BarChart
            title={`Room hours booked in the last 30 days (${s.bookingsLast30Days} bookings)`}
            unit="Hours"
            bars={s.rooms.map((r) => ({ label: r.room, value: r.hours }))}
          />
          <BarChart
            title="Busiest start times"
            unit="Bookings"
            bars={s.hours.map((h) => ({ label: hourLabel(h.hour), value: h.count }))}
          />
        </div>
      )}
    </>
  );
}
