import pg from "pg";
import assert from "node:assert/strict";
import { generate, importCommunity } from "./import-community.mjs";

// Temporary release step. Fail closed outside the exact production project.
async function run() {
  const env = process.env;
  assert.equal(env.VERCEL_ENV, "production");
  assert.equal(env.VERCEL_GIT_REPO_SLUG, "sports-platform-mvp");
  assert.equal(env.VERCEL_GIT_REPO_OWNER.toLowerCase(), "mk99r");
  assert.equal(env.VERCEL_GIT_COMMIT_REF, "main");
  assert(
    /^sports-platform[a-z0-9-]*-mk-3f0f\.vercel\.app$/.test(env.VERCEL_URL),
  );
  assert(env.DATABASE_URL);
  console.log("Preparing fictional Playra community in memory");
  const data = generate();
  const client = new pg.Client({
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  try {
    if (
      !(await client.query("select to_regclass('public.matches') as present"))
        .rows[0].present
    ) {
      delete env.PLAYRA_INIT_EMPTY_DB;
      const { initialize } = await import("./setup-postgres.mjs");
      await initialize(client);
    }
    const added = await importCommunity(client, data);
    if (added) {
      for (const table of [
        "profiles",
        "venues",
        "facilities",
        "clubs",
        "seasons",
        "matches",
        "bookings",
        "match_results",
        "player_statistics",
      ]) {
        const count = await client.query(
          "select count(*)::int n from " + table + " where id=any($1::uuid[])",
          [data[table].map((row) => row.id)],
        );
        assert.equal(count.rows[0].n, data[table].length);
        console.log("Playra verified", table, count.rows[0].n);
      }
    } else console.log("Playra demo already present");
  } finally {
    await client.end();
  }
}
try {
  await run();
} catch (e) {
  console.error("Playra import stopped", e.code || e.name);
  process.exitCode = 1;
}
