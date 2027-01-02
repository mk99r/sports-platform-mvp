import { readFileSync, readdirSync } from "node:fs";
import pg from "pg";

// Only run against an explicitly opted-in, empty public schema.
// Existing installations must follow the incremental instructions in OPERATIONS.md.
export async function initialize(client) {
  await client.query("begin");
  try {
    await client.query("set local search_path = public");
    await client.query("select pg_advisory_xact_lock(8275319)");
    const {
      rows: [state],
    } = await client.query(`select
       exists(select 1 from information_schema.columns where table_schema='public' and table_name='matches' and column_name='recording_scheduled') and to_regclass('public.sport_identities') is not null as ready,
       exists(select 1 from pg_class where relnamespace='public'::regnamespace) or exists(select 1 from pg_proc where pronamespace='public'::regnamespace) as occupied`);
    if (!state.ready) {
      if (state.occupied)
        throw Object.assign(Error("Schema is not empty"), {
          code: "NONEMPTY_SCHEMA",
        });
      for (const file of readdirSync("supabase/migrations")
        .filter((name) => /^\d+_.*\.sql$/.test(name))
        .sort()) {
        const sql = readFileSync("supabase/migrations/" + file, "utf8");
        await client.query(sql);
      }
    }
    await client.query("commit");
    return !state.ready;
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}

if (process.env.PLAYRA_INIT_EMPTY_DB === "1") {
  if (!process.env.DATABASE_URL)
    throw Error("Set DATABASE_URL before enabling database setup.");
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10000,
  });
  try {
    await client.connect();
    console.log(
      (await initialize(client))
        ? "Playra schema initialized"
        : "Playra schema already present",
    );
  } catch (error) {
    console.error("Playra setup failed", error.code || "CONNECTION_ERROR");
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
