import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { dayKey, dayName } from "../dates";
import { Button, Detail, Field, Head, styles } from "../ui";
import { TaskRow } from "./TaskRow";
import type { ScreenProps } from "./types";

const dueChoices = () => [
  { key: "", label: "No date" },
  { key: dayKey(0), label: "Today" },
  { key: dayKey(1), label: "Tomorrow" },
  ...[2, 3, 4, 5, 6, 7, 14].map((n) => ({ key: dayKey(n), label: dayName(dayKey(n)) })),
];

export default function TasksScreen({ a }: ScreenProps) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const tasks = a.agenda?.tasks ?? [];
  const add = () => {
    if (!title.trim()) return;
    a.addTask(title.trim(), due || null);
    setTitle("");
    setDue("");
  };
  return (
    <>
      <Field label="New task" placeholder="What needs to get done?" value={title} onChangeText={setTitle} maxLength={120} returnKeyType="done" onSubmitEditing={add} />
      <Head>DUE</Head>
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.strip} accessibilityLabel="Due date choices">
        {dueChoices().map((c) => (
          <Button key={c.label} title={c.label} selected={due === c.key} label={`Due ${c.label}`} onPress={() => setDue(c.key)} />
        ))}
      </ScrollView>
      <Button title="Add task" primary disabled={!title.trim() || !a.agenda} onPress={add} />
      {!a.online && <Detail>You're offline. New tasks and changes are saved on this device and sync when you reconnect.</Detail>}
      {([false, true] as const).map((done) => {
        const list = tasks.filter((t) => t.done === done);
        return (
          <View key={String(done)} style={{ gap: 6, marginTop: 8 }}>
            <Head>
              {done ? "COMPLETE" : "OPEN"} · {list.length}
            </Head>
            {list.map((t) => (
              <TaskRow key={t.id} task={t} onToggle={() => a.updateTask(t.id, { done: !t.done })} onDelete={() => a.deleteTask(t.id)} />
            ))}
          </View>
        );
      })}
    </>
  );
}
