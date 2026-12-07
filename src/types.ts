export type Task = { id: number; title: string; done: boolean; due: string | null; completed_at?: string | null };
export type Booking = { id: number; room: string; at: string };
export type Slot = { room: string; at: string };
export type User = { id: number | string; name: string; email: string };
export type Agenda = {
  user?: User;
  tasks: Task[];
  bookings: Booking[];
  taken: Slot[];
  rooms: string[];
  slots: string[];
  maxBookings?: number;
};
