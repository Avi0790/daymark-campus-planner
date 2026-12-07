import React from "react";
import { Alert, Platform, Pressable, Text, View } from "react-native";
import { dayKey, dayName } from "../dates";
import { useTheme, type Palette } from "../theme";
import type { Task } from "../types";
import { Button, styles } from "../ui";

export function dueLabel(t: Task, p: Palette) {
  if (!t.due) return null;
  const today = dayKey();
  if (t.done) return { text: "Due " + dayName(t.due), tone: p.muted };
  if (t.due < today) return { text: "Overdue · " + dayName(t.due), tone: p.danger };
  if (t.due === today) return { text: "Due today", tone: p.warn };
  if (t.due === dayKey(1)) return { text: "Due tomorrow", tone: p.brand };
  return { text: "Due " + dayName(t.due), tone: p.brand };
}

export function confirm(title: string, action: () => void, confirmText = "Remove") {
  if (Platform.OS === "web") {
    if (globalThis.confirm(title)) action();
  } else
    Alert.alert(title, undefined, [
      { text: "Keep", style: "cancel" },
      { text: confirmText, style: "destructive", onPress: action },
    ]);
}

export function TaskRow({ task, onToggle, onDelete }: { task: Task; onToggle: () => void; onDelete?: () => void }) {
  const { p } = useTheme();
  const due = dueLabel(task, p);
  const unsynced = task.id < 0;
  return (
    <View style={[styles.row, { borderColor: p.line }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={task.title + (due ? ", " + due.text : "") + (unsynced ? ", not synced yet" : "")}
        accessibilityState={{ checked: task.done }}
        accessibilityHint={task.done ? "Marks the task as not done" : "Marks the task as done"}
        style={{ flex: 1, flexDirection: "row", gap: 12, alignItems: "center", minHeight: 44 }}
        onPress={onToggle}
      >
        <Text style={{ color: p.brand, fontSize: 26 }} importantForAccessibility="no">
          {task.done ? "☑" : "□"}
        </Text>
        <View style={styles.grow}>
          <Text style={[styles.rowTitle, { color: task.done ? p.muted : p.ink }, task.done && { textDecorationLine: "line-through" }]}>{task.title}</Text>
          {due && <Text style={{ fontSize: 13, fontWeight: "600", marginTop: 2, color: due.tone }}>{due.text}</Text>}
          {unsynced && <Text style={{ fontSize: 12, color: p.muted }}>Waiting to sync</Text>}
        </View>
      </Pressable>
      {onDelete && <Button title="Delete" label={"Delete " + task.title} onPress={() => confirm("Delete this task?", onDelete, "Delete")} />}
    </View>
  );
}
