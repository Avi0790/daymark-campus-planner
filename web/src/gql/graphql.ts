/* eslint-disable */
import type { DocumentTypeDecoration } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
export type BookRoomInput = {
  at: string;
  room: string;
};

export type CreateTaskInput = {
  due?: string | null | undefined;
  title: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type RegisterInput = {
  email: string;
  name: string;
  password: string;
};

export type SlotStatus =
  /** You booked it. */
  | 'MINE'
  /** Nobody has booked it. */
  | 'OPEN'
  /** Another student booked it. Their name is never shown. */
  | 'TAKEN';

export type TaskStatus =
  | 'ALL'
  | 'DONE'
  | 'OPEN';

export type UpdateTaskInput = {
  done?: boolean | null | undefined;
  /** Send null to clear the due date. */
  due?: string | null | undefined;
  title?: string | null | undefined;
};

export type TaskFieldsFragment = { id: string, title: string, done: boolean, due: string | null, completedAt: string | null };

export type SignInMutationVariables = Exact<{
  input: LoginInput;
}>;


export type SignInMutation = { login: { token: string, user: { id: string, name: string, email: string } } };

export type RegisterMutationVariables = Exact<{
  input: RegisterInput;
}>;


export type RegisterMutation = { register: { token: string, user: { id: string, name: string, email: string } } };

export type SignOutMutationVariables = Exact<{ [key: string]: never; }>;


export type SignOutMutation = { logout: boolean };

export type TodayQueryVariables = Exact<{ [key: string]: never; }>;


export type TodayQuery = { bookingLimit: number, me: { id: string, name: string }, tasks: { totalCount: number, edges: Array<{ node: { id: string, title: string, done: boolean, due: string | null, completedAt: string | null } }> }, myBookings: Array<{ id: string, room: string, at: string }> };

export type TasksQueryVariables = Exact<{
  status: TaskStatus;
  first: number;
  after?: string | null | undefined;
}>;


export type TasksQuery = { tasks: { totalCount: number, pageInfo: { hasNextPage: boolean, endCursor: string | null }, edges: Array<{ cursor: string, node: { id: string, title: string, done: boolean, due: string | null, completedAt: string | null } }> } };

export type CreateTaskMutationVariables = Exact<{
  input: CreateTaskInput;
}>;


export type CreateTaskMutation = { createTask: { id: string, title: string, done: boolean, due: string | null, completedAt: string | null } };

export type UpdateTaskMutationVariables = Exact<{
  id: string | number;
  input: UpdateTaskInput;
}>;


export type UpdateTaskMutation = { updateTask: { id: string, title: string, done: boolean, due: string | null, completedAt: string | null } };

export type DeleteTaskMutationVariables = Exact<{
  id: string | number;
}>;


export type DeleteTaskMutation = { deleteTask: string };

export type RoomsQueryVariables = Exact<{ [key: string]: never; }>;


export type RoomsQuery = { bookingLimit: number, rooms: Array<{ name: string, slots: Array<{ at: string, status: SlotStatus }> }>, myBookings: Array<{ id: string, room: string, at: string }> };

export type BookRoomMutationVariables = Exact<{
  input: BookRoomInput;
}>;


export type BookRoomMutation = { bookRoom: { id: string, room: string, at: string } };

export type CancelBookingMutationVariables = Exact<{
  id: string | number;
}>;


export type CancelBookingMutation = { cancelBooking: string };

export type StatsQueryVariables = Exact<{
  timeZone?: string | null | undefined;
}>;


export type StatsQuery = { stats: { bookingsLast30Days: number, tasks: { open: number, completed: number, completedWithDue: number, onTime: number, late: number, overdueOpen: number, onTimeRate: number | null }, weekly: Array<{ week: string, completed: number }>, rooms: Array<{ room: string, hours: number }>, hours: Array<{ hour: number, count: number }> } };

export class TypedDocumentString<TResult, TVariables>
  extends String
  implements DocumentTypeDecoration<TResult, TVariables>
{
  __apiType?: NonNullable<DocumentTypeDecoration<TResult, TVariables>['__apiType']>;
  private value: string;
  public __meta__?: Record<string, any> | undefined;

  constructor(value: string, __meta__?: Record<string, any> | undefined) {
    super(value);
    this.value = value;
    this.__meta__ = __meta__;
  }

  override toString(): string & DocumentTypeDecoration<TResult, TVariables> {
    return this.value;
  }
}
export const TaskFieldsFragmentDoc = new TypedDocumentString(`
    fragment TaskFields on Task {
  id
  title
  done
  due
  completedAt
}
    `, {"fragmentName":"TaskFields"}) as unknown as TypedDocumentString<TaskFieldsFragment, unknown>;
export const SignInDocument = new TypedDocumentString(`
    mutation SignIn($input: LoginInput!) {
  login(input: $input) {
    token
    user {
      id
      name
      email
    }
  }
}
    `) as unknown as TypedDocumentString<SignInMutation, SignInMutationVariables>;
export const RegisterDocument = new TypedDocumentString(`
    mutation Register($input: RegisterInput!) {
  register(input: $input) {
    token
    user {
      id
      name
      email
    }
  }
}
    `) as unknown as TypedDocumentString<RegisterMutation, RegisterMutationVariables>;
export const SignOutDocument = new TypedDocumentString(`
    mutation SignOut {
  logout
}
    `) as unknown as TypedDocumentString<SignOutMutation, SignOutMutationVariables>;
export const TodayDocument = new TypedDocumentString(`
    query Today {
  me {
    id
    name
  }
  tasks(status: OPEN, first: 6) {
    totalCount
    edges {
      node {
        ...TaskFields
      }
    }
  }
  myBookings {
    id
    room
    at
  }
  bookingLimit
}
    fragment TaskFields on Task {
  id
  title
  done
  due
  completedAt
}`) as unknown as TypedDocumentString<TodayQuery, TodayQueryVariables>;
export const TasksDocument = new TypedDocumentString(`
    query Tasks($status: TaskStatus!, $first: Int!, $after: String) {
  tasks(status: $status, first: $first, after: $after) {
    totalCount
    pageInfo {
      hasNextPage
      endCursor
    }
    edges {
      cursor
      node {
        ...TaskFields
      }
    }
  }
}
    fragment TaskFields on Task {
  id
  title
  done
  due
  completedAt
}`) as unknown as TypedDocumentString<TasksQuery, TasksQueryVariables>;
export const CreateTaskDocument = new TypedDocumentString(`
    mutation CreateTask($input: CreateTaskInput!) {
  createTask(input: $input) {
    ...TaskFields
  }
}
    fragment TaskFields on Task {
  id
  title
  done
  due
  completedAt
}`) as unknown as TypedDocumentString<CreateTaskMutation, CreateTaskMutationVariables>;
export const UpdateTaskDocument = new TypedDocumentString(`
    mutation UpdateTask($id: ID!, $input: UpdateTaskInput!) {
  updateTask(id: $id, input: $input) {
    ...TaskFields
  }
}
    fragment TaskFields on Task {
  id
  title
  done
  due
  completedAt
}`) as unknown as TypedDocumentString<UpdateTaskMutation, UpdateTaskMutationVariables>;
export const DeleteTaskDocument = new TypedDocumentString(`
    mutation DeleteTask($id: ID!) {
  deleteTask(id: $id)
}
    `) as unknown as TypedDocumentString<DeleteTaskMutation, DeleteTaskMutationVariables>;
export const RoomsDocument = new TypedDocumentString(`
    query Rooms {
  rooms {
    name
    slots {
      at
      status
    }
  }
  myBookings {
    id
    room
    at
  }
  bookingLimit
}
    `) as unknown as TypedDocumentString<RoomsQuery, RoomsQueryVariables>;
export const BookRoomDocument = new TypedDocumentString(`
    mutation BookRoom($input: BookRoomInput!) {
  bookRoom(input: $input) {
    id
    room
    at
  }
}
    `) as unknown as TypedDocumentString<BookRoomMutation, BookRoomMutationVariables>;
export const CancelBookingDocument = new TypedDocumentString(`
    mutation CancelBooking($id: ID!) {
  cancelBooking(id: $id)
}
    `) as unknown as TypedDocumentString<CancelBookingMutation, CancelBookingMutationVariables>;
export const StatsDocument = new TypedDocumentString(`
    query Stats($timeZone: String) {
  stats(timeZone: $timeZone) {
    tasks {
      open
      completed
      completedWithDue
      onTime
      late
      overdueOpen
      onTimeRate
    }
    weekly {
      week
      completed
    }
    rooms {
      room
      hours
    }
    hours {
      hour
      count
    }
    bookingsLast30Days
  }
}
    `) as unknown as TypedDocumentString<StatsQuery, StatsQueryVariables>;