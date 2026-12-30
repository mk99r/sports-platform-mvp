// Opt-in only. Never fall back to the application connection.
import pg from "pg";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { operate } from "./engine.mjs";
const uri = process.env.PILOT_TEST_DATABASE_URL;
assert(
  uri &&
    uri !== process.env.DATABASE_URL &&
    new URL(uri).pathname === "/playra_test",
  "Set PILOT_TEST_DATABASE_URL to a dedicated playra_test database",
);
process.env.DATABASE_URL = uri;
const { queries, closeDatabase } = await import("./db.mjs");
const schema = "test_" + randomUUID().replaceAll("-", "");
const pool = new pg.Pool({ connectionString: uri, max: 3 });
const setup = await pool.connect();
try {
  await setup.query("create schema " + schema);
  await setup.query("set search_path to " + schema);
  for (const file of readdirSync("supabase/migrations")
    .filter((x) => x.endsWith(".sql"))
    .sort())
    await setup.query(readFileSync("supabase/migrations/" + file, "utf8"));
  const { one, save } = queries(setup);
  const sport = (await one("select id from sports where name='Football'")).id;
  const { id: venue } = await save("venues", {
    name: "Test",
    location: "Test",
  });
  const { id: facility } = await save("facilities", {
    venue,
    sport,
    name: "Test",
    active: true,
    capacity: 2,
  });
  const players = [];
  for (let k = 0; k < 2; k++) {
    const { id } = await save("profiles", {
      email: k + "@example.test",
      password: "disabled",
      name: "Player " + k,
    });
    await save("sport_identities", { player: id, sport, is_primary: true });
    players.push({ id, role: "player" });
  }
  const starts = new Date(Date.now() + 86400000);
  const { id: game } = await save("matches", {
    facility,
    starts,
    ends: new Date(+starts + 3600000),
    deadline: starts,
    kind: "Match",
    format: "Test",
    capacity: 1,
    minimum: 1,
    price: 20,
    status: "Open",
  });
  async function book(actor) {
    const c = await pool.connect();
    try {
      await c.query("begin");
      await c.query("set local search_path to " + schema);
      const result = await operate(
        queries(c),
        actor,
        "join",
        { game, price: 20 },
        assert,
        {},
      );
      await c.query("commit");
      return result;
    } catch (e) {
      await c.query("rollback");
      throw e;
    } finally {
      c.release();
    }
  }
  process.env.DEMO_MODE = "false";
  await assert.rejects(book(players[0]), /Simulated checkout is disabled/);
  assert.equal((await one("select count(*)::int n from bookings")).n, 0);
  process.env.DEMO_MODE = "true";
  const attempts = await Promise.allSettled(players.map(book));
  assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1);
  assert.match(
    attempts.find((a) => a.status === "rejected").reason.message,
    /Availability changed/,
  );
  assert.equal(
    (
      await one(
        "select count(*)::int n from bookings b join payments p on p.booking=b.id join sport_identities i on i.id=b.identity_id and i.player=b.player where i.sport=$1 and p.status='Paid'",
        sport,
      )
    ).n,
    1,
  );
  console.log(
    "PASS PostgreSQL migrations, checkout rollback and independent last-place race",
  );
} finally {
  try {
    await setup.query("drop schema if exists " + schema + " cascade");
  } finally {
    setup.release();
    await pool.end();
    await closeDatabase();
  }
}
