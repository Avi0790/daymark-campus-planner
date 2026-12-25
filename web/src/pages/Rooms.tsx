import { useMemo, useState } from "react";
import type { RoomsQuery, SlotStatus } from "../gql/graphql";
import { Button, Dialog, SegmentedControl, Skeleton, useToast } from "../ui";
import { slotDay, slotFull, slotTime } from "../lib/format";
import { useBookRoom, useCancelBooking, useRooms } from "../lib/queries";
import { ApiError } from "../lib/client";
import { QueryError } from "./QueryError";

type Pending = { kind: "book" | "cancel"; room: string; at: string; bookingId?: string };

const dayKey = (iso: string) => new Date(iso).toDateString();

/**
 * The room board: one column per room, one row per hour, like the timetable taped to a study room door.
 * Every cell is a real button (or a plain "Taken" label), so the board works with a keyboard and reads as
 * a table to screen readers.
 */
export function Rooms() {
  const rooms = useRooms();
  const book = useBookRoom();
  const cancel = useCancelBooking();
  const notify = useToast();
  const [day, setDay] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  const data = rooms.data;
  const days = useMemo(() => {
    const all = data?.rooms[0]?.slots.map((s) => s.at) ?? [];
    return [...new Map(all.map((at) => [dayKey(at), at])).values()];
  }, [data]);
  const activeDay = day && days.some((d) => dayKey(d) === day) ? day : days[0] ? dayKey(days[0]) : null;

  const used = data?.myBookings.length ?? 0;
  const full = data ? used >= data.bookingLimit : false;

  function confirm() {
    if (!pending) return;
    const done = () => setPending(null);
    if (pending.kind === "book")
      book.mutate(
        { room: pending.room, at: pending.at },
        {
          onSuccess: () => notify(`Booked ${pending.room}, ${slotFull(pending.at)}`),
          onError: (e) =>
            notify(e instanceof ApiError && e.code === "CONFLICT" ? e.message : "Couldn't book that time. " + e.message, {
              tone: "error",
            }),
          onSettled: done,
        },
      );
    else
      cancel.mutate(pending.bookingId!, {
        onSuccess: () => notify(`Cancelled ${pending.room}, ${slotFull(pending.at)}`),
        onError: (e) => notify(e.message, { tone: "error" }),
        onSettled: done,
      });
  }

  return (
    <>
      <header className="page-head">
        <h1>Study rooms</h1>
        <p className="page-head__sub">
          One-hour slots over the next three days, shown in your time zone. The board refreshes every 15 seconds.
        </p>
      </header>
      {rooms.isError ? (
        <QueryError error={rooms.error} retry={() => rooms.refetch()} />
      ) : !data ? (
        <div role="status" aria-label="Loading rooms">
          <Skeleton height={320} />
        </div>
      ) : (
        <>
          <div className="section-head">
            <SegmentedControl
              label="Day"
              value={activeDay ?? ""}
              onChange={setDay}
              options={days.map((at) => ({ value: dayKey(at), label: slotDay(at) }))}
            />
            <p className={full ? "limit limit--full" : "limit"} aria-live="polite">
              {used} of {data.bookingLimit} bookings used{full ? ". Cancel one to book another." : ""}
            </p>
          </div>
          <Board data={data} day={activeDay} full={full} onPick={setPending} />
          <Legend />
        </>
      )}
      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={pending?.kind === "cancel" ? "Cancel this booking?" : "Book this room?"}
        description={pending ? `${pending.room}, ${slotFull(pending.at)} for one hour.` : undefined}
        actions={
          <>
            <Button onClick={() => setPending(null)}>{pending?.kind === "cancel" ? "Keep booking" : "Not now"}</Button>
            <Button
              variant={pending?.kind === "cancel" ? "danger" : "primary"}
              onClick={confirm}
              loading={book.isPending || cancel.isPending}
            >
              {pending?.kind === "cancel" ? "Cancel booking" : "Book room"}
            </Button>
          </>
        }
      />
    </>
  );
}

const STATUS_TEXT: Record<SlotStatus, string> = { OPEN: "Open", MINE: "Yours", TAKEN: "Taken" };

function Board({
  data,
  day,
  full,
  onPick,
}: {
  data: RoomsQuery;
  day: string | null;
  full: boolean;
  onPick: (p: Pending) => void;
}) {
  const times = (data.rooms[0]?.slots ?? []).map((s) => s.at).filter((at) => dayKey(at) === day);
  const mine = new Map(data.myBookings.map((b) => [b.room + b.at, b.id]));
  return (
    <div className="board-wrap">
      <table className="board">
        <caption className="dm-visually-hidden">Study room availability for {day}</caption>
        <thead>
          <tr>
            <td />
            {data.rooms.map((room) => (
              <th key={room.name} scope="col">
                {room.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {times.map((at) => (
            <tr key={at}>
              <th scope="row">{slotTime(at)}</th>
              {data.rooms.map((room) => {
                const status = room.slots.find((s) => s.at === at)?.status ?? "TAKEN";
                const name = `${room.name}, ${slotTime(at)}`;
                return (
                  <td key={room.name} className={`cell cell--${status.toLowerCase()}`}>
                    {status === "TAKEN" ? (
                      <span>{STATUS_TEXT.TAKEN}</span>
                    ) : status === "MINE" ? (
                      <button
                        type="button"
                        aria-label={`${name}: your booking. Cancel`}
                        onClick={() => onPick({ kind: "cancel", room: room.name, at, bookingId: mine.get(room.name + at) })}
                      >
                        {STATUS_TEXT.MINE}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={full}
                        aria-label={`${name}: open. Book`}
                        onClick={() => onPick({ kind: "book", room: room.name, at })}
                      >
                        {STATUS_TEXT.OPEN}
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Legend() {
  return (
    <ul className="legend" aria-label="Key">
      <li>
        <span className="swatch swatch--open" aria-hidden="true" /> Open: select to book
      </li>
      <li>
        <span className="swatch swatch--mine" aria-hidden="true" /> Yours: select to cancel
      </li>
      <li>
        <span className="swatch swatch--taken" aria-hidden="true" /> Taken by another student
      </li>
    </ul>
  );
}
