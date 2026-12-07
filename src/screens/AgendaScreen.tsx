import React from "react";
import { Pressable, Text, View } from "react-native";
import { dayKey, when } from "../dates";
import { useTheme } from "../theme";
import { Button, Detail, Head, Hero, styles } from "../ui";
import { TaskRow, confirm } from "./TaskRow";
import type { ScreenProps } from "./types";

export default function AgendaScreen({ a, go }: ScreenProps) {
  const { p } = useTheme();
  const tasks = a.agenda?.tasks ?? [];
  const bookings = a.agenda?.bookings ?? [];
  const open = tasks.filter((t) => !t.done);
  const dueNow = open.filter((t) => t.due && t.due <= dayKey()).length;
  const next = bookings[0];
  return (
    <>
      <Hero label="NEXT RESERVATION" title={next ? next.room : "Room to focus"} detail={next ? when(next.at) : "Reserve an hour for your next study session."}>
        <Pressable accessibilityRole="button" style={{ alignSelf: "flex-start", paddingVertical: 10 }} onPress={() => go("Book")}>
          <Text style={{ color: p.name === "dark" ? p.brand : "#d8e7be", fontWeight: "700" }}>Book a room ↗</Text>
        </Pressable>
      </Hero>
      <View style={styles.spread}>
        <Head>
          OPEN TASKS · {open.length}
          {dueNow ? ` · ${dueNow} DUE NOW` : ""}
        </Head>
        <Button title="Manage tasks" onPress={() => go("Tasks")} />
      </View>
      {open.length ? (
        open.slice(0, 3).map((t) => <TaskRow key={t.id} task={t} onToggle={() => a.updateTask(t.id, { done: !t.done })} />)
      ) : (
        <Detail>No open tasks.</Detail>
      )}
      <Head>UPCOMING BOOKINGS · {bookings.length}</Head>
      {bookings.map((b) => (
        <View key={b.id} style={[styles.row, { borderColor: p.line }]}>
          <View style={styles.grow} accessible accessibilityLabel={`${b.room}, ${when(b.at)}`}>
            <Text style={[styles.rowTitle, { color: p.ink }]}>{b.room}</Text>
            <Detail>{when(b.at)}</Detail>
          </View>
          <Button
            title="Cancel"
            label={`Cancel ${b.room} booking on ${when(b.at)}`}
            disabled={a.busy || !a.online}
            onPress={() => confirm("Cancel this reservation?", () => void a.run("/bookings/" + b.id, "DELETE"), "Cancel booking")}
          />
        </View>
      ))}
      {!bookings.length && <Detail>Your reservations will appear here.</Detail>}
    </>
  );
}
