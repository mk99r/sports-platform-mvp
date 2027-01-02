import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

export const tables = [
  "profiles",
  "venues",
  "venue_members",
  "facilities",
  "facility_availability",
  "sport_identities",
  "clubs",
  "club_members",
  "team_requests",
  "competitions",
  "seasons",
  "season_entries",
  "season_fixtures",
  "challenges",
  "matches",
  "staff_assignments",
  "bookings",
  "match_players",
  "payments",
  "challenge_lineup",
  "match_results",
  "player_statistics",
  "result_appeals",
  "videos",
  "play_interest",
  "opponent_search",
  "notifications",
];
export function generate() {
  const env = { DATA_DIR: "memory://", NODE_ENV: "test" };
  for (const key of ["SystemRoot", "TEMP", "TMP", "PATH", "HOME"])
    if (process.env[key]) env[key] = process.env[key];
  return JSON.parse(
    execFileSync(process.execPath, ["generate-community.mjs"], {
      env,
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    }),
  );
}
const marker = "rak-demo-2027-v1";
export async function importCommunity(client, data) {
  const query = (sql, params) => client.query(sql, params);
  await query("begin");
  try {
    await query("set local search_path = public");
    await query("select pg_advisory_xact_lock(8275319)");
    await query(
      "create table if not exists playra_demo_imports (version text primary key, created_at timestamptz default now())",
    );
    await query("alter table playra_demo_imports enable row level security");
    if (
      (
        await query(
          "select version from playra_demo_imports where version=$1",
          [marker],
        )
      ).rows.length
    ) {
      await query("commit");
      return false;
    }
    const sports = (await query("select id,name from sports where active"))
      .rows;
    const mapping = new Map(
      data.sports.map((s) => [s.id, sports.find((x) => x.name === s.name)?.id]),
    );
    assert.equal(mapping.size, 5);
    assert([...mapping.values()].every(Boolean));
    assert.equal(data.venues.length, 2);
    assert.equal(data.facilities.length, 7);
    assert.equal(data.clubs.length, 20);
    assert.equal(data.seasons.length, 15);
    assert(
      data.profiles.length >= 250 &&
        data.profiles.every((p) => p.email.endsWith("@playra.test")),
    );
    assert(data.matches.length > 300 && data.bookings.length > 0);
    await query(
      "lock table profiles,venues,clubs,competitions in share row exclusive mode",
    );
    assert.equal(
      (
        await query(
          "select id from profiles where lower(email)=any($1::text[]) limit 1",
          [data.profiles.map((p) => p.email)],
        )
      ).rows.length,
      0,
      "Profile conflict",
    );
    assert.equal(
      (
        await query(
          "select id from venues where lower(trim(name)) in ('kick sports','sevens club') limit 1",
        )
      ).rows.length,
      0,
      "Venue conflict",
    );
    for (const table of tables) {
      if (!data[table].length) continue;
      const fields = Object.keys(data[table][0]).filter(
        (k) => !["contributions", "published_individual"].includes(k),
      );
      assert(fields.every((f) => /^[a-z_][a-z_0-9]*$/.test(f)));
      const columns = fields.map((f) => '"' + f + '"').join(",");
      const sql =
        "insert into " +
        table +
        " (" +
        columns +
        ") select " +
        columns +
        " from jsonb_populate_recordset(null::" +
        table +
        ",$1::jsonb)";
      for (let i = 0; i < data[table].length; i += 500) {
        const batch = data[table].slice(i, i + 500).map((row) => {
          const out = { ...row };
          for (const key of ["sport", "sport_id"])
            if (out[key]) {
              assert(mapping.has(out[key]));
              out[key] = mapping.get(out[key]);
            }
          return out;
        });
        const result = await query(sql, [JSON.stringify(batch)]);
        assert.equal(result.rowCount ?? result.affectedRows, batch.length);
      }
    }
    const games = data.matches.map((g) => g.id);
    const checks = await query(
      `select
 (select count(*)::int from matches where id=any($1::uuid[])) as games,
 (select count(*)::int from bookings where game=any($1::uuid[])) as bookings,
 (select count(*)::int from player_statistics where game=any($1::uuid[])) as stats,
 (select count(*)::int from matches m left join staff_assignments a on a.game=m.id where m.id=any($1::uuid[]) and m.classification='Competitive' and a.game is null) as missing`,
      [games],
    );
    assert.deepEqual(checks.rows[0], {
      games: games.length,
      bookings: data.bookings.length,
      stats: data.player_statistics.length,
      missing: 0,
    });
    await query("insert into playra_demo_imports(version) values ($1)", [
      marker,
    ]);
    await query("commit");
    return true;
  } catch (e) {
    await query("rollback");
    throw e;
  }
}
