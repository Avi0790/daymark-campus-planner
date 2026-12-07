import type { AgendaApi } from "../agenda";

export const tabs = ["Agenda", "Tasks", "Calendar", "Book", "Insights"] as const;
export type Tab = (typeof tabs)[number];
export type ScreenProps = { a: AgendaApi; go: (tab: Tab) => void };
