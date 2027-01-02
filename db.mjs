import { PGlite } from "@electric-sql/pglite";
import { mkdirSync } from "node:fs";
import pg from "pg";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { randomBytes, scrypt, createHash, timingSafeEqual } from "node:crypto";
export const secret = () => randomBytes(32).toString("hex");
export const digest = (s) => createHash("sha256").update(s).digest("hex");
const derive = promisify(scrypt);
export async function hash(p, s = secret()) {
  return s + ":" + (await derive(p, s, 64)).toString("hex");
}
export async function verifyPassword(p, stored) {
  const [salt, encoded] = (stored || "").split(":");
  const expected = Buffer.from(encoded || "", "hex");
  const actual = await derive(p, salt || secret(), 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export const desktop =
  process.env.PLAYRA_DESKTOP === "1" &&
  !process.env.VERCEL &&
  process.env.NODE_ENV !== "production";
export const local = !process.env.DATABASE_URL;
if (local && process.env.NODE_ENV === "production")
  throw Error("Set DATABASE_URL");
if (local && !process.env.DATA_DIR) mkdirSync("data", { recursive: true });
const db = local
  ? new PGlite(process.env.DATA_DIR || "./data/club")
  : new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ...(process.env.VERCEL
        ? { max: 3, connectionTimeoutMillis: 6000, idleTimeoutMillis: 10000 }
        : {}),
    });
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
    // Transaction-local search path also works with Neon transaction pooling.
    const {
      rows: [schema],
    } = await c.query(
      "select set_config('search_path','playra_shared',true) as active where to_regclass('playra_shared.schema_migrations') is not null",
    );
    const sharedDemo = schema?.active === "playra_shared";
    if (desktop && !sharedDemo) throw Error("Shared demo is not initialized");
    const v = await fn({ ...queries(c), sharedDemo });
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
        password: await hash("KickDemo!26"),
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
            skill: "All levels",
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

