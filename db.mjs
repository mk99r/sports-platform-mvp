import { PGlite } from "@electric-sql/pglite";
import { mkdirSync } from "node:fs";
import pg from "pg";
import { readFileSync } from "node:fs";
import { randomBytes, scryptSync, createHash } from "node:crypto";
export const secret = () => randomBytes(32).toString("hex");
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export function hash(p, s = secret()) {
  return s + ":" + scryptSync(p, s, 64).toString("hex");
}
export const local = !process.env.DATABASE_URL;
if (local && process.env.NODE_ENV === "production")
  throw Error("Set DATABASE_URL");
if (local && !process.env.DATA_DIR) mkdirSync("data", { recursive: true });
const db = local
  ? new PGlite(process.env.DATA_DIR || "./data/club")
  : new pg.Pool({ connectionString: process.env.DATABASE_URL });
export function queries(c) {
  const all = async (sql, ...params) => (await c.query(sql, params)).rows;
  const one = async (...args) => (await all(...args))[0];
  const save = (table, obj, id) => {
    const cols = Object.keys(obj),
      vals = cols.map((_, i) => "$" + (i + 1));
    return one(
      (id
        ? "update " +
          table +
          " set " +
          cols.map((k, i) => k + "=" + vals[i]) +
          " where id=$" +
          (cols.length + 1)
        : "insert into " + table + " (" + cols + ") values (" + vals + ")") +
        " returning *",
      ...Object.values(obj),
      ...(id ? [id] : []),
    );
  };
  return { all, one, save };
}
export async function transaction(fn) {
  if (local) return db.transaction((c) => fn(queries(c)));
  const c = await db.connect();
  try {
    await c.query("begin");
    const v = await fn(queries(c));
    await c.query("commit");
    return v;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
if (
  local &&
  !(await queries(db).one("select to_regclass('public.roles') as r")).r
) {
  await db.exec(
    "begin;" +
      readFileSync("supabase/migrations/001_core.sql", "utf8") +
      "commit;",
  );
  await transaction(async ({ save, all }) => {
    const venue = (
      await save("venues", {
        name: "Kick Sports",
        location: "Ras Al Khaimah, UAE",
      })
    ).id;
    const people = [];
    for (const [i, name] of [
      "Omar Hassan",
      "Layla Ahmed",
      "Sam Khan",
      "Alex Morgan",
      "Rami Ali",
      "Noah Lee",
      "Zain Shah",
      "Yusuf Noor",
      "Adam Jones",
      "Ali Faris",
      "Max Cole",
    ].entries()) {
      const role = ["manager", "admin", "staff", "player"][i] || "player";
      const { id } = await save("profiles", {
        role,
        name,
        email: (i < 4 ? role : "demo" + i) + "@playra.test",
        password: hash("KickDemo!26"),
        sports: "Football",
      });
      if (i === 0 || i === 2)
        await save("venue_members", { player: id, venue, can_score: true });
      people.push(id);
    }
    for (const sport of await all("select * from sports where active")) {
      const facility = (
        await save("facilities", {
          venue,
          sport: sport.id,
          name: {
            Football: "Pitch 01",
            Basketball: "Court 01",
            Cricket: "Ground 01",
          }[sport.name],
          description: "Kick Sports • " + sport.name,
          capacity: 24,
          rate: 300,
          active: true,
        })
      ).id;
      await save("facility_availability", { facility, opens: 6, closes: 24 });
      const football = sport.name === "Football";
      for (let i = 0; i < (football ? 5 : 2); i++) {
        const starts = new Date(Date.now() + 14400000);
        starts.setUTCDate(starts.getUTCDate() + 1 + i);
        starts.setUTCHours(
          (football ? 15 : sport.name === "Cricket" ? 13 : 16) + (i % 2),
          0,
          0,
          0,
        );
        const game = (
          await save("matches", {
            facility,
            creator: people[0],
            kind: "Match",
            format: football
              ? ["5v5", "7v7"][i % 2]
              : sport.name === "Cricket"
                ? "8v8"
                : "3v3",
            starts,
            ends: new Date(+starts + 5400000),
            deadline: new Date(+starts - 3600000),
            minimum: 4,
            capacity: football
              ? 10 + (i % 2) * 4
              : sport.name === "Cricket"
                ? 16
                : 6,
            price: football ? 35 + i * 5 : 30,
            skill: ["All levels", "Intermediate", "Advanced"][i % 3],
            status: "Open",
          })
        ).id;
        await save("staff_assignments", { game, player: people[2] });
        for (const player of people.slice(4, 4 + (football ? 7 - i : 3))) {
          const { id: booking } = await save("bookings", { game, player });
          await save("match_players", { booking });
          await save("payments", {
            booking,
            amount: football ? 35 + i * 5 : 30,
            status: "Paid",
            method: "Test",
          });
        }
      }
    }
  });
}

export const closeDatabase = () => (local ? db.close() : db.end());
