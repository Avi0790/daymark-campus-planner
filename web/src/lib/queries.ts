import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import type { TaskFieldsFragment, TaskStatus, TasksQuery as TasksResult, TodayQuery as TodayResult } from "../gql/graphql";
import { execute, timeZone } from "./client";
import {
  BookRoomMutation,
  CancelBookingMutation,
  CreateTaskMutation,
  DeleteTaskMutation,
  RoomsQuery,
  StatsQuery,
  TasksQuery,
  TodayQuery,
  UpdateTaskMutation,
} from "./operations";

export const keys = {
  today: ["today"] as const,
  tasks: (status: TaskStatus) => ["tasks", status] as const,
  rooms: ["rooms"] as const,
  stats: ["stats"] as const,
};

const PAGE = 20;

export const useToday = () => useQuery({ queryKey: keys.today, queryFn: () => execute(TodayQuery) });

export function useTasks(status: TaskStatus) {
  return useInfiniteQuery({
    queryKey: keys.tasks(status),
    queryFn: ({ pageParam }) => execute(TasksQuery, { status, first: PAGE, after: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.tasks.pageInfo.hasNextPage ? last.tasks.pageInfo.endCursor : null),
  });
}

/** Rooms refresh every 15 seconds while the page is open, so slots other students take disappear. */
export const useRooms = () => useQuery({ queryKey: keys.rooms, queryFn: () => execute(RoomsQuery), refetchInterval: 15000 });

export const useStats = () => useQuery({ queryKey: keys.stats, queryFn: () => execute(StatsQuery, { timeZone: timeZone() }) });

/** Anything that changes tasks makes every task view and the stats refetch. */
function useInvalidateTasks() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["tasks"] }),
      client.invalidateQueries({ queryKey: keys.today }),
      client.invalidateQueries({ queryKey: keys.stats }),
    ]);
}

export function useCreateTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (input: { title: string; due?: string | null }) => execute(CreateTaskMutation, { input }),
    onSuccess: invalidate,
  });
}

type TaskPages = InfiniteData<TasksResult, string | null>;

/**
 * Ticking a task updates every cached list at once (optimistic), then rolls back if the server refuses.
 * That keeps the checkbox instant even on a slow connection.
 */
export function useToggleTask() {
  const client = useQueryClient();
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => execute(UpdateTaskMutation, { id, input: { done } }),
    onMutate: async ({ id, done }) => {
      await Promise.all([client.cancelQueries({ queryKey: ["tasks"] }), client.cancelQueries({ queryKey: keys.today })]);
      const snapshot = [
        ...client.getQueriesData<TaskPages>({ queryKey: ["tasks"] }),
        ...client.getQueriesData<TodayResult>({ queryKey: keys.today }),
      ];
      const patch = (task: TaskFieldsFragment) => (task.id === id ? { ...task, done } : task);
      client.setQueryData<TodayResult>(keys.today, (data) =>
        data && { ...data, tasks: { ...data.tasks, edges: data.tasks.edges.map((e) => ({ node: patch(e.node) })) } },
      );
      client.setQueriesData<TaskPages>({ queryKey: ["tasks"] }, (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            tasks: { ...page.tasks, edges: page.tasks.edges.map((e) => ({ ...e, node: patch(e.node) })) },
          })),
        },
      );
      return { snapshot };
    },
    onError: (_error, _vars, context) => context?.snapshot.forEach(([key, data]) => client.setQueryData(key, data)),
    onSettled: invalidate,
  });
}

export function useEditTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: ({ id, title, due }: { id: string; title?: string; due?: string | null }) =>
      execute(UpdateTaskMutation, { id, input: { title, due } }),
    onSuccess: invalidate,
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({ mutationFn: (id: string) => execute(DeleteTaskMutation, { id }), onSuccess: invalidate });
}

function useInvalidateRooms() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: keys.rooms }),
      client.invalidateQueries({ queryKey: keys.today }),
      client.invalidateQueries({ queryKey: keys.stats }),
    ]);
}

export function useBookRoom() {
  const invalidate = useInvalidateRooms();
  return useMutation({
    mutationFn: (input: { room: string; at: string }) => execute(BookRoomMutation, { input }),
    // Refetch on failure too: a CONFLICT means the grid is stale.
    onSettled: invalidate,
  });
}

export function useCancelBooking() {
  const invalidate = useInvalidateRooms();
  return useMutation({ mutationFn: (id: string) => execute(CancelBookingMutation, { id }), onSettled: invalidate });
}