export async function createPrimary({ one, all, save }, player, sport, check) {
  const account = await one(
    "select position,sports from profiles where id=$1 and role='player' for update",
    player,
  );
  check(
    account &&
      (await one("select id from sports where id=$1 and active", sport)),
    "Choose an active primary sport",
  );
  check(
    !(await one(
      "select id from sport_identities where player=$1 and is_primary",
      player,
    )),
    "Primary sport already confirmed",
  );
  const identity = await save("sport_identities", {
    player,
    sport,
    is_primary: true,
    position: account.position || "",
  });
  await all(
    `update bookings b set identity_id=i.id,participation='identity'
 from matches m join sport_identities i on i.sport=m.sport_id
 where b.player=i.player and i.id=$1 and b.game=m.id and b.participation='legacy'`,
    identity.id,
  );
  await all(
    "update bookings set participation='casual' where player=$1 and participation='legacy' and game in (select id from matches where status not in ('Completed','Cancelled'))",
    player,
  );
  await all(
    "update club_members m set identity_id=$1 from clubs c where m.club=c.id and m.player=$2 and c.sport=$3 and m.identity_id is null",
    identity.id,
    player,
    sport,
  );
  return identity;
}
export const closeDatabase = () => (local ? db.close() : db.end());
if (local) {
  await db.exec(
    "create table if not exists schema_migrations (version text primary key, applied_at timestamptz default now())",
  );
  await db.transaction(async (c) => {
    const { one, save } = queries(c);
    if (
      await one(
        "select version from schema_migrations where version='002_racket_sports'",
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/002_racket_sports.sql", "utf8"),
    );
    // Sample courts and doubles sessions are only for the seeded local venue.
    const demo = await one(
      "select v.id as venue,p.id as creator from venues v join venue_members vm on vm.venue=v.id join profiles p on p.id=vm.player where v.name='Kick Sports' and p.email='manager@playra.test' and p.role='manager'",
    );
    if (demo)
      for (const [i, name] of ["Badminton", "Tennis"].entries()) {
        const sport = (await one("select id from sports where name=$1", name))
          .id;
        if (
          await one(
            "select id from facilities where venue=$1 and (sport=$2 or name=$3)",
            demo.venue,
            sport,
            name + " Court 01",
          )
        )
          continue;
        const { id: facility } = await save("facilities", {
          venue: demo.venue,
          sport,
          name: name + " Court 01",
          description: "Demo court",
          capacity: 4,
          rate: 120,
          active: true,
        });
        await save("facility_availability", { facility, opens: 6, closes: 24 });
        for (const offset of [1, 4]) {
          const starts = new Date(Date.now() + 14400000);
          starts.setUTCDate(starts.getUTCDate() + offset);
          starts.setUTCHours(14 + i, 0, 0, 0);
          await save("matches", {
            facility,
            creator: demo.creator,
            kind: "Match",
            format: "2v2",
            starts,
            ends: new Date(+starts + 3600000),
            deadline: new Date(+starts - 1800000),
            minimum: 4,
            capacity: 4,
            price: 30,
            skill: "All levels",
            status: "Open",
          });
        }
      }
    await one(
      "insert into schema_migrations(version) values ('002_racket_sports') returning version",
    );
  });
  await db.transaction(async (c) => {
    const { one } = queries(c);
    const version = "003_player_identity";
    if (
      await one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/003_player_identity.sql", "utf8"),
    );
    await one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "004_sport_identities";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/004_sport_identities.sql", "utf8"),
    );
    // Only preconfigure the built-in sample accounts. Real players confirm in person.
    for (const row of await q.all(
      `select p.id,s.id sport from profiles p join sports s on s.name=p.sports and s.active where p.role='player' and p.email ~ '^(player|demo[4-9]|demo1[01])@playra[.]test$'`,
    ))
      await createPrimary(q, row.id, row.sport, (ok) => {
        if (!ok) throw Error("Demo identity");
      });
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "005_identity_switching";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/005_identity_switching.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "006_team_management";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/006_team_management.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "007_challenges";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/007_challenges.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "008_competitions";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/008_competitions.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "009_rankings";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(readFileSync("supabase/migrations/009_rankings.sql", "utf8"));
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "010_integrity";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(readFileSync("supabase/migrations/010_integrity.sql", "utf8"));
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "011_notifications";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/011_notifications.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "012_pilot";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(readFileSync("supabase/migrations/012_pilot.sql", "utf8"));
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "013_player_points";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/013_player_points.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "014_sport_statistics";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/014_sport_statistics.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "015_squads";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(readFileSync("supabase/migrations/015_squads.sql", "utf8"));
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "016_team_city";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(readFileSync("supabase/migrations/016_team_city.sql", "utf8"));
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "017_season_city";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/017_season_city.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "018_match_policy";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/018_match_policy.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "019_play_interest";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/019_play_interest.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "020_fixture_squads";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/020_fixture_squads.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "021_opponent_search";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/021_opponent_search.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "022_team_reservations";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/022_team_reservations.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  await db.transaction(async (c) => {
    const q = queries(c),
      version = "023_match_recording";
    if (
      await q.one(
        "select version from schema_migrations where version=$1",
        version,
      )
    )
      return;
    await c.exec(
      readFileSync("supabase/migrations/023_match_recording.sql", "utf8"),
    );
    await q.one(
      "insert into schema_migrations(version) values ($1) returning version",
      version,
    );
  });
  const { fillDemoSchedule, seedAttendance, fillCompetitiveSchedule } =
    await import("./friendlies.mjs");
  const refresh = () =>
    transaction(async (q) => {
      const games = await fillDemoSchedule(q);
      await seedAttendance(q, games);
      if (games) await fillCompetitiveSchedule(q);
    });
  await refresh();
  setInterval(
    () =>
      refresh().catch((e) =>
        console.error("Demo schedule refresh failed", e.code),
      ),
    60000,
  ).unref();
}
