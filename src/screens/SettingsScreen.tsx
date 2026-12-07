import React, { useState } from "react";
import { Text, View } from "react-native";
import { demo } from "../api";
import { useAuth } from "../auth";
import { resetDemo } from "../demoApi";
import { askPermission, remindersSupported } from "../reminders";
import { BOOKING_LEAD_MINUTES, TASK_REMINDER_HOUR } from "../reminderPlan";
import { useTheme, type ThemeMode } from "../theme";
import { Button, Detail, Head, Notice, styles } from "../ui";
import { confirm } from "./TaskRow";

type Props = { remindersOn: boolean; setReminders: (on: boolean) => void; pending: number; onClose: () => void };

export default function SettingsScreen({ remindersOn, setReminders, pending, onClose }: Props) {
  const { p, mode, setMode } = useTheme();
  const { user, logout } = useAuth();
  const [note, setNote] = useState("");
  const hour = new Date(2000, 0, 1, TASK_REMINDER_HOUR).toLocaleTimeString(undefined, { hour: "numeric" });
  return (
    <>
      <Head>ACCOUNT</Head>
      <View accessible>
        <Text style={{ fontSize: 20, color: p.ink, fontWeight: "700" }}>{user?.name}</Text>
        <Detail>{user?.email}</Detail>
      </View>

      <Head>APPEARANCE</Head>
      <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
        {(["system", "light", "dark"] as ThemeMode[]).map((m) => (
          <Button key={m} title={m === "system" ? "Match device" : m[0].toUpperCase() + m.slice(1)} selected={mode === m} onPress={() => setMode(m)} />
        ))}
      </View>

      <Head>REMINDERS</Head>
      {remindersSupported ? (
        <>
          <Detail>
            A notification at {hour} on a task's due day, and {BOOKING_LEAD_MINUTES} minutes before each room booking.
          </Detail>
          <Button
            title={remindersOn ? "Reminders on · turn off" : "Turn on reminders"}
            selected={remindersOn}
            onPress={async () => {
              if (remindersOn) return setReminders(false);
              if (await askPermission()) {
                setReminders(true);
                setNote("");
              } else setNote("Notifications are blocked for Daymark. Allow them in your phone's Settings, then try again.");
            }}
          />
          {!!note && <Notice>{note}</Notice>}
        </>
      ) : (
        <Detail>Reminders work in the iPhone and Android app. Browsers can't send them once the tab is closed.</Detail>
      )}

      {demo && (
        <>
          <Head>DEMO</Head>
          <Button
            title="Reset demo data"
            onPress={() =>
              confirm("Reset all demo data on this device?", async () => {
                await resetDemo();
                await logout();
              }, "Reset")
            }
          />
        </>
      )}

      <Head>SESSION</Head>
      {pending > 0 && <Notice>{pending} change{pending === 1 ? " is" : "s are"} still waiting to sync. Logging out now will discard {pending === 1 ? "it" : "them"}.</Notice>}
      <Button title="Log out" onPress={() => (pending ? confirm("Log out and discard unsynced changes?", () => void logout(), "Log out") : void logout())} />
      <Button title="Done" primary onPress={onClose} />
    </>
  );
}
