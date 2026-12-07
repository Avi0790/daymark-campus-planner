import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { dayKey, fromKey, timeOnly, toKey, weekOf } from "../dates";
import { useTheme } from "../theme";
import type { Agenda } from "../types";
import { Button, Detail, Head, styles } from "../ui";
import { TaskRow } from "./TaskRow";
import type { ScreenProps } from "./types";

/** Groups bookings (by local start day) and tasks (by due day) under each day key. */
export function itemsByDay(agenda: Agenda | null, days: string[]) {
  const map = new Map(days.map((d) => [d, { bookings: [] as Agenda["bookings"], tasks: [] as Agenda["tasks"] }]));
  for (const b of agenda?.bookings ?? []) map.get(toKey(new Date(b.at)))?.bookings.push(b);
  for (const t of agenda?.tasks ?? []) if (t.due) map.get(t.due)?.tasks.push(t);
  return map;
}

export default function CalendarScreen({ a }: ScreenProps) {
  const { p } = useTheme();
  const [weeks, setWeeks] = useState(0);
  const [selected, setSelected] = useState(dayKey());
  const days = weekOf(new Date(), weeks);
  const byDay = useMemo(() => itemsByDay(a.agenda, days), [a.agenda, days.join()]);
  const today = dayKey();
  const day = byDay.get(selected) ?? byDay.get(days[0])!;
  const shownKey = byDay.has(selected) ? selected : days[0];
  const range = `${fromKey(days[0]).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${fromKey(days[6]).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;

  const move = (delta: number) => {
    const next = weeks + delta;
    setWeeks(next);
    setSelected(next === 0 ? today : weekOf(new Date(), next)[0]);
  };

  return (
    <>
      <View style={styles.spread}>
        <Button title="‹" label="Previous week" onPress={() => move(-1)} />
        <Text style={{ color: p.ink, fontSize: 17, fontWeight: "700" }} accessibilityRole="header">
          {range}
        </Text>
        <Button title="›" label="Next week" onPress={() => move(1)} />
      </View>
      <View style={{ flexDirection: "row", gap: 4 }} accessibilityRole="tablist">
        {days.map((d) => {
          const items = byDay.get(d)!;
          const count = items.bookings.length + items.tasks.filter((t) => !t.done).length;
          const date = fromKey(d);
          const isSel = d === shownKey;
          return (
            <Pressable
              key={d}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSel }}
              accessibilityLabel={`${date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}${d === today ? ", today" : ""}, ${count} item${count === 1 ? "" : "s"}`}
              onPress={() => setSelected(d)}
              style={{
                flex: 1,
                alignItems: "center",
                paddingVertical: 8,
                borderRadius: 12,
                minHeight: 64,
                backgroundColor: isSel ? p.brand : p.chip,
                borderWidth: d === today ? 2 : 0,
                borderColor: p.brand,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: isSel ? p.onBrand : p.muted }}>
                {date.toLocaleDateString(undefined, { weekday: "narrow" })}
              </Text>
              <Text style={{ fontSize: 18, fontWeight: "700", color: isSel ? p.onBrand : p.ink }}>{date.getDate()}</Text>
              <Text style={{ fontSize: 11, color: isSel ? p.onBrand : p.brand }} importantForAccessibility="no">
                {count ? "●".repeat(Math.min(count, 3)) : " "}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {weeks !== 0 && <Button title="Back to this week" onPress={() => move(-weeks)} />}
      <Head>{fromKey(shownKey).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }).toUpperCase()}</Head>
      {day.bookings.map((b) => (
        <View key={"b" + b.id} style={[styles.row, { borderColor: p.line }]} accessible accessibilityLabel={`${timeOnly(b.at)}, ${b.room} booking`}>
          <Text style={{ width: 76, color: p.brand, fontWeight: "700" }}>{timeOnly(b.at)}</Text>
          <Text style={[styles.rowTitle, { color: p.ink }]}>{b.room}</Text>
        </View>
      ))}
      {day.tasks.map((t) => (
        <TaskRow key={"t" + t.id} task={t} onToggle={() => a.updateTask(t.id, { done: !t.done })} />
      ))}
      {!day.bookings.length && !day.tasks.length && <Detail>Nothing scheduled. Tasks show here on their due date.</Detail>}
    </>
  );
}
