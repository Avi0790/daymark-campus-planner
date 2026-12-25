import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { hashPassword, makeApi } from "./server.mjs";
import { schedule } from "./rules.mjs";

// Settings (all optional):
//   PORT             port to listen on (default 4000)
//   DB_PATH          SQLite file (default data/daymark.sqlite)
//   ALLOWED_ORIGINS  comma-separated browser origins allowed to call the API, e.g. https://avi0790.github.io
//   SEED_DEMO=1      create a demo account (demo@daymark.app) with sample data if it doesn't exist
//   DEMO_PASSWORD    password for that account (default daymark-demo)
const port = Number(process.env.PORT || 4000);
const file = process.env.DB_PATH || "data/daymark.sqlite";
mkdirSync(dirname(file), { recursive: true });
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "").split(",").map((o) => o.trim()).filter(Boolean);
const server = makeApi(file, Date.now, { allowedOrigins });

if (process.env.SEED_DEMO === "1") await seedDemo(server.db);

server.listen(port, "0.0.0.0", () => console.log("Daymark API listening on port", port));

async function seedDemo(db) {
  const email = "demo@daymark.app";
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) return;
  const now = Date.now();
  const day = (offset) => new Date(now + offset * 86400000).toISOString().slice(0, 10);
  const stamp = (offset) => new Date(now + offset * 86400000).toISOString();
  const user = Number(
    db.prepare("INSERT INTO users(name, email, password, created_at) VALUES (?, ?, ?, ?)")
      .run("Demo Student", email, await hashPassword(process.env.DEMO_PASSWORD || "daymark-demo"), stamp(-40))
      .lastInsertRowid,
  );
  const task = db.prepare("INSERT INTO tasks(title, due, done, completed_at, user_id) VALUES (?, ?, ?, ?, ?)");
  task.run("Finish CS 4113 problem set", day(0), 0, null, user);
  task.run("Review capstone proposal with team", day(1), 0, null, user);
  task.run("Study for UNIX final", day(4), 0, null, user);
  task.run("Email advisor about spring schedule", null, 0, null, user);
  [[-3, -3], [-6, -5], [-9, -10], [-13, -13], [-17, -16], [-20, -22], [-26, -26], [-30, -31]].forEach(([due, done], i) =>
    // Finished at 18:00 UTC, which is the same calendar day from Hawaii to Nepal.
    task.run(`Weekly reading quiz ${i + 1}`, day(due), 1, day(done) + "T18:00:00.000Z", user),
  );
  // Past room use from other students, so the Insights screen has something to show.
  const booking = db.prepare("INSERT OR IGNORE INTO bookings(room, at, user_id) VALUES (?, ?, ?)");
  const rooms = ["Studio A", "Studio B", "Quiet Room"];
  for (let i = 1; i <= 28; i++) {
    for (const hour of [15, 18, 19, 20]) {
      if ((i * hour) % 3 === 0) continue;
      const at = new Date(now - i * 86400000);
      at.setUTCHours(hour, 0, 0, 0);
      booking.run(rooms[(i + hour) % 3], at.toISOString(), 0);
    }
  }
  const slots = schedule(now);
  if (slots[3]) booking.run("Quiet Room", slots[3], user);
}
