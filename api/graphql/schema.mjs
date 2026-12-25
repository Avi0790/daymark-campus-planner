// The GraphQL schema, written as SDL. `npm run schema` prints it to api/graphql/schema.graphql, which
// the web app's code generator reads; a test fails if the printed copy falls out of date.
import { buildSchema } from "graphql";

export const typeDefs = /* GraphQL */ `
  """
  A calendar day in YYYY-MM-DD form, for example 2026-12-15.
  """
  scalar Date

  """
  An instant in ISO 8601 form in UTC, for example 2026-12-15T18:00:00.000Z.
  """
  scalar DateTime

  type Query {
    "The signed-in student."
    me: User!
    "Your tasks: open ones first, then by due date. Use first/after to page through them."
    tasks(status: TaskStatus = ALL, first: Int = 50, after: String): TaskConnection!
    "One of your tasks, or null if it does not exist or belongs to someone else."
    task(id: ID!): Task
    "The study rooms, each with its bookable one-hour slots over the next 72 hours."
    rooms: [Room!]!
    "Your upcoming bookings, soonest first."
    myBookings: [Booking!]!
    "How many upcoming bookings one student may hold."
    bookingLimit: Int!
    """
    Your task completion record and how busy the rooms have been. Pass your IANA time zone (for example
    America/Indiana/Indianapolis) so tasks finished late in the evening count on the right day. Defaults to
    the X-Time-Zone request header, then UTC.
    """
    stats(timeZone: String): Stats!
  }

  type Mutation {
    "Create an account. Returns a session token for the Authorization header."
    register(input: RegisterInput!): AuthPayload!
    "Sign in. After five wrong passwords in 15 minutes, further attempts for that email are refused."
    login(input: LoginInput!): AuthPayload!
    "End the current session."
    logout: Boolean!
    createTask(input: CreateTaskInput!): Task!
    "Change any of a task's title, due date or completion. Fields you leave out stay the same."
    updateTask(id: ID!, input: UpdateTaskInput!): Task!
    "Delete a task. Returns its id."
    deleteTask(id: ID!): ID!
    "Book a room for one hour. Fails with code CONFLICT if someone else got the slot first."
    bookRoom(input: BookRoomInput!): Booking!
    "Cancel one of your bookings. Returns its id."
    cancelBooking(id: ID!): ID!
  }

  type User {
    id: ID!
    name: String!
    email: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  enum TaskStatus {
    ALL
    OPEN
    DONE
  }

  type Task {
    id: ID!
    title: String!
    done: Boolean!
    due: Date
    completedAt: DateTime
  }

  type TaskConnection {
    edges: [TaskEdge!]!
    pageInfo: PageInfo!
    "All tasks that match the status filter, across every page."
    totalCount: Int!
  }

  type TaskEdge {
    cursor: String!
    node: Task!
  }

  type PageInfo {
    hasNextPage: Boolean!
    endCursor: String
  }

  type Room {
    name: String!
    "Bookable slots for this room. Taken slots are included so a calendar can show them."
    slots: [Slot!]!
  }

  enum SlotStatus {
    "Nobody has booked it."
    OPEN
    "You booked it."
    MINE
    "Another student booked it. Their name is never shown."
    TAKEN
  }

  type Slot {
    room: String!
    at: DateTime!
    status: SlotStatus!
  }

  type Booking {
    id: ID!
    room: String!
    at: DateTime!
  }

  type Stats {
    tasks: TaskStats!
    "Tasks completed in each of the last six weeks, oldest first. Weeks start on Monday."
    weekly: [WeekCount!]!
    "Hours each room was booked in the last 30 days, by all students."
    rooms: [RoomHours!]!
    "Bookings by hour of day (UTC) in the last 30 days."
    hours: [HourCount!]!
    bookingsLast30Days: Int!
  }

  type TaskStats {
    open: Int!
    completed: Int!
    completedWithDue: Int!
    onTime: Int!
    late: Int!
    overdueOpen: Int!
    "Percentage of dated tasks finished on or before their due date, or null if there are none yet."
    onTimeRate: Int
  }

  type WeekCount {
    week: Date!
    completed: Int!
  }

  type RoomHours {
    room: String!
    hours: Int!
  }

  type HourCount {
    hour: Int!
    count: Int!
  }

  input RegisterInput {
    name: String!
    email: String!
    password: String!
  }

  input LoginInput {
    email: String!
    password: String!
  }

  input CreateTaskInput {
    title: String!
    due: Date
  }

  input UpdateTaskInput {
    title: String
    "Send null to clear the due date."
    due: Date
    done: Boolean
  }

  input BookRoomInput {
    room: String!
    at: DateTime!
  }
`;

export const schema = buildSchema(typeDefs);
