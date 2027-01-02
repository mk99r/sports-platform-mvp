import assert from "node:assert/strict";
import { createServer } from "node:http";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import handler from "./api/index.mjs";
delete process.env.DATABASE_URL;
delete process.env.PLAYRA_INIT_EMPTY_DB;
const { initialize } = await import("./setup-postgres.mjs");
const db = new PGlite("memory://");
const client = {
  query: async (sql) =>
    sql.startsWith("select") ? db.query(sql) : db.exec(sql),
};
try {
  await db.exec("create table existing_data(id int)");
  await assert.rejects(initialize(client), { code: "NONEMPTY_SCHEMA" });
  await db.exec("drop table existing_data");
  assert.equal(await initialize(client), true);
  assert.equal(await initialize(client), false);
  assert.equal(
    (await db.query("select id from sports where active")).rows.length,
    5,
  );
  console.log("PASS empty initialization, repeat and nonempty guard");
} catch (error) {
  await db.close();
  throw error;
}
process.env.VERCEL = "1";
process.env.VERCEL_URL = "playra-test.vercel.app";
const server = createServer(handler);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port + "/api";
const state = (origin) =>
  fetch(url, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "state" }),
  });
try {
  const missing = await state("https://playra-test.vercel.app");
  assert.equal(missing.status, 503);
  assert.match((await missing.json()).error, /setup pending/i);
  process.env.DATABASE_URL = "postgresql://localhost:1/unreachable";
  assert.equal((await state("https://untrusted.example")).status, 403);
  process.env.ORIGIN = "https://playra.example";
  const offline = await state(process.env.ORIGIN);
  assert.equal(offline.status, 503);
  assert.match((await offline.json()).error, /database/);
  console.log(
    "PASS missing configuration, origin rejection and offline database",
  );

  // Exercise the real handler and SQL without using hosted credentials.
  const connect = pg.Pool.prototype.connect;
  try {
    pg.Pool.prototype.connect = async () => ({
      query: (sql, params) => db.query(sql, params),
      release() {},
    });
    const online = await state(process.env.ORIGIN);
    assert.equal(online.status, 200);
    const json = await online.json();
    assert.equal(json.local, false);
    assert.equal(json.sports.length, 5);
    assert.equal(json.settings.brand, "PLAYRA");
    console.log("PASS /api state against a migrated database");
    await db.exec(
      "create schema playra_shared; create table playra_shared.schema_migrations(version text primary key)",
    );
    const { transaction } = await import("./db.mjs");
    await transaction(async (q) => {
      assert(q.sharedDemo);
      assert.equal(
        (await q.one("select current_schema() as scope")).scope,
        "playra_shared",
      );
    });
    assert.equal(
      (await db.query("select current_schema() as scope")).rows[0].scope,
      "public",
    );
    console.log("PASS shared demo schema is scoped to one transaction");
  } finally {
    pg.Pool.prototype.connect = connect;
  }
} finally {
  server.close();
  await db.close();
}
