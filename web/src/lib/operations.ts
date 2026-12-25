// Every GraphQL operation the web app sends. `npm run codegen` turns these into typed documents in
// src/gql, so a field renamed in api/graphql/schema.graphql becomes a TypeScript error here.
import { graphql } from "../gql";

export const TaskFields = graphql(`
  fragment TaskFields on Task {
    id
    title
    done
    due
    completedAt
  }
`);

export const SignInMutation = graphql(`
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
`);

export const RegisterMutation = graphql(`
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
`);

export const SignOutMutation = graphql(`
  mutation SignOut {
    logout
  }
`);

export const TodayQuery = graphql(`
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
`);

export const TasksQuery = graphql(`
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
`);

export const CreateTaskMutation = graphql(`
  mutation CreateTask($input: CreateTaskInput!) {
    createTask(input: $input) {
      ...TaskFields
    }
  }
`);

export const UpdateTaskMutation = graphql(`
  mutation UpdateTask($id: ID!, $input: UpdateTaskInput!) {
    updateTask(id: $id, input: $input) {
      ...TaskFields
    }
  }
`);

export const DeleteTaskMutation = graphql(`
  mutation DeleteTask($id: ID!) {
    deleteTask(id: $id)
  }
`);

export const RoomsQuery = graphql(`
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
`);

export const BookRoomMutation = graphql(`
  mutation BookRoom($input: BookRoomInput!) {
    bookRoom(input: $input) {
      id
      room
      at
    }
  }
`);

export const CancelBookingMutation = graphql(`
  mutation CancelBooking($id: ID!) {
    cancelBooking(id: $id)
  }
`);

export const StatsQuery = graphql(`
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
`);
