# Daymark

![checks](https://github.com/Avi0790/daymark-campus-planner/actions/workflows/check.yml/badge.svg)
![app test coverage](https://img.shields.io/badge/app%20test%20coverage-90%25%20lines-2f6f4f)

**[Try the live demo](https://avi0790.github.io/daymark-campus-planner/)** (runs in your browser: tap "Use the demo account")
· **[Download the Android app](https://github.com/Avi0790/daymark-campus-planner/releases/latest)**

A campus planner for coursework and study rooms. Students sign in, add tasks with due dates, book a study room
by the hour, see everything on a weekly calendar, and get a reminder before things are due. It runs on iOS,
Android and the web from one TypeScript codebase, backed by a small Node.js API.

**Tools:** React Native · Expo SDK 58 · TypeScript · Node.js (http, crypto, sqlite) · SQLite · Jest ·
React Native Testing Library · node:test · Docker · GitHub Actions

![Agenda, Calendar, Book and Insights screens, plus the Agenda in dark mode](docs/screenshots.png)

## Features

- **Accounts.** Sign up and log in with email and password. Passwords are hashed with scrypt and a random salt,
  sessions are random tokens stored as SHA-256 hashes and expire after 30 days, and after five wrong passwords
  in 15 minutes, further attempts for that email are refused until the 15 minutes are up. On phones the token is kept in the iOS Keychain / Android Keystore. Each student
  only sees and changes their own tasks and bookings.
- **Tasks with due dates.** Open tasks are sorted by due date and labelled due today, due tomorrow or overdue.
- **Study room booking.** Three rooms, one-hour slots over the next 72 hours, shown in local time, with a limit
  of three upcoming bookings per student.
- **Live availability.** While the Book screen is open it checks every 10 seconds which slots other students
  have taken, so they disappear before you try to book them. If the slot you picked is taken, the app tells you
  right away. The database still has a unique constraint on room and time, so two people booking the same slot
  at the same moment get one 201 and one 409.
- **Weekly calendar.** Monday-to-Sunday view with a dot for each booking and task, and a list for the chosen day.
- **Reminders.** Local notifications at 9:00 on a task's due day and 15 minutes before each booking. They are
  rescheduled whenever the agenda changes, need no push server, and can be turned off in Settings.
- **Offline edits.** Without a connection you can still add, complete, edit and delete tasks. Changes show at
  once, are saved on the device, and are sent in order when the server is reachable again. A task created
  offline gets a temporary ID that is swapped for the real one during sync. Bookings need a connection, because
  only the server can promise a room.
- **Insights.** On-time completion rate, tasks completed per week, room demand across all students over the
  last 30 days, and the busiest hours (converted to your time zone). Other students' bookings are counted
  without names.
- **Dark mode.** Follows the phone's setting, or choose Light or Dark in Settings.
- **Accessibility.** Every control has a screen-reader role and label, touch targets are at least 44 points,
  status messages are announced, and a test checks that every text colour pair meets WCAG AA contrast (4.5:1)
  in both themes.

## How it is built

```
App.tsx                   sign-in gate, top bar, tab bar
src/screens/              Login, Agenda, Tasks, Calendar, Book, Insights, Settings
src/agenda.ts             data hook: sync, offline queue, live availability, reminders
src/offline.ts            offline edit queue: fold, apply, replay (pure functions)
src/reminderPlan.ts       which notifications should exist for an agenda (pure)
src/auth.tsx              login state and token storage
src/api.ts                fetch wrapper: token, timeouts, error types
src/demoApi.ts            on-device copy of the API for the web demo and the demo APK
src/theme.tsx             light and dark palettes, contrast checker
api/rules.mjs             rules shared by the server and the demo (rooms, slots, validation, stats)
api/server.mjs            Node.js HTTP server, SQLite, no framework and no npm dependencies
```

The server and the demo import the same `api/rules.mjs`, so the demo enforces the same validation, booking
limit and statistics as the real API.

| Endpoint | What it does |
| --- | --- |
| `POST /api/auth/register` | Create an account: `{ name, email, password }`, returns a token |
| `POST /api/auth/login` | Log in, returns a token |
| `POST /api/auth/logout` | End this session |
| `GET /api/agenda` | Your tasks and bookings, plus rooms, open slots and slots taken by others |
| `GET /api/availability` | Just the taken slots (polled by the Book screen) |
| `GET /api/stats` | Numbers for the Insights screen |
| `POST /api/tasks` · `PATCH /api/tasks/:id` · `DELETE /api/tasks/:id` | Manage your tasks |
| `POST /api/bookings` · `DELETE /api/bookings/:id` | Book or cancel a room |
| `GET /api/health` | For the hosting platform's health check |

Every endpoint except register, login and health needs `Authorization: Bearer <token>`. Databases from
earlier versions are upgraded on startup (new columns are added; rows from before accounts existed stay hidden).

## Testing

```sh
npm run typecheck   # TypeScript, strict mode
npm test            # 16 API tests (node:test) + 55 app tests (Jest)
npm run coverage    # app coverage report
```

API tests start a real server on a random port and cover sign-up, login, logout, session expiry, the login
lockout, students not seeing each other's data, simultaneous bookings, the three-booking limit, CORS,
statistics, and upgrading an old database.

App tests cover the offline queue (including a task created and deleted offline, and edits the server rejects),
the sync hook going offline and back online, reminder timing, calendar weeks across month and year boundaries,
colour contrast, the fetch wrapper, and the screens. One test drives the whole app: log in, add and complete a
task, book a room, open every tab, switch to dark mode, turn on reminders and log out.

GitHub Actions runs all of this on every push, builds the iOS, Android and web bundles, builds the API's Docker
image, and posts the coverage numbers to the run summary.

## Run it locally

Requires Node.js 24.3 or newer.

```sh
npm ci
cp .env.example .env
SEED_DEMO=1 npm run api   # API on port 4000, with a demo account (demo@daymark.app / daymark-demo)
```

In a second terminal, start one client:

| Target | Command | `EXPO_PUBLIC_API_URL` in `.env` |
| --- | --- | --- |
| Browser | `npm run web` | `http://localhost:4000` |
| iOS simulator | `npm run ios` | `http://localhost:4000` |
| Android emulator | `npm run android` | `http://10.0.2.2:4000` |
| Phone with Expo Go | `npm start` | `http://<your computer's LAN IP>:4000` |

## Deploying the API

The repo includes a `Dockerfile` and a Render blueprint (`render.yaml`). On Render: New → Blueprint → pick this
repository. Settings are environment variables:

| Variable | Meaning |
| --- | --- |
| `DB_PATH` | SQLite file (default `data/daymark.sqlite`; `/data/daymark.sqlite` in Docker) |
| `ALLOWED_ORIGINS` | Browser sites allowed to call the API, comma-separated |
| `SEED_DEMO=1` | Create the demo account with sample data if it doesn't exist |

Render's free plan has no persistent disk, so the database starts fresh after each restart and the demo account
is recreated. For real use, attach a disk at `/data` or move to a hosted database.

## Android app

`.github/workflows/release-android.yml` builds an APK when a version tag is pushed
(`git tag v2.0.0 && git push origin v2.0.0`) and attaches it to a GitHub release. If the repository variable
`API_URL` is set, the app uses that server; otherwise it is built in demo mode and works fully on the phone.
