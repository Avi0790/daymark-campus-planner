import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { ApiError, NetworkError, base, request } from "./api";
import { userKey } from "./auth";
import { applyOps, enqueue, replay, type Op, type TaskPatch } from "./offline";
import { planReminders } from "./reminderPlan";
import { scheduleAll } from "./reminders";
import { getItem, setItem } from "./storage";
import type { Agenda, Slot, User } from "./types";

const RETRY_MS = 20000;
const isNetwork = (e: unknown) => e instanceof NetworkError;

export function useAgenda(user: User, remindersOn: boolean) {
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [queue, setQueue] = useState<Op[]>([]);
  const [online, setOnline] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [stamp, setStamp] = useState("");
  const locked = useRef(false);
  const offlineRef = useRef(false); // true once a sync has failed, until one succeeds
  const queueRef = useRef<Op[]>([]);
  const nextTemp = useRef(-1);
  const keys = useMemo(() => ({ agenda: userKey(user, "agenda"), queue: userKey(user, "queue") }), [user]);

  const saveQueue = useCallback(
    (next: Op[]) => {
      queueRef.current = next;
      setQueue(next);
      void setItem(keys.queue, JSON.stringify(next)).catch(() => {});
    },
    [keys],
  );

  async function fetchAgenda() {
    const data: Agenda = await request("/agenda");
    const time = new Date().toISOString();
    setAgenda(data);
    setOnline(true);
    setStamp(time);
    void setItem(keys.agenda, JSON.stringify({ base, data, time })).catch(() => {});
  }

  /** Sends waiting offline edits, then reloads. Optionally performs one more request first. */
  async function run(path?: string, method?: string, body?: object) {
    if (locked.current) return false;
    locked.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (queueRef.current.length) {
        const { remaining, errors, sent } = await replay(queueRef.current, request, isNetwork);
        saveQueue(remaining);
        if (errors.length) setMessage(errors.join(" "));
        if (remaining.length) throw new NetworkError("offline");
        if (sent && offlineRef.current) setMessage((m) => m || `Back online. Synced ${sent} offline change${sent === 1 ? "" : "s"}.`);
      }
      if (path) await request(path, method, body);
      await fetchAgenda();
      offlineRef.current = false;
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        setMessage(err.message);
        await fetchAgenda().catch(() => setOnline(false));
      } else {
        offlineRef.current = true;
        setOnline(false);
        setMessage(path ? "You're offline. Bookings need a connection, so this wasn't saved." : "You're offline. Showing your last synced agenda.");
      }
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  /** Task changes work offline: shown at once, queued, then synced. */
  function changeTask(op: Op) {
    saveQueue(enqueue(queueRef.current, op));
    void run();
  }
  const addTask = (title: string, due: string | null) => changeTask({ type: "create", id: nextTemp.current--, title, due });
  const updateTask = (id: number, patch: TaskPatch) => changeTask({ type: "update", id, patch });
  const deleteTask = (id: number) => changeTask({ type: "delete", id });

  /** Lightweight check of which slots are taken, used while the Book screen is open. */
  async function refreshAvailability() {
    try {
      const { taken } = await request<{ taken: (Slot & { mine: boolean })[] }>("/availability");
      setOnline(true);
      setAgenda((a) => (a ? { ...a, taken: taken.filter((t) => !t.mine).map(({ room, at }) => ({ room, at })) } : a));
    } catch {
      /* the next full sync will report it */
    }
  }

  // Load this account's cached agenda and waiting edits, then sync.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [rawAgenda, rawQueue] = await Promise.all([getItem(keys.agenda), getItem(keys.queue)]);
        const cached = rawAgenda ? JSON.parse(rawAgenda) : null;
        if (active && cached?.base === base && Array.isArray(cached.data?.slots)) {
          setAgenda({ taken: [], ...cached.data });
          setStamp(cached.time);
        }
        const saved: Op[] = rawQueue ? JSON.parse(rawQueue) : [];
        queueRef.current = saved;
        setQueue(saved);
        nextTemp.current = Math.min(-1, ...saved.map((o) => o.id - 1));
      } catch {}
      if (active) void run();
    })();
    const sub = AppState.addEventListener("change", (state) => state === "active" && void run());
    return () => {
      active = false;
      sub.remove();
    };
  }, [keys]);

  // While edits are waiting, keep trying to reach the server.
  useEffect(() => {
    if (!queue.length || online) return;
    const timer = setInterval(() => void run(), RETRY_MS);
    return () => clearInterval(timer);
  }, [queue.length, online]);

  const view = useMemo(() => (agenda ? applyOps(agenda, queue) : null), [agenda, queue]);

  // Keep phone reminders in step with the agenda.
  useEffect(() => {
    if (!view) return;
    void scheduleAll(remindersOn ? planReminders(view) : []).catch(() => {});
  }, [view, remindersOn]);

  return { agenda: view, pending: queue.length, online, busy, message, stamp, run, addTask, updateTask, deleteTask, refreshAvailability };
}

export type AgendaApi = ReturnType<typeof useAgenda>;
