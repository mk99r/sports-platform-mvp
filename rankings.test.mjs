import assert from "node:assert/strict";
import { samples, leaderboard } from "./players.mjs";
import { career, attained, thresholds } from "./progression.mjs";
for (const [index, t] of thresholds.entries()) {
  const history = Array.from({ length: t.played }, () => ({ outcome: "Win" }));
  assert.equal(career(history, false).tier, t.tier);
  assert.equal(attained(t.played, t), index);
  if (index) {
    for (const key of ["played", "rating", "performance"]) {
      const short = { ...t, [key]: t[key] - 1 };
      assert(attained(short.played, short) < index);
    }
    assert.equal(
      career([...history, ...Array(100).fill({ outcome: "Loss" })], false).tier,
      t.tier,
    );
  }
}
const contributions = Array(5).fill({ outcome: "Draw", goals: 1, assists: 1 });
assert.equal(career(contributions, true).performance, 35);
assert.equal(career(contributions, false).performance, 10);
import { validateDetails, totals } from "./sportStats.mjs";
for (const [sport, stats] of Object.entries({
  Cricket: { runs: 20, wickets: 1, catches: 1 },
  Basketball: { points: 10, rebounds: 4, assists: 4 },
  Tennis: { aces: 4, winners: 10, breaks: 1 },
  Badminton: { smashes: 4, netWinners: 4, aces: 1 },
})) {
  const validate = (values) =>
    validateDetails(
      sport,
      [{ side: "A", id: "a" }],
      { a: 20, b: 1 },
      { a: values },
      assert,
    );
  assert.deepEqual(validate(stats).get("a"), stats);
  assert.throws(() => validate({ goals: 1 }));
  assert.throws(() => validate({ [Object.keys(stats)[0]]: -1 }));
  assert.equal(totals(sport, [{ details: null }])[0][1], "—");
  const history = [{ outcome: "Win", details: stats }];
  assert.equal(career(history, false, sport).rating, 82);
  assert.equal(career(history, false, sport).performance, 10);
  assert.equal(career([{ outcome: "Win" }], false, sport).rating, 67);
}
assert.throws(() =>
  validateDetails(
    "Cricket",
    [{ id: "a", side: "A" }],
    { a: 10, b: 3 },
    { a: { runs: 11 } },
    assert,
  ),
);
assert.throws(() =>
  validateDetails(
    "Basketball",
    [{ id: "a", side: "A" }],
    { a: 10, b: 3 },
    { a: { points: 9, assists: 1 } },
    assert,
  ),
);
import { headToHead, summary, analyze } from "./analytics.mjs";
const tie = analyze(
  ["A", "B"].map((side, i) => ({
    identity: i,
    game: 1,
    side,
    outcome: "Draw",
    goals: 1,
    assists: 0,
  })),
  "Football",
  0,
);
assert(!tie.reports[0].lineup.some((p) => p.star));
assert.equal(
  summary([4, 5, 6, 7, 8, 9].map((rating) => ({ rating }))).improved,
  3,
);
const profiles = [
  "Football",
  "Cricket",
  "Basketball",
  "Badminton",
  "Tennis",
].flatMap((sport) => {
  const data = samples(sport);
  assert.equal(data.length, 10);
  return data;
});
assert.equal(new Set(profiles.map((p) => p.name)).size, 50);
assert.equal(new Set(profiles.map((p) => p.portrait.join())).size, 50);
const record = {
  name: "Test",
  played: 8,
  wins: 5,
  draws: 2,
  goals: 3,
  assists: 1,
};
assert.equal(leaderboard([record], true)[0].points, 126);
assert.equal(leaderboard([record], false)[0].points, 115);
import { operate } from "./engine.mjs";
import { rankings, projectRankings } from "./rankings.mjs";
process.env.DATA_DIR = "memory://";
process.env.DATABASE_URL = "";
process.env.NODE_ENV = "test";
const { transaction, closeDatabase } = await import("./db.mjs");
try {
  const { admin, manager, players, clubs, games, season } = await transaction(
    async ({ save, one, all }) => {
      const admin = await one(
        "select id,role from profiles where role='admin'",
      );
      const manager = await one(
        "select p.id,p.role,v.venue from profiles p join venue_members v on v.player=p.id where role='manager'",
      );
      const players = await all(
        "select i.* from sport_identities i join sports s on s.id=i.sport where s.name='Football' limit 4",
      );
      const sport = players[0].sport;
      await all(
        "update profiles set city=case when id=$1 then 'Dubai' else 'Ras Al Khaimah' end where id=any($2::uuid[])",
        players[0].player,
        players.map((p) => p.player),
      );
      const facility = (
        await one("select id from facilities where sport=$1", sport)
      ).id;
      const competition = await save("competitions", {
        name: "Cup",
        sport,
        kind: "League",
        side_size: 5,
      });
      const season = await save("seasons", {
        competition: competition.id,
        name: "Test",
        first_day: "2020-01-01",
        last_day: "2040-12-31",
        status: "Active",
        rules: JSON.stringify({ win: 3, draw: 1, ties: true }),
      });
      const clubs = [],
        entries = [],
        members = [],
        games = [];
      for (const name of ["A", "B"]) {
        const team = await save("clubs", {
          sport,
          name: "Team " + name,
          city: clubs.length ? "Dubai" : "Ras Al Khaimah",
        });
        clubs.push(team);
        entries.push(
          await save("season_entries", {
            season: season.id,
            club: team.id,
            name: team.name,
            applicant: players[entries.length * 2].id,
            status: "Approved",
          }),
        );
      }
      for (const [n, p] of players.entries())
        members.push(
          await save("club_members", {
            player: p.player,
            identity_id: p.id,
            club: clubs[n >> 1].id,
            role: n % 2 ? "Member" : "Captain",
          }),
        );
      const expired = await save("challenges", {
        sport,
        venue: manager.venue,
        host: clubs[0].id,
        guest: clubs[1].id,
        host_name: "Team A",
        guest_name: "Team B",
        proposer: players[0].id,
        side_size: 5,
        price: 0,
        starts: new Date(Date.now() + 86400000),
        ends: new Date(Date.now() + 90000000),
        held_facility: facility,
        hold_until: new Date(Date.now() - 60000),
      });
      assert(
        !(await one(
          "select id from active_team_holds where id=$1",
          expired.id,
        )),
      );
      for (let k = 1; k <= 6; k++) {
        const f = await save("season_fixtures", {
          season: season.id,
          round_no: k,
          slot: 1,
          home: entries[0].id,
          away: entries[1].id,
        });
        const starts = new Date(Date.now() - (k === 6 ? 91 : k) * 86400000),
          ends = new Date(+starts + 3600000);
        const c = await save("challenges", {
          sport,
          venue: manager.venue,
          host: clubs[0].id,
          guest: clubs[1].id,
          host_name: "Team A",
          guest_name: "Team B",
          proposer: players[0].id,
          fixture: f.id,
          side_size: 5,
          price: 0,
          starts,
          ends,
          status: "Scheduled",
        });
        const game = await save("matches", {
          classification: "Competitive",
          facility,
          kind: "Match",
          status: "Confirmed",
          challenge: c.id,
          format: "Test",
          starts,
          ends,
          minimum: 10,
          capacity: 10,
          deadline: starts,
        });
        await save("staff_assignments", { game: game.id, player: manager.id });
        games.push(game.id);
        for (const [n, p] of players.entries()) {
          const side = n < 2 ? "A" : "B";
          const booking = await save("bookings", {
            game: game.id,
            player: p.player,
            identity_id: p.id,
            participation: "identity",
          });
          await save("match_players", {
            booking: booking.id,
            side,
            checked: n !== 3,
          });
          await save("challenge_lineup", {
            game: game.id,
            side,
            member: members[n].id,
            booking: booking.id,
            identity_id: p.id,
            name: "Player " + n,
          });
        }
      }
      return { admin, manager, players, clubs, games, season };
    },
  );
  const act = (actor, action, data) =>
    transaction((q) => operate(q, actor, action, data, assert, {}));
  const get = () =>
    transaction((q) => rankings(q, players[0], [clubs[0]], "RAK"));
  const version = (game) =>
    transaction(
      async (q) =>
        (
          await q.one(
            "select updated_at from match_results where game=$1",
            game,
          )
        ).updated_at,
    );
  const readInbox = () =>
    act({ id: players[0].player, role: "player" }, "state", {});
  const reminderGame = games[0];
  const old = await transaction((q) =>
    q.one("select starts,ends,deadline from matches where id=$1", reminderGame),
  );
  const soon = new Date(Date.now() + 3600000);
  await transaction((q) =>
    q.save(
      "matches",
      { starts: soon, ends: new Date(+soon + 3600000), deadline: soon },
      reminderGame,
    ),
  );
  const reminders = async () =>
    (await readInbox()).notes.filter(
      (n) => n.game === reminderGame && n.topic === "Reminders",
    );
  assert.equal((await reminders()).length, 1);
  assert.equal((await reminders()).length, 1);
  await transaction((q) => q.save("matches", old, reminderGame));
  for (const game of games) {
    const scorer = await transaction((q) =>
      q.one(
        "select id from bookings where game=$1 and identity_id=$2",
        game,
        players[0].id,
      ),
    );
    await act(manager, "score", {
      game,
      a: 2,
      b: 1,
      goals: game === games[0] ? { [scorer.id]: 2 } : {},
    });
    const request = { game, version: await version(game) };
    await assert.rejects(act(manager, "ranking.verify", request));
    await act(admin, "ranking.verify", request);
    await assert.rejects(act(admin, "ranking.verify", request));
  }
  const data = await get();
  assert.equal(data.reports.length, 6);
  assert.equal(data.reports.at(-1).lineup.length, 3);
  const mine = data.players.find((p) => p.mine).history;
  assert.equal(summary(mine).awards, 1);
  assert.equal(summary(mine).average, 7.5);
  assert.equal(mine.at(-1).rating, 10);
  assert(
    data.badges.some((b) => b.title === "Perfect 10" && b.game === games[0]),
  );
  assert(
    data.reports.every((m) =>
      m.lineup.every((p) => p.name === "You" || p.name.startsWith("Player ")),
    ),
  );
  assert.equal(
    headToHead(mine, data.players.find((p) => p.losses === 6).history).length,
    6,
  );
  assert.equal(
    headToHead(mine, data.players.find((p) => !p.mine && p.wins === 6).history)
      .length,
    0,
  );
  assert(
    data.players
      .filter((p) => !p.mine)
      .every((p) => p.history.every((x) => !x.game)),
  );
  assert.equal((await reminders()).length, 0);
  const milestones = (await readInbox()).notes.filter(
    (n) => n.topic === "Progress",
  );
  assert.equal(milestones.filter((n) => n.message.includes("Debut")).length, 1);
  assert(!milestones.some((n) => n.message.includes("level ")));
  assert(milestones.every((n) => n.identity_id === players[0].id));
  assert(
    (await readInbox()).notes.some(
      (n) =>
        n.topic === "Competitions" && n.message.includes("Standings updated"),
    ),
  );
  const board = data.boards.find((b) => b.size === 5 && !b.season);
  assert.equal(data.progress.played, 6);
  assert.equal(data.players.length, 3);
  assert.equal(data.demo.length, 10);
  assert.equal(data.demo.filter((p) => p.local).length, 6);
  assert.equal(data.players.filter((p) => p.local).length, 2);
  assert.equal(data.players.find((p) => p.mine).local, false);
  assert.equal(data.players.find((p) => p.local).cityRank, 1);
  assert.equal(board.players.ranked.filter((p) => p.local).length, 2);
  assert.equal(board.players.ranked.find((p) => p.local).cityRank, 1);
  assert.deepEqual(
    data.players.map((p) => p.tier),
    ["Amateur", "Amateur", "Beginner"],
  );
  assert.equal(data.career.tier, "Amateur");
  assert.equal((await readInbox()).me.progress.tier, "Amateur");
  const secondary = await transaction(async (q) =>
    q.save("sport_identities", {
      sport: (await q.one("select id from sports where name='Tennis'")).id,
      player: players[0].player,
    }),
  );
  const switched = await transaction((q) =>
    operate(q, { id: players[0].player, role: "player" }, "state", {}, assert, {
      active_identity: secondary.id,
    }),
  );
  assert.equal(switched.me.progress.tier, "Beginner");
  assert.equal(switched.rankings.career.played, 0);
  assert.deepEqual(switched.rankings.reports, []);
  assert(!switched.notes.some((n) => n.message.includes("Promoted")));
  assert.equal(
    milestones.filter((n) => n.message.includes("Promoted to Amateur")).length,
    1,
  );
  assert.deepEqual(
    board.players.ranked.map((r) => r.rank),
    [1, 1, 3],
  );
  assert.deepEqual(
    board.teams.ranked.map((r) => r.played),
    [5, 5],
  );
  assert.equal(board.teams.ranked.find((r) => r.mine).cityRank, 1);
  assert.equal(board.teams.ranked.find((r) => !r.mine).cityRank, undefined);
  for (const r of board.teams.ranked) {
    assert.equal(r.form.length, 5);
    assert.equal(r.winRate, 20 * r.wins);
    assert.ok(Number.isFinite(r.scored - r.conceded));
  }
  assert.equal(
    data.teamHistory.find((b) => b.days === 0).teams.ranked[0].played,
    6,
  );
  assert.equal(
    data.boards.find((b) => b.season === season.id).teams.ranked[0].played,
    6,
  );
  assert.equal(data.boards.find((b) => b.size === 7).players.ranked.length, 0);
  assert.equal(data.progress.best, 6);
  assert.equal(data.progress.awards[3].proof.game, games[3]);
  assert.equal(
    (await transaction((q) => rankings(q, players[3], []))).progress.played,
    0,
  );
  const game = games[0];
  const participant = (n) => ({ role: "player", id: players[n].player });
  const request = {
    game,
    version: await version(game),
    reason: "Score reversed",
  };
  await assert.rejects(
    act(participant(3), "appeal.open", request),
    /checked-in/,
  );
  await assert.rejects(
    act(participant(0), "appeal.open", {
      ...request,
      expectedIdentity: players[1].id,
    }),
    /active sport/,
  );
  await act(participant(0), "appeal.open", request);
  const current = () =>
    transaction((q) =>
      q.one(
        "select * from result_appeals where game=$1 and decision is null",
        game,
      ),
    );
  const appeal = (await current()).id;
  assert(!(await get()).badges.some((b) => b.title === "Perfect 10"));
  assert(!(await get()).reports.some((r) => r.game === game));
  assert.equal((await get()).progress.played, 5);
  await assert.rejects(
    act(participant(1), "appeal.open", request),
    /already under/,
  );
  await assert.rejects(
    act(admin, "competition.advance", { season: season.id }),
    /Resolve every fixture/,
  );
  await assert.rejects(
    act(admin, "ranking.withdraw", request),
    /Resolve the appeal/,
  );
  await assert.rejects(act(manager, "appeal.uphold", { ...request, appeal }));
  await act(admin, "appeal.uphold", {
    ...request,
    appeal,
    reason: "Reviewed replay",
  });
  assert.equal((await get()).progress.played, 6);
  await assert.rejects(
    act(participant(0), "appeal.open", request),
    /already appealed/,
  );
  await act(participant(1), "appeal.open", request);
  await assert.rejects(
    act(admin, "appeal.uphold", { ...request, appeal }),
    /Reload/,
  );
  await act(admin, "correct", {
    appeal: (await current()).id,
    game,
    version: await version(game),
    a: 0,
    b: 2,
    reason: "Test correction",
  });
  assert.equal(
    (await get()).boards.find((b) => b.size === 5 && !b.season).players.ranked
      .length,
    0,
  );
  assert.equal(await current(), undefined);
  await act(manager, "ranking.verify", { game, version: await version(game) });
  assert.equal(
    (await get()).boards.find((b) => b.size === 5 && !b.season).players
      .ranked[0].points,
    12,
  );
  await act(admin, "ranking.withdraw", {
    game,
    version: await version(game),
    reason: "Further review",
  });
  assert.equal((await get()).progress.played, 5);
  await act(admin, "ranking.withdraw", {
    game: games[1],
    version: await version(games[1]),
    reason: "Retest threshold",
  });
  const reduced = await get();
  assert.equal(reduced.players[0].played, 4);
  assert.equal(reduced.career.tier, "Beginner");
  const persisted = () =>
    transaction((q) =>
      q.one(
        "select player_tier from sport_identities where id=$1",
        players[0].id,
      ),
    );
  assert.equal((await persisted()).player_tier, "Beginner");
  await act(admin, "ranking.verify", {
    game: games[1],
    version: await version(games[1]),
  });
  assert.equal((await persisted()).player_tier, "Amateur");
  assert.equal(
    (await readInbox()).notes.filter((n) =>
      n.message.includes("Promoted to Amateur"),
    ).length,
    1,
  );
  assert.equal(reduced.progress.awards[2].proof, undefined);
  // Exercise both non-season paths through the actual scoring and review actions.
  const seasonBefore = (await get()).boards.find((b) => b.season === season.id);
  const teamCount = async () => {
    const t = (await get()).teamHistory.find((w) => w.days === 0).teams;
    return [...t.ranked, ...t.placements].find((t) => t.mine)?.played || 0;
  };
  const originalTeams = await teamCount();
  for (const team of [false, true]) {
    const before = await get();
    const xp = (await readInbox()).me.progress.points;
    const fixture = await transaction(async ({ one, save }) => {
      const base = await one(
        "select facility,sport_id from matches where id=$1",
        games[0],
      );
      const starts = new Date(Date.now() - (team ? 9 : 8) * 3600000),
        ends = new Date(+starts + 3600000);
      const challenge = team
        ? await save("challenges", {
            sport: base.sport_id,
            host: clubs[0].id,
            guest: clubs[1].id,
            host_name: "Team A",
            guest_name: "Team B",
            venue: manager.venue,
            starts,
            ends,
            proposer: players[0].id,
            responder: players[2].id,
            status: "Scheduled",
            side_size: 5,
            classification: "Competitive",
            price: 0,
          })
        : null;
      const g = await save("matches", {
        facility: base.facility,
        kind: "Match",
        classification: "Competitive",
        format: "5v5",
        status: "Confirmed",
        starts,
        ends,
        deadline: starts,
        minimum: 2,
        capacity: 10,
        challenge: challenge?.id || null,
      });
      await save("staff_assignments", { game: g.id, player: manager.id });
      for (const [k, p] of players.entries()) {
        const side = k < 2 ? "A" : "B";
        const b = await save("bookings", {
          game: g.id,
          player: p.player,
          identity_id: p.id,
          participation: "identity",
        });
        await save("match_players", { booking: b.id, side, checked: k !== 3 });
        if (team) {
          const member = await one(
            "select id from club_members where identity_id=$1 and club=$2",
            p.id,
            clubs[k >> 1].id,
          );
          await save("challenge_lineup", {
            game: g.id,
            identity_id: p.id,
            member: member.id,
            booking: b.id,
            name: "Member " + k,
            side,
          });
        }
      }
      return g.id;
    });
    await act(manager, "score", { game: fixture, a: 2, b: 1 });
    const decision = { game: fixture, version: await version(fixture) };
    assert.equal((await get()).progress.played, before.progress.played);
    assert.equal((await readInbox()).me.progress.points, xp);
    await assert.rejects(act(manager, "ranking.verify", decision));
    await act(admin, "ranking.verify", decision);
    const after = await get();
    assert.equal(after.progress.played, before.progress.played + 1);
    assert.equal((await readInbox()).me.progress.points, xp + 15);
    assert.equal(
      after.reports.find((r) => r.game === fixture).lineup.length,
      3,
    );
    assert.equal(
      after.reports.find((r) => r.game === fixture).competition,
      team ? "Team challenge" : "Individual game",
    );
    assert.equal(await teamCount(), originalTeams + Number(team));
    assert.deepEqual(
      after.boards.find((b) => b.season === season.id),
      seasonBefore,
    );
    assert.equal(
      after.boards.filter((b) => !b.season && b.size === 5).length,
      1,
    );
    await act(participant(0), "appeal.open", {
      game: fixture,
      version: await version(fixture),
      reason: "Check standalone score",
    });
    assert.equal((await get()).progress.played, before.progress.played);
    assert.equal(await teamCount(), originalTeams);
    const dispute = await transaction((q) =>
      q.one("select id from result_appeals where game=$1", fixture),
    );
    await act(admin, "appeal.uphold", {
      game: fixture,
      version: await version(fixture),
      appeal: dispute.id,
      reason: "Official confirmed the score",
    });
    assert.equal((await get()).progress.played, after.progress.played);
    await act(admin, "ranking.withdraw", {
      game: fixture,
      version: await version(fixture),
      reason: "Review attendance",
    });
    assert.equal((await get()).progress.played, before.progress.played);
    assert.equal((await readInbox()).me.progress.points, xp);
    if (!team) {
      // Simulate a pre-policy friendly on this isolated test database.
      await transaction(async (q) => {
        await q.save("matches", { classification: "Friendly" }, fixture);
        await q.all(
          "update match_results set credit_policy=1,ranking_verified_at=now(),ranking_verified_by=$2 where game=$1",
          fixture,
          admin.id,
        );
      });
      assert.equal((await readInbox()).me.progress.points, xp + 15);
      assert.equal((await get()).progress.played, before.progress.played);
      assert(!(await get()).reports.some((r) => r.game === fixture));
    }
  }
  console.log(
    "PASS verified individual games and team challenges, appeals and season isolation",
  );
  const empty = projectRankings(
    [{ sport: "other", identity: players[0].id }],
    { id: "active", side_sizes: [1] },
    players[0].id,
    [],
    Date.now(),
  );
  assert.equal(empty.progress.played, 0);
  const now = Date.now();
  const pairs = [];
  for (let n = 1; n <= 5; n++)
    for (let side of ["A", "B"])
      for (let k = 0; k < 2; k++) {
        const identity = side + k;
        pairs.push({
          sport: "badminton",
          size: 2,
          season: "spring",
          game: String(n),
          starts: now - n * 86400000,
          ends: now - n * 86400000 + 3600000,
          active: true,
          verified: true,
          name: identity,
          team: side,
          identity,
          applicant: side + (n % 2),
          partner: side + (1 - (n % 2)),
          side,
          a: 2,
          b: 1,
          rules: { win: 1 },
          final: n === 1,
        });
      }
  const mixed = projectRankings(
    pairs.map((r) => ({
      ...r,
      sport: "basketball",
      club: r.side,
      partner: null,
      size: Number(r.game) > 2 ? 5 : 3,
      season: Number(r.game) > 2 ? "winter" : "spring",
    })),
    { id: "basketball", name: "Basketball", side_sizes: [3, 5] },
    "A1",
    [{ id: "A" }],
    now,
  );
  assert.ok(mixed.boards.every((b) => !b.teams.ranked.length));
  for (const window of mixed.teamHistory) {
    assert.deepEqual(
      window.teams.ranked.map((r) => r.played),
      [5, 5],
    );
    assert.equal(window.teams.ranked[0].games.length, 5);
  }
  const doubles = projectRankings(
    pairs,
    { id: "badminton", side_sizes: [1, 2] },
    "A1",
    [],
    now,
  );
  assert.equal(doubles.boards[1].teams.ranked.length, 2);
  assert.equal(doubles.boards[1].teams.ranked[0].played, 5);
  assert.equal(doubles.boards[1].teams.ranked[0].mine, true);
  assert.equal(doubles.boards[1].players.ranked.length, 4);
  assert.equal(doubles.progress.awards[5].proof.game, "1");
  console.log(
    "PASS ranking verification, team deduplication, ties, check-in, rolling window, season scope, correction and withdrawal",
  );
} finally {
  await closeDatabase();
}
