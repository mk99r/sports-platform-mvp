// Explicit local fixture import. Never connect this script to a hosted database.
import { policies } from "./competitions.mjs";
import {
  fillDemoSchedule,
  seedAttendance,
  fillCompetitiveSchedule,
} from "./friendlies.mjs";
import { syncTiers } from "./rankings.mjs";
import assert from "node:assert/strict";
if (process.env.DATABASE_URL || process.env.NODE_ENV === "production")
  throw Error("Local demo only");
const { transaction, hash, closeDatabase } = await import("./db.mjs");
const version = "rak-community-demo-v1",
  hour = 3600000,
  day = 24 * hour;
const today = Math.floor((Date.now() + 4 * hour) / day) * day - 4 * hour;
const at = (days, h = 10) => new Date(today + days * day + h * hour);
const date = (d) => at(d).toISOString().slice(0, 10);
const names =
  "Khalid Saeed Ahmed Hamdan Rashed Mariam Fatima Hessa Latifa Aisha".split(
    " ",
  );
const families = [
  "Al Qasimi",
  "Al Mazrouei",
  "Al Shamsi",
  "Al Suwaidi",
  "Al Nuaimi",
  "Al Mansoori",
  "Al Kaabi",
  "Al Ali",
  "Al Zaabi",
  "Al Hammadi",
];
async function populate(q) {
  const { save, one, all } = q;
  if (
    await one("select version from schema_migrations where version=$1", version)
  )
    return;
  const account = async (name) =>
    (await one("select id from profiles where email=$1", name + "@playra.test"))
      .id;
  const manager = await account("manager"),
    staff = await account("staff"),
    admin = await account("admin");
  const kick = (
    await one(
      "select v.id from venues v join venue_members vm on vm.venue=v.id where vm.player=$1 and v.name='Kick Sports'",
      manager,
    )
  ).id;
  assert.equal(
    (await all("select id from venues where name='Sevens Club'")).length,
    0,
  );
  const sev = (
    await save("venues", {
      name: "Sevens Club",
      location: "Ras Al Khaimah, UAE",
    })
  ).id;
  const operator = async (role, name, email) => {
    const { id } = await save("profiles", {
      role,
      name,
      email: email + "@playra.test",
      password: await hash("KickDemo!26"),
    });
    await save("venue_members", {
      venue: sev,
      player: id,
      can_score: true,
      can_publish: true,
    });
    return id;
  };
  const boss = await operator("manager", "Salem Al Ali", "sevens"),
    ref = await operator("staff", "Noura Al Zaabi", "sevens.ref");
  const courts = await all(
    "select f.*,s.name sport_name from facilities f join sports s on s.id=f.sport where f.venue=$1 and f.active",
    kick,
  );
  assert.deepEqual(
    courts.map((f) => f.sport_name).sort(),
    Object.keys(policies).sort(),
  );
  for (const f of courts) {
    if (["Football", "Cricket"].includes(f.sport_name)) continue;
    assert.ok(
      !(await one(
        `select id from matches where facility=$1 and (creator is distinct from $2 or challenge is not null or kind!='Match' or status!='Open' or classification!='Friendly') limit 1`,
        f.id,
        manager,
      )),
      "Review non-demo fixtures before moving courts",
    );
    await save(
      "facilities",
      { venue: sev, description: "Sevens Club - " + f.sport_name },
      f.id,
    );
    await all("update matches set creator=$1 where facility=$2", boss, f.id);
    await all(
      "update staff_assignments set player=$1 where player=$2 and game in(select id from matches where facility=$3)",
      ref,
      staff,
      f.id,
    );
  }
  for (const name of ["Pitch 01", "Pitch 02"]) {
    const { id } = await save("facilities", {
      venue: sev,
      name,
      sport: courts.find((f) => f.sport_name === "Football").sport,
      description: "Sevens Club - Football",
      capacity: 24,
      rate: 300,
      active: true,
    });
    await save("facility_availability", { facility: id, opens: 6, closes: 24 });
  }
  await fillDemoSchedule(q, Date.now(), version + "-");
  for (const [index, f] of courts
    .sort((a, b) => a.sport_name.localeCompare(b.sport_name))
    .entries()) {
    const sport = f.sport,
      title = f.sport_name,
      policy = policies[title],
      size = {
        Football: 5,
        Basketball: 3,
        Cricket: 8,
        Tennis: 2,
        Badminton: 2,
      }[title];
    const venue = ["Football", "Cricket"].includes(title) ? kick : sev;
    const creator = venue === kick ? manager : boss,
      scorer = venue === kick ? staff : ref;
    const players = [],
      teams = [];
    for (let j = 0; j < 50; j++) {
      const name =
        names[j % 10] + " " + families[(Math.floor(j / 10) + j + index) % 10];
      const email = title.toLowerCase() + (j + 1) + "@playra.test";
      const { id: player } = await save("profiles", {
        email,
        name,
        sports: title,
        city: j < 40 ? "Ras Al Khaimah" : "Dubai",
        password: await hash("KickDemo!26"),
      });
      const { id } = await save("sport_identities", {
        player,
        sport,
        is_primary: true,
        discoverable: true,
      });
      players.push({ id, player, name });
    }
    for (const [i, name] of [
      "Jebel Jais Falcons",
      "Al Hamra Waves",
      "RAK United",
      "Khuzam Stars",
    ].entries()) {
      const t = await save("clubs", {
        name,
        sport,
        recruiting: true,
        opening: "Open training this week",
      });
      t.squad = players.slice(i * 10, i * 10 + 10);
      for (const [k, p] of t.squad.entries()) {
        p.member = (
          await save("club_members", {
            club: t.id,
            player: p.player,
            identity_id: p.id,
            role: k ? "Member" : "Captain",
            deputy: k === 1,
            shirt: k + 1,
            availability: "Available",
          })
        ).id;
      }
      teams.push(t);
    }
    const [home, away] = teams;
    const captain = home.squad[0],
      opponent = away.squad[0];
    for (const [candidate, kind] of [
      [players[40], "Application"],
      [players[41], "Invite"],
    ]) {
      await save("team_requests", {
        club: home.id,
        candidate: candidate.id,
        sender: kind === "Invite" ? captain.id : candidate.id,
        kind,
      });
    }
    const fixture = (a, b, d, h, status, extra = {}) =>
      save("challenges", {
        sport,
        venue,
        host: a.id,
        guest: b.id,
        host_name: a.name,
        guest_name: b.name,
        proposer: a.squad[0].id,
        responder: status === "Proposed" ? null : b.squad[0].id,
        starts: at(d, h),
        ends: at(d, h + 1),
        side_size: size,
        price: 0,
        team_payment: "Free",
        status,
        ...extra,
      });
    await fixture(away, home, 5, 9, "Proposed");
    await fixture(teams[2], teams[3], 6, 9, "Accepted");
    await save("opponent_search", {
      venue,
      sport,
      host: away.id,
      proposer: opponent.id,
      starts: at(7),
      ends: at(7, 11),
      side_size: size,
      price: 0,
      team_payment: "Free",
      level: "All levels",
      classification: "Friendly",
    });
    await save("play_interest", {
      identity_id: captain.id,
      venue,
      starts: at(4, 8),
    });
    await save("notifications", {
      player: captain.player,
      identity_id: captain.id,
      topic: "Challenges",
      message:
        "Challenge from " +
        away.name +
        " at " +
        (venue === kick ? "Kick Sports" : "Sevens Club"),
    });
    const season = async (kind, status) => {
      const c = await save("competitions", {
        name:
          "RAK " +
          title +
          " " +
          (status === "Completed" ? "Champions Cup" : kind),
        sport,
        kind,
        side_size: size,
      });
      return save("seasons", {
        competition: c.id,
        name: "Coastal Series",
        first_day: date(status === "Registration" ? 15 : -45),
        last_day: date(status === "Completed" ? -2 : 45),
        rules: JSON.stringify({ ...policy, version: 1 }),
        status,
      });
    };
    await season("Tournament", "Registration");
    const league = await season("League", "Active");
    for (const t of teams)
      t.entry = (
        await save("season_entries", {
          season: league.id,
          club: policy.racket ? null : t.id,
          applicant: t.squad[0].id,
          partner: policy.racket ? t.squad[1].id : null,
          name: policy.racket
            ? t.squad
                .slice(0, 2)
                .map((p) => p.name)
                .join(" / ")
            : t.name,
          status: "Approved",
        })
      ).id;

    const book = async (g, p, side, checked = false, waiting = false) => {
      const b = await save("bookings", {
        game: g.id,
        player: p.player,
        identity_id: p.id,
        participation: "identity",
        status: waiting ? "Waiting" : "Confirmed",
      });
      if (!waiting) {
        await save("match_players", { booking: b.id, side, checked });
        if (+g.price)
          await save("payments", {
            booking: b.id,
            status: "Paid",
            amount: g.price,
            method: "Test",
          });
      }
      return b.id;
    };
    const play = async (
      d,
      h,
      a,
      b,
      fixtureId = null,
      mode = "verified",
      offset = 0,
    ) => {
      const future = mode === "upcoming",
        classification = future ? "Friendly" : "Competitive";
      const c = a
        ? await fixture(a, b, d, h, "Scheduled", {
            fixture: fixtureId,
            classification,
            ...(fixtureId && policy.racket
              ? {
                  host: null,
                  guest: null,
                  host_name: a.squad
                    .slice(0, 2)
                    .map((p) => p.name)
                    .join(" / "),
                  guest_name: b.squad
                    .slice(0, 2)
                    .map((p) => p.name)
                    .join(" / "),
                }
              : {}),
          })
        : null;
      const g = await save("matches", {
        facility: f.id,
        creator,
        challenge: c?.id || null,
        kind: "Match",
        format: size + "v" + size,
        starts: at(d, h),
        ends: at(d, h + 1),
        deadline: at(d, h - 0.5),
        minimum: 2 * size,
        capacity: 2 * size,
        price: 0,
        skill: "All levels",
        classification,
        status: future ? "Open" : "Completed",
      });
      await save("staff_assignments", { game: g.id, player: scorer });
      const score = {
        Football: [3, 2],
        Cricket: [86, 78],
        Basketball: [31, 25],
        Badminton: [2, 1],
        Tennis: [2, 1],
      }[title];
      if (d % (d <= -30 ? 4 : 2) === 0) score.reverse();
      const lineup = a
        ? [...a.squad.slice(0, size), ...b.squad.slice(0, size)]
        : Array.from(
            { length: 2 * size },
            (_, i) => players[(i + offset) % 50],
          );
      for (const [k, p] of lineup.entries()) {
        const side = k < size ? "A" : "B",
          n = k % size,
          total = score[+(k >= size)];
        const booking =
          future && k === 0 ? null : await book(g, p, side, !future);
        if (c)
          await save("challenge_lineup", {
            game: g.id,
            member: fixtureId && policy.racket ? null : p.member,
            identity_id: p.id,
            side,
            name: p.name,
            booking,
          });
        if (future) continue;
        const value = Math.floor(total / size) + Number(n < total % size);
        const details = {
          Cricket: {
            runs: value,
            wickets: n < 3 ? 1 : 0,
            catches: n === 2 ? 1 : 0,
          },
          Basketball: { points: value, assists: 2 + n, rebounds: 3 + n },
          Tennis: { aces: 2 + n, winners: 7 + n, breaks: 1 },
          Badminton: { smashes: 6 + n, netWinners: 4 + n, aces: 2 },
        }[title];
        await save("player_statistics", {
          game: g.id,
          player: p.player,
          goals: title === "Football" ? value : 0,
          assists: title === "Football" && n >= size - total ? 1 : 0,
          details: details ? JSON.stringify(details) : null,
          outcome: total === Math.max(...score) ? "Win" : "Loss",
        });
      }
      if (future) return;
      const result = await save("match_results", {
        game: g.id,
        a: score[0],
        b: score[1],
        scorer,
        created_at: g.ends,
        ...(mode === "verified"
          ? { ranking_verified_at: at(d, h + 1.5), ranking_verified_by: admin }
          : {}),
      });
      if (mode === "appealed")
        await save("result_appeals", {
          game: g.id,
          identity_id: lineup[0].id,
          revision: 1,
          evidence: JSON.stringify(result),
          reason: "Please check the final score against the official sheet.",
        });
    };
    const rounds = [
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 2],
        [1, 3],
      ],
      [
        [0, 3],
        [1, 2],
      ],
    ];
    for (const [r, pairs] of rounds.entries())
      for (const [slot, [i, j]] of pairs.entries()) {
        const sf = await save("season_fixtures", {
          season: league.id,
          round_no: r + 1,
          slot: slot + 1,
          home: teams[i].entry,
          away: teams[j].entry,
        });
        if (!r) await play(-6 + slot, 8 + index, teams[i], teams[j], sf.id);
      }
    const cup = await season("Tournament", "Completed");
    const entries = await all(
      "insert into season_entries(season,club,applicant,partner,name,status) select $1,club,applicant,partner,name,status from season_entries where season=$2 and applicant in ($3,$4) returning id,applicant",
      cup.id,
      league.id,
      captain.id,
      opponent.id,
    );
    const final = await save("season_fixtures", {
      season: cup.id,
      round_no: 1,
      slot: 1,
      home: entries.find((e) => e.applicant === captain.id).id,
      away: entries.find((e) => e.applicant === opponent.id).id,
    });
    await play(-9, 8 + index, home, away, final.id);
    await play(-4, 8 + index, home, teams[2]);
    await play(-3, 8 + index, away, teams[3], null, "pending");
    await play(-2, 8 + index, home, away, null, "appealed");
    for (let j = 0; j < Math.ceil(50 / (2 * size)); j++)
      await play(
        -12 - j,
        8 + index,
        null,
        null,
        null,
        "verified",
        2 * size * j,
      );
    // Vary experience through played fixtures, never by setting tiers or XP.
    for (let j = 0; j < 50; j++) {
      const rival = j < 31 ? away : j < 46 ? teams[2] : teams[3];
      await play(-30 - j, 8 + index, home, rival);
    }
    await play(3, 7 + index, home, away, null, "upcoming");
    await save("matches", {
      facility: f.id,
      creator,
      kind: "Match",
      format: size + "v" + size,
      starts: at(-1, 8),
      ends: at(-1, 9),
      deadline: at(-1, 7),
      minimum: size,
      capacity: 2 * size,
      price: 0,
      skill: "All levels",
      status: "Cancelled",
    });
    const open = await all(
      "select * from matches m where facility=$1 and published_individual and status='Open' and deadline>now()+interval '2 hours' and not exists(select 1 from bookings where game=m.id) order by starts limit 2",
      f.id,
    );
    assert.equal(open.length, 2);
    for (let i = 0; i <= open[0].capacity; i++)
      await book(open[0], players[20 + i], null, false, i === open[0].capacity);
    await book(open[1], captain, null);
    await syncTiers(q, sport);
  }
  await save("schema_migrations", { version });
}
async function competitiveDemo(q) {
  const { one, all, save } = q,
    version = "rak-competitive-demo-v1";
  if (await one("select 1 from schema_migrations where version=$1", version))
    return;
  await save("schema_migrations", { version });
  const created = await fillCompetitiveSchedule(q);
  const alex =
    await one(`select i.id,i.sport,i.player from profiles p join sport_identities i on i.player=p.id join sports s on s.id=i.sport
 where p.email='player@playra.test' and p.role='player' and p.active and s.name='Football'`);
  if (!alex) return;
  const slots = await all(
    `select m.*,v.name club,(select count(*) from bookings b where b.game=m.id and b.status='Confirmed')::int n
 from matches m join facilities f on f.id=m.facility join venues v on v.id=f.venue
 where (m.id=any($1::uuid[]) or (m.classification='Friendly' and m.published_individual and m.status='Open' and m.deadline>now() and m.deadline=m.starts-interval '10 minutes' and not exists(select 1 from bookings where player=$3 and game=m.id))) and m.sport_id=$2 and not exists(select 1 from bookings b join matches x on x.id=b.game
 where b.player=$3 and b.status!='Cancelled' and x.starts<m.ends and x.ends>m.starts)
 order by m.starts`,
    created,
    alex.sport,
    alex.player,
  );
  const selected = [];
  const requests = [
    [false, true, "Competitive"],
    [true, false, "Competitive"],
    [false, false, "Competitive"],
  ];
  if (
    !(await one(
      "select 1 from bookings b join matches m on m.id=b.game where b.player=$1 and m.classification='Friendly'",
      alex.player,
    ))
  ) {
    requests.push(
      [false, false, "Friendly"],
      [true, false, "Friendly"],
      [false, false, "Friendly"],
    );
  }
  for (const [waiting, record, classification] of requests) {
    const choices = slots.filter(
      (g) =>
        g.classification === classification &&
        g.n >= g.capacity === waiting &&
        !selected.some((x) => Math.abs(x.starts - g.starts) < 4 * hour),
    );
    const game =
      choices.find((g) => g.recording_scheduled === record) || choices[0];
    if (!game) continue;
    selected.push(game);
    const b = await save("bookings", {
      game: game.id,
      player: alex.player,
      identity_id: alex.id,
      participation: "identity",
      status: waiting ? "Waiting" : "Confirmed",
    });
    if (!waiting) {
      await save("match_players", { booking: b.id });
      await save("payments", {
        booking: b.id,
        status: "Paid",
        method: "Test",
        amount: game.price,
        commission:
          Math.round(
            game.price *
              (await one("select commission from settings")).commission,
          ) / 100,
      });
    }
  }
  const field = await one(
    `select f.id,p.id creator,r.id scorer,a.id reviewer from facilities f join venues v on v.id=f.venue
 join profiles p on p.email='manager@playra.test' join profiles r on r.email='staff@playra.test' join profiles a on a.email='admin@playra.test'
 where v.name='Kick Sports' and f.sport=$1 and f.name='Pitch 01'`,
    alex.sport,
  );
  const others = await all(
    `select i.player,i.id from profiles p join sport_identities i on i.player=p.id where i.sport=$1 and p.email ~ '^football[1-9]@playra[.]test$' order by p.email`,
    alex.sport,
  );
  assert.equal(others.length, 9);
  for (const [index, [d, a, b]] of [
    [-8, 3, 1],
    [-5, 1, 2],
    [-2, 2, 2],
  ].entries()) {
    const starts = at(d, 14),
      ends = at(d, 15);
    if (
      await one(
        `select 1 from matches m left join staff_assignments sa on sa.game=m.id left join bookings b on b.game=m.id
 where (m.facility=$1 or sa.player=$2 or b.player=any($3::uuid[])) and m.starts<$4 and m.ends>$5`,
        field.id,
        field.scorer,
        [alex, ...others].map((p) => p.player),
        ends,
        starts,
      )
    )
      continue;
    const g = await save("matches", {
      facility: field.id,
      creator: field.creator,
      kind: "Match",
      format: "5v5",
      status: "Completed",
      classification: "Competitive",
      recording_scheduled: index === 0,
      starts,
      ends,
      deadline: at(d, 13),
      capacity: 10,
      minimum: 4,
      skill: "All levels",
      price: 0,
      created_at: at(d - 2),
    });
    await save("staff_assignments", { game: g.id, player: field.scorer });
    for (const [k, p] of [alex, ...others].entries()) {
      const side = k < 5 ? "A" : "B",
        total = k < 5 ? a : b;
      const goals = Number(k % 5 < total),
        assists = Number(((k % 5) + 1) % 5 < total);
      const booking = await save("bookings", {
        game: g.id,
        player: p.player,
        identity_id: p.id,
        participation: "identity",
        created_at: at(d - 1),
      });
      await save("match_players", {
        booking: booking.id,
        side,
        checked: true,
        goals,
        assists,
      });
      await save("player_statistics", {
        game: g.id,
        player: p.player,
        goals,
        assists,
        outcome: a === b ? "Draw" : total === Math.max(a, b) ? "Win" : "Loss",
        created_at: ends,
      });
    }
    await save("match_results", {
      game: g.id,
      a,
      b,
      scorer: field.scorer,
      created_at: ends,
      ...(index === 2
        ? {}
        : {
            ranking_verified_by: field.reviewer,
            ranking_verified_at: at(d, 16),
          }),
    });
    if (index === 0)
      await save("videos", {
        game: g.id,
        url: "/sample.webm",
        provider: "Demo sample",
        external_id: "local-sample",
        thumbnail: "",
        access: "Participants",
        status: "Ready",
      });
    await syncTiers(q, alex.sport, g.id);
  }
}
export async function populateLocalDemo() {
  await transaction(populate);
  await transaction((q) => seedAttendance(q));
  await transaction(competitiveDemo);
}

if (
  process.argv[1] &&
  (await import("node:url")).pathToFileURL(process.argv[1]).href ===
    import.meta.url
) {
  try {
    await populateLocalDemo();
    await transaction(async ({ all, one }) => {
      const facilities = await all(
        "select v.name,s.name sport,count(*)::int courts from venues v join facilities f on f.venue=v.id join sports s on s.id=f.sport where f.active group by v.name,s.name order by 1,2",
      );
      console.table(facilities);
      console.table(
        await all(
          "select s.name,count(distinct i.id) players,count(distinct ps.game) played from sport_identities i join sports s on s.id=i.sport join profiles p on p.id=i.player left join player_statistics ps on ps.player=p.id where p.email like '%@playra.test' group by s.name",
        ),
      );
      assert.equal(
        (
          await one(
            "select count(*)::int n from bookings b join sport_identities i on i.id=b.identity_id join matches m on m.id=b.game where i.sport<>m.sport_id",
          )
        ).n,
        0,
      );
    });
  } finally {
    await closeDatabase();
  }
}
