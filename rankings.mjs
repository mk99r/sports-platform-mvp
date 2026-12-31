// Rebuild from the authoritative competition result and confirmed lineup on each read.
// v1: the outcome belongs to the side. Individual credit additionally needs check-in.
import { career, thresholds, levels } from "./progression.mjs";
import { analyze, badges } from "./analytics.mjs";
import { leaderboard, samples } from "./players.mjs";
const policy = Object.freeze({ version: 1, days: 90, minimum: 5 });
const rowsSQL = `
select m.id game,m.starts,m.ends,m.sport_id sport,m.format,c.side_size size,
 s.id season,s.name season_name,s.rules,co.name competition,
 r.ranking_verified_at verified,r.a,r.b,r.decider,r.explanation,i.share_roster,
 l.side,p.city player_city,i.id identity,i.player_tier,ps.assists,ps.details,p.name,p.active and p.role='player' as active,ps.goals,
 t.city team_city,case when e.club is null and e.partner is not null then
 array(select pp.city from sport_identities ii join profiles pp on pp.id=ii.player where ii.id in(e.applicant,e.partner)) end pair_cities,
 e.club,e.applicant,e.partner,e.name entrant,coalesce(t.name,e.name) team,
 (s.status='Completed' and co.kind='Tournament' and not exists
 (select 1 from season_fixtures later where later.season=s.id and later.round_no>f.round_no)) as final
from matches m
join challenges c on c.id=m.challenge and c.sport=m.sport_id and c.status='Scheduled'
join season_fixtures f on f.id=c.fixture
join seasons s on s.id=f.season and s.status in ('Active','Completed') and s.ranking_version=1
join competitions co on co.id=s.competition and co.sport=c.sport and co.side_size=c.side_size
join match_results r on r.game=m.id
join challenge_lineup l on l.game=m.id and l.booking is not null
join season_entries e on e.id=case l.side when 'A' then f.home else f.away end and e.status='Approved' and e.season=s.id
left join clubs t on t.id=e.club
join sport_identities i on i.id=l.identity_id and i.sport=m.sport_id
join profiles p on p.id=i.player
join bookings b on b.id=l.booking and b.game=m.id and b.player=i.player and b.identity_id=i.id and b.participation='identity' and b.status='Confirmed'
join match_players mp on mp.booking=b.id and mp.checked and mp.side=l.side
join player_statistics ps on ps.game=m.id and ps.player=b.player
where not exists(select 1 from result_appeals a where a.game=m.id and a.decision is null)
and m.sport_id=$1 and m.status='Completed'
and ((e.club is null and i.id in(e.applicant,e.partner)) or exists
(select 1 from club_members cm where cm.id=l.member and cm.club=e.club and cm.identity_id=i.id))
order by m.starts,m.id,l.side,i.id`;

function shortName(name) {
  const [first, ...rest] = name.trim().split(/\s+/);
  return first + (rest.length ? " " + rest.at(-1)[0] + "." : "");
}
function result(row) {
  const winner = row.a === row.b ? row.decider : row.a > row.b ? "A" : "B";
  const outcome = !winner ? "Draw" : winner === row.side ? "Win" : "Loss";
  const points =
    outcome === "Win" ? row.rules.win : outcome === "Draw" ? row.rules.draw : 0;
  return { outcome, points };
}
function group(rows, key) {
  const map = new Map();
  for (const row of rows) {
    const k = key(row);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(row);
  }
  return map;
}
function evidence(r) {
  return {
    game: r.game,
    starts: r.starts,
    format: r.format,
    competition: r.competition,
    season: r.season_name,
    ...result(r),
  };
}
const compare = (a, b) => b.points * a.played - a.points * b.played;
function board(rows, teams, identity, clubs) {
  const records = [];
  for (const list of group(rows, (r) =>
    teams ? r.teamKey : r.identity,
  ).values()) {
    const first = list[0];
    if (!teams && !first.active) continue;
    const mine = teams
      ? first.club
        ? clubs.has(first.club)
        : [first.applicant, first.partner].includes(identity)
      : first.identity === identity;
    const record = {
      name: teams ? first.team : shortName(first.name),
      played: list.length,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      mine,
    };
    for (const item of list) {
      const { outcome, points } = result(item);
      record.points += points;
      record[
        outcome === "Win" ? "wins" : outcome === "Draw" ? "draws" : "losses"
      ]++;
    }
    record.local = teams ? first.local : first.playerLocal;
    if (teams) {
      record.city = first.team_city;
      const outcomes = list.map((r) => result(r).outcome[0]);
      let run = 0,
        best = 0;
      for (const o of outcomes) {
        run = o === "W" ? run + 1 : 0;
        best = Math.max(best, run);
      }
      record.form = outcomes.slice(-5);
      record.best = best;
      record.winRate = Math.round((record.wins * 100) / record.played);
      record.scored = list.reduce(
        (n, r) => n + (r.side === "A" ? r.a : r.b),
        0,
      );
      record.conceded = list.reduce(
        (n, r) => n + (r.side === "A" ? r.b : r.a),
        0,
      );
    }
    if (mine) record.games = list.map(evidence);
    records.push(record);
  }
  const ranked = records
    .filter((r) => r.played >= policy.minimum)
    .sort((a, b) => compare(a, b) || a.name.localeCompare(b.name));
  function assign(list, key) {
    list.forEach((r, k) => {
      r[key] = k && !compare(list[k - 1], r) ? list[k - 1][key] : k + 1;
    });
  }
  assign(ranked, "rank");
  assign(
    ranked.filter((r) => r.local),
    "cityRank",
  );
  return { ranked, placements: records.filter((r) => r.mine && !r.rank) };
}

