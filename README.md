# Daymark

![checks](https://github.com/Avi0790/daymark-campus-planner/actions/workflows/check.yml/badge.svg)

**[Try the live demo](https://avi0790.github.io/daymark-campus-planner/)** (runs in your browser, no sign-up)

A campus planner for coursework and study rooms. Students add tasks with due dates, book a study room by
the hour, and see both on one Agenda screen. It runs on iOS, Android and the web from one codebase.

**Tools:** React Native · Expo SDK 58 · TypeScript · Node.js REST API · SQLite · GitHub Actions · EAS Build

![Agenda, Tasks and Book screens](docs/screenshots.png)

## Features

- Tasks with optional due dates. Open tasks are sorted by due date, and the app labels them due today,
  due tomorrow or overdue.
- Study room booking: three rooms, one-hour slots over the next 72 hours, shown in the device's local
  time.
- No double bookings. The database has a unique constraint on room and start time, so if two people book
  the same slot at once, one gets the room and the other gets a "just booked" message (HTTP 409).
- Offline viewing. The last synced agenda is saved on the device (documents folder on phones, local
  storage on the web) and opens without a connection, with a "last synced" time.
- Accessible controls: buttons, checkboxes and tabs have screen-reader roles and 44-point touch targets.

## How it is built

```
App.tsx              three screens: Agenda, Tasks, Book
src/agenda.ts        data hook: fetch, sync, offline cache, error messages
src/demoApi.ts       in-browser copy of the API used by the live demo
api/rules.mjs        rules shared by the server and the demo (rooms, time slots, validation, sorting)
api/server.mjs       Node.js HTTP server with SQLite (node:sqlite), no framework
api/server.test.mjs  API tests with node:test
```

The server and the demo import the same `api/rules.mjs`, so the demo enforces exactly the same validation
and sorting as the real API.

| Endpoint | What it does |
| --- | --- |
| `GET /api/agenda` | Tasks, upcoming bookings, rooms and open time slots |
| `POST /api/tasks` | Create a task: `{ title, due? }` (due is `YYYY-MM-DD` or null) |
| `PATCH /api/tasks/:id` | Update any of `done`, `title`, `due` |
| `DELETE /api/tasks/:id` | Delete a task |
| `POST /api/bookings` | Book a room: `{ room, at }` (UTC start time) |
| `DELETE /api/bookings/:id` | Cancel a booking |

Older databases are upgraded automatically: the server adds the `due` column on startup if it is missing.

## Testing

```sh
npm run typecheck   # TypeScript, strict mode
npm test            # 7 API tests
```

The tests cover creating, completing and deleting tasks; due-date sorting, editing and validation
(rejects dates like 2026-02-30); two simultaneous bookings for the same slot (one 201, one 409);
invalid input; data surviving a restart; and upgrading a database from before due dates existed.

GitHub Actions runs the type check, the tests and a full Expo export (iOS, Android and web) on every push.
A second workflow builds the web demo and publishes it to GitHub Pages.

## Run it locally

Requires Node.js 24.3 or newer.

```sh
npm ci
cp .env.example .env
npm run api          # starts the API on port 4000, data in data/daymark.sqlite
```

In a second terminal, start one client:

| Target | Command | `EXPO_PUBLIC_API_URL` in `.env` |
| --- | --- | --- |
| Browser | `npm run web` | `http://localhost:4000` |
| iOS simulator | `npm run ios` | `http://localhost:4000` |
| Android emulator | `npm run android` | `http://10.0.2.2:4000` |
| Phone with Expo Go | `npm start`, then scan the QR code | `http://YOUR_COMPUTER_LAN_IP:4000` |

For a phone, the phone and computer must be on the same Wi-Fi. To run the browser demo with no API at all:
`EXPO_PUBLIC_DEMO=1 npm run web`.

Native preview builds (Android APK, iOS simulator) can be made with EAS Build from the **Build native
preview** workflow once an `EXPO_TOKEN` secret and an Expo project are set up.

## Limitations

- Everyone connected to the same API shares one set of tasks and bookings. There are no user accounts, so
  the API is meant for a trusted local network. A public version would need sign-in and per-user data.
- The live demo stores its data in your browser, so it is separate for each visitor and resets if browser
  storage is cleared.
- Editing and booking need a connection; offline mode is read-only.

Design wireframes: [docs/wireframes.svg](docs/wireframes.svg) ·
[Figma](https://www.figma.com/design/AjLdC52WLKltFXyOLhRPy2)
