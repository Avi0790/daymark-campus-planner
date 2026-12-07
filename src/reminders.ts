// Local notifications on iOS/Android: no server or push service needed.
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { Reminder } from "./reminderPlan";

export const remindersSupported = true;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function askPermission() {
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("reminders", {
      name: "Reminders",
      importance: Notifications.AndroidImportance.HIGH,
    });
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Replaces every scheduled Daymark notification with `plan`. */
export async function scheduleAll(plan: Reminder[]) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of plan)
    await Notifications.scheduleNotificationAsync({
      identifier: r.key,
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: "reminders" },
    });
}

export const clearAll = () => Notifications.cancelAllScheduledNotificationsAsync();