function progress(history, goals) {
  const earned = [];
  const milestones = [
    ["Debut", "Complete a competition match", 1],
    ["First win", "Win a competition match", 1],
    ["Regular starter", "Play 5 competition matches", 5],
    ["Winning streak", "Win 3 in a row", 3],
    ["Ten wins", "Win 10 competition matches", 10],
    ["Champion", "Win a completed tournament final", 1],
    ...(goals ? [["On target", "Score a competition goal", 1]] : []),
  ];
  let played = 0,
    wins = 0,
    streak = 0,
    best = 0,
    champion = 0,
    scored = 0,
    points = 0;
  for (const row of history) {
    const credit = result(row);
    played++;
    points += credit.points;
    scored += row.goals || 0;
    if (credit.outcome === "Win") {
      wins++;
      streak++;
      if (row.final) champion++;
    } else streak = 0;
    best = Math.max(best, streak);
    const counts = [played, wins, played, best, wins, champion, scored];
    milestones.forEach(([, , goal], k) => {
      if (!earned[k] && counts[k] >= goal) earned[k] = evidence(row);
    });
  }
  const counts = [played, wins, played, best, wins, champion, scored];

  return {
    played,
    wins,
    points,
    best,
    awards: milestones.map(([name, description, goal], k) => ({
      name,
      description,
      goal,
      count: Math.min(goal, counts[k]),
      proof: earned[k],
    })),
  };
}
function eligible(rows, sport, identity, now) {
  const verified = [],
    pending = [];
  for (const groupRows of group(
    rows.filter((r) => r.sport === sport.id),
    (r) => r.game,
  ).values()) {
    const first = groupRows[0];
    const ready =
      first.verified &&
      +new Date(first.ends) <= now &&
      new Set(groupRows.map((r) => r.side)).size === 2;
    for (const [who, list] of group(groupRows, (r) => r.identity)) {
      const row = list[0];
      if (ready) verified.push(row);
      else if (who === identity) pending.push(evidence(row));
    }
  }

  const careers = new Map();
  for (const [id, list] of group(verified, (r) => r.identity)) {
    careers.set(
      id,
      career(
        list.map((r) => ({ ...r, outcome: result(r).outcome })),
        sport.records_goals,
        sport.name,
      ),
    );
  }
  return { careers, verified, pending };
}

