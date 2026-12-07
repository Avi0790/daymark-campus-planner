// Browsers can't schedule notifications for a closed tab, so reminders are phone-only.
import type { Reminder } from "./reminderPlan";

export const remindersSupported = false;
export async function askPermission() {
  return false;
}
export async function scheduleAll(_plan: Reminder[]) {}
export async function clearAll() {}
