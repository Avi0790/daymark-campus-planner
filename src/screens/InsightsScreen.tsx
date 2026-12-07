import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import type { Stats } from "../../api/rules.mjs";
import { request } from "../api";
import { fromKey, localHourLabel } from "../dates";
import { useTheme } from "../theme";
import { Button, Detail, Head, Notice, serif } from "../ui";
import type { ScreenProps } from "./types";

function Bars({ rows, unit }: { rows: { label: string; value: number }[]; unit: string }) {
  const { p } = useTheme();
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <View style={{ gap: 8 }}>
      {rows.map((r) => (
        <View key={r.label} style={{ flexDirection: "row", alignItems: "center", gap: 10 }} accessible accessibilityLabel={`${r.label}: ${r.value} ${unit}`}>
          <Text style={{ width: 92, color: p.ink, fontSize: 14 }} numberOfLines={1}>
            {r.label}
          </Text>
          <View style={{ flex: 1, height: 18, backgroundColor: p.chip, borderRadius: 6, overflow: "hidden" }}>
            <View style={{ width: `${(r.value / max) * 100}%`, height: "100%", backgroundColor: p.brand, borderRadius: 6 }} />
          </View>
          <Text style={{ width: 34, textAlign: "right", color: p.ink, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{r.value}</Text>
        </View>
      ))}
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const { p } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: p.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: p.line }} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={{ fontFamily: serif, fontSize: 30, color: p.ink }}>{value}</Text>
      <Text style={{ color: p.muted, fontSize: 13 }}>{label}</Text>
    </View>
  );
}

export default function InsightsScreen({ a }: ScreenProps) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  async function load() {
    setError("");
    try {
      setStats(await request<Stats>("/stats"));
    } catch {
      setError("Insights need a connection. Reconnect and try again.");
    }
  }
  // Reload whenever tasks change (completing one moves the numbers).
  const signature = a.agenda?.tasks.map((t) => `${t.id}${t.done}`).join() ?? "";
  useEffect(() => {
    void load();
  }, [signature]);

  if (!stats) return error ? <><Notice>{error}</Notice><Button title="Try again" onPress={() => void load()} /></> : <Detail>Loading insights…</Detail>;
  const t = stats.tasks;
  const busiest = [...stats.hours].sort((x, y) => y.count - x.count)[0];
  return (
    <>
      {!!error && <Notice>{error}</Notice>}
      <Head>YOUR TASKS</Head>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Stat value={t.onTimeRate === null ? "–" : t.onTimeRate + "%"} label="finished on time" />
        <Stat value={String(t.completed)} label="tasks done" />
        <Stat value={String(t.overdueOpen)} label="overdue now" />
      </View>
      <Detail>
        {t.completedWithDue
          ? `${t.onTime} of ${t.completedWithDue} tasks with a due date were finished on or before the day.`
          : "Finish a task that has a due date to see your on-time rate."}
      </Detail>
      <Head>TASKS COMPLETED PER WEEK</Head>
      <Bars unit="tasks" rows={stats.weekly.map((w) => ({ label: fromKey(w.week).toLocaleDateString(undefined, { month: "short", day: "numeric" }), value: w.completed }))} />
      <Head>ROOM DEMAND · ALL STUDENTS · LAST 30 DAYS</Head>
      <Bars unit="hours booked" rows={stats.rooms.map((r) => ({ label: r.room, value: r.hours }))} />
      <Head>BUSIEST TIMES</Head>
      {stats.hours.length ? (
        <>
          <Bars unit="bookings" rows={stats.hours.map((h) => ({ label: localHourLabel(h.hour), value: h.count }))} />
          {busiest && <Detail>Rooms are busiest at {localHourLabel(busiest.hour)} your time. Book early for that slot.</Detail>}
        </>
      ) : (
        <Detail>No bookings in the last 30 days yet.</Detail>
      )}
    </>
  );
}