export async function syncTiers({ all }, sportId, game = null) {
  // Serialize recalculations for this fixture's identities in consistent order.
  const identities = await all(
    `select i.id,i.player_tier,s.name,s.records_goals from sport_identities i join sports s on s.id=i.sport
 where i.sport=$1 and ($2::uuid is null or exists(select 1 from challenge_lineup l where l.game=$2 and l.identity_id=i.id))
 order by i.id for update of i`,
    sportId,
    game,
  );
  if (!identities.length) return;
  const sport = {
    id: sportId,
    name: identities[0].name,
    records_goals: identities[0].records_goals,
  };
  const { careers } = eligible(
    await all(rowsSQL, sportId),
    sport,
    null,
    Date.now(),
  );
  for (const i of identities) {
    const tier = careers.get(i.id)?.tier ?? "Beginner";
    if (tier === i.player_tier) continue;
    await all(
      "update sport_identities set player_tier=$1 where id=$2",
      tier,
      i.id,
    );
    if (levels.indexOf(tier) > levels.indexOf(i.player_tier)) {
      await all(
        `insert into notifications(player,identity_id,topic,message,event_key)
      select i.player,i.id,'Progress',s.name||' · Promoted to '||$2::text,'promotion:v1:'||i.id||':'||$2::text
      from sport_identities i join sports s on s.id=i.sport where i.id=$1
      on conflict(player,event_key) do nothing`,
        i.id,
        tier,
      );
    }
  }
}
export function projectRankings(rows, sport, identity, teams, now, home = "") {
  const cutoff = now - policy.days * 86400000;
  const clubs = new Set(teams.map((t) => t.id));
  const { verified, pending, careers } = eligible(rows, sport, identity, now);
  const { histories, reports } = analyze(
    verified.map((r) => ({
      ...r,
      display: shortName(r.name),
      outcome: result(r).outcome,
    })),
    sport.name,
    identity,
  );
  const people = [];
  for (const [id, entries] of group(verified, (r) => r.identity)) {
    const first = entries[0];
    if (!first.active) continue;
    people.push({
      name: shortName(first.name),
      local: first.playerLocal,
      mine: id === identity,
      history: histories.get(id),
      ...careers.get(id),
    });
  }
  const history = verified.filter((r) => r.identity === identity);
  const boards = [],
    teamHistory = [];
  for (const size of sport.side_sizes) {
    const matches = verified.filter((r) => r.size === size);
    const bySeason = group(matches, (r) => r.season);
    const make = (season, subset, teamOnly = false) => {
      // One club or doubles pair gets one result regardless of checked-in headcount.
      const sides = [];
      for (const groupRows of group(subset, (r) => r.game + r.side).values()) {
        const r = groupRows[0];
        if (!r.club && !r.partner) continue;
        const teamKey = r.club || [r.applicant, r.partner].sort().join("/");
        sides.push({ ...r, teamKey });
      }
      return {
        size,
        season,
        players: teamOnly ? undefined : board(subset, false, identity, clubs),
        teams: board(sides, true, identity, clubs),
      };
    };
    boards.push(
      make(
        null,
        matches.filter(
          (r) => +new Date(r.starts) >= cutoff && +new Date(r.starts) <= now,
        ),
      ),
    );
    if (size > 1)
      for (const days of [30, 0]) {
        const subset = days
          ? matches.filter((r) => +new Date(r.starts) >= now - days * 86400000)
          : matches;
        teamHistory.push({ size, days, teams: make(null, subset, true).teams });
      }
    for (const [season, list] of bySeason) boards.push(make(season, list));
  }
  return {
    career:
      careers.get(identity) ?? career([], sport.records_goals, sport.name),
    thresholds,
    reports,
    badges: badges(histories.get(identity) || [], sport.name),
    players: leaderboard(people, sport.records_goals),
    demo: !process.env.DATABASE_URL
      ? leaderboard(
          samples(sport.name).map((p, i) => ({
            ...p,
            local:
              home ===
              cityKey(
                ["Dubai", "Abu Dhabi", "Sharjah", "Dubai"][i] ??
                  "Ras Al Khaimah",
              ),
          })),
          sport.records_goals,
        )
      : [],
    policy,
    cutoff,
    now,
    boards,
    teamHistory,
    pending,
    progress: progress(history, sport.records_goals),
  };
}
function cityKey(city) {
  const key =
    city
      ?.trim()
      .toLowerCase()
      .replace(/[.\s-]+/g, "") || "";
  return key === "rak" ? "rasalkhaimah" : key;
}
export async function rankings({ one, all }, identity, teams, city) {
  const sport = await one(
    "select id,name,side_sizes,records_goals from sports where id=$1",
    identity.sport,
  );
  const home = cityKey(city);
  const rows = await all(rowsSQL, identity.sport);
  return projectRankings(
    rows.map(({ pair_cities, player_city, ...row }) => ({
      ...row,
      playerLocal: !!home && cityKey(player_city) === home,
      local:
        !!home &&
        (row.club ? [row.team_city] : pair_cities || []).some(
          (c) => cityKey(c) === home,
        ),
    })),
    sport,
    identity.id,
    teams,
    Date.now(),
    home,
  );
}
