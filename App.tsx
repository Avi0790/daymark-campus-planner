import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useAgenda } from "./src/agenda";
import { demo } from "./src/api";
import { AuthProvider, useAuth } from "./src/auth";
import { when } from "./src/dates";
import { getItem, setItem } from "./src/storage";
import { ThemeProvider, useTheme } from "./src/theme";
import type { User } from "./src/types";
import { Button, Head, Notice, Title } from "./src/ui";
import AgendaScreen from "./src/screens/AgendaScreen";
import BookScreen from "./src/screens/BookScreen";
import CalendarScreen from "./src/screens/CalendarScreen";
import InsightsScreen from "./src/screens/InsightsScreen";
import Login from "./src/screens/Login";
import SettingsScreen from "./src/screens/SettingsScreen";
import TasksScreen from "./src/screens/TasksScreen";
import { tabs, type Tab } from "./src/screens/types";

void SplashScreen.preventAutoHideAsync().catch(() => {});

const titles: Record<Tab, string> = { Agenda: "Your day", Tasks: "Your tasks", Calendar: "Your week", Book: "Book a room", Insights: "Insights" };
const icons: Record<Tab, string> = { Agenda: "◷", Tasks: "☷", Calendar: "▤", Book: "▦", Insights: "▥" };

function Planner({ user }: { user: User }) {
  const { p } = useTheme();
  const [tab, setTab] = useState<Tab>("Agenda");
  const [settings, setSettings] = useState(false);
  const [remindersOn, setRemindersOn] = useState(false);
  useEffect(() => {
    getItem("reminders").then((v) => setRemindersOn(v === "on"));
  }, []);
  const setReminders = (on: boolean) => {
    setRemindersOn(on);
    void setItem("reminders", on ? "on" : "off");
  };
  const a = useAgenda(user, remindersOn);
  const go = (t: Tab) => {
    setSettings(false);
    setTab(t);
  };
  const Screen = { Agenda: AgendaScreen, Tasks: TasksScreen, Calendar: CalendarScreen, Book: BookScreen, Insights: InsightsScreen }[tab];

  return (
    <View style={{ flex: 1, width: "100%", maxWidth: 680, alignSelf: "center" }}>
      <View style={{ padding: 14, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderColor: p.line }}>
        <Text style={{ flex: 1, fontSize: 17, fontWeight: "800", letterSpacing: 2, color: p.brand }} accessibilityRole="header">
          ◉ DAYMARK
        </Text>
        <Button title={a.busy ? "Syncing…" : "Refresh"} disabled={a.busy} onPress={() => void a.run()} />
        <Button title={user.name.split(" ")[0]} label="Account and settings" selected={settings} onPress={() => setSettings(!settings)} />
      </View>
      {demo && (
        <View style={{ paddingHorizontal: 18, paddingVertical: 8, backgroundColor: p.accent }}>
          <Text style={{ color: p.onAccent, fontSize: 13 }}>Live demo · your changes are saved on this device only</Text>
        </View>
      )}
      <ScrollView key={settings ? "settings" : tab} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}>
        <Head>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }).toUpperCase()}</Head>
        <Title>{settings ? "Settings" : titles[tab]}</Title>
        {!a.online && !settings && (
          <Notice>{a.stamp ? "Offline · last synced " + when(a.stamp) : a.busy ? "Connecting to your planner…" : "Can't reach the server. Tap Refresh when you're back online."}</Notice>
        )}
        {a.pending > 0 && !settings && (
          <Notice>
            {a.pending} change{a.pending === 1 ? "" : "s"} waiting to sync.
          </Notice>
        )}
        {!!a.message && !settings && <Notice>{a.message}</Notice>}
        {settings ? (
          <SettingsScreen remindersOn={remindersOn} setReminders={setReminders} pending={a.pending} onClose={() => setSettings(false)} />
        ) : (
          <Screen a={a} go={go} />
        )}
      </ScrollView>
      <View style={{ flexDirection: "row", borderTopWidth: 1, borderColor: p.line, padding: 6, gap: 4 }} accessibilityRole="tablist">
        {tabs.map((t) => {
          const active = t === tab && !settings;
          return (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityLabel={t}
              accessibilityState={{ selected: active }}
              style={{ flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 12, minHeight: 48, backgroundColor: active ? p.accent : "transparent" }}
              onPress={() => go(t)}
            >
              <Text style={{ fontSize: 21, color: active ? p.onAccent : p.brand }} importantForAccessibility="no">
                {icons[t]}
              </Text>
              <Text maxFontSizeMultiplier={1.3} style={{ color: active ? p.onAccent : p.brand, fontSize: 12, fontWeight: "600" }}>
                {t}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Shell() {
  const { p } = useTheme();
  const { status, user } = useAuth();
  useEffect(() => {
    if (status !== "loading") void SplashScreen.hideAsync().catch(() => {});
  }, [status]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }}>
      <StatusBar style={p.name === "dark" ? "light" : "dark"} />
      {status === "signedIn" && user ? <Planner key={user.email} user={user} /> : status === "signedOut" ? <Login /> : null}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
