import { cityKey } from "./city.mjs";
import { z } from "zod";
const id = z.uuid(),
  name = z.string().trim().min(2).max(60);
export const policies = {
  Football: {
    unit: "Goals",
    win: 3,
    draw: 1,
    ties: true,
    decider: "Penalty shootout",
  },
  Cricket: { unit: "Runs", win: 2, draw: 1, ties: true, decider: "Super over" },
  Basketball: {
    unit: "Points",
    win: 2,
    draw: 0,
    ties: false,
    decider: "Play overtime",
  },
  Tennis: {
    unit: "Sets",
    win: 1,
    draw: 0,
    ties: false,
    racket: true,
    decider: "Best of three sets",
  },
  Badminton: {
    unit: "Games",
    win: 1,
    draw: 0,
    ties: false,
    racket: true,
    decider: "Best of three games",
  },
};
export function validateResult(g, score, d, check) {
  const rules = g.rules ?? policies[g.sport];
  if (!rules) return;
  if (rules.racket)
    check(
      Math.max(score.a, score.b) === 2 && Math.min(score.a, score.b) < 2,
      "Enter a completed best of three result.",
    );
  if (score.a === score.b) {
    check(rules.ties, rules.decider + " required before publishing.");
    if (g.competition_kind === "Tournament") {
      check(
        ["A", "B"].includes(d.decider),
        rules.decider + " winner required.",
      );
      score.decider = d.decider;
      score.explanation = z
        .string()
        .trim()
        .min(2)
        .max(120)
        .parse(d.explanation);
    }
  }
}
import { seasonNews } from "./notifications.mjs";
const seasonsSQL = `select s.id,s.name,s.city,s.competition,s.first_day::text,s.last_day::text,s.rules,s.status,
 c.sport,c.kind,c.side_size,c.name title,t.name sport_name from seasons s join competitions c on c.id=s.competition join sports t on t.id=c.sport`;
const fixturesSQL = `select f.*,a.name home_name,b.name away_name,x.id proposal,x.starts,x.ends,x.venue,v.name venue_name,x.price,m.id game,
 case when exists(select 1 from result_appeals a where a.game=m.id and a.decision is null) then 'Under review' when f.away is null then 'Bye' when m.id is not null then m.status when x.status='Accepted' and x.starts<=now() then 'Expired' else coalesce(x.status,'Unscheduled') end status,
 r.a,r.b,r.decider,r.explanation from season_fixtures f join season_entries a on a.id=f.home left join season_entries b on b.id=f.away
 left join lateral (select * from challenges where fixture=f.id order by created_at desc limit 1) x on true
 left join venues v on v.id=x.venue left join matches m on m.challenge=x.id left join match_results r on r.game=m.id`;
function winner(f) {
  if (!f.away) return f.home;
  if (f.status !== "Completed") return null;
  return f.a === f.b
    ? f.decider === "A"
      ? f.home
      : f.decider === "B"
        ? f.away
        : null
    : f.a > f.b
      ? f.home
      : f.away;
}
function table(entries, fixtures, rules) {
  const rows = entries
    .filter((e) => e.status === "Approved")
    .map((e) => ({
      id: e.id,
      name: e.name,
      played: 0,
      w: 0,
      d: 0,
      l: 0,
      points: 0,
      diff: 0,
      scored: 0,
    }));
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const f of fixtures.filter((f) => f.status === "Completed")) {
    for (const [key, a, b] of [
      [f.home, f.a, f.b],
      [f.away, f.b, f.a],
    ]) {
      const row = byId.get(key);
      row.played++;
      row.diff += a - b;
      row.scored += a;
      if (a > b) {
        row.w++;
        row.points += rules.win;
      } else if (a === b) {
        row.d++;
        row.points += rules.draw;
      } else row.l++;
    }
  }
  const compare = (a, b) =>
    b.points - a.points || b.diff - a.diff || b.scored - a.scored;
  rows.sort(compare);
  rows.forEach(
    (r, k) =>
      (r.rank = k && !compare(rows[k - 1], r) ? rows[k - 1].rank : k + 1),
  );
  return rows;
}
export async function competitionState(all, me, i) {
  const admin = me.role === "admin";
  if (!admin && !i) return [];
  const seasons = await all(
    seasonsSQL +
      (admin ? "" : " where c.sport=$1") +
      " order by s.created_at desc",
    ...(admin ? [] : [i.sport]),
  );
  if (!seasons.length) return [];
  const ids = seasons.map((s) => s.id);
  const entries = await all(
    `select e.id,e.season,e.name,e.club,e.status,coalesce(e.partner=$2,false) partner_invite,
 (e.club is null and (e.applicant=$2 or coalesce(e.partner=$2,false)) or exists(select 1 from club_members m where m.club=e.club and m.identity_id=$2 and m.role='Captain' and m.left_at is null)) mine
 from season_entries e where e.season=any($1::uuid[]) order by e.created_at`,
    ids,
    i?.id || null,
  );
  const fixtures = await all(
    fixturesSQL + " where f.season=any($1::uuid[]) order by f.round_no,f.slot",
    ids,
  );
  for (const s of seasons) {
    s.local = cityKey(me.city) === cityKey(s.city);
    s.entries = entries.filter(
      (e) => e.season === s.id && (admin || e.mine || e.status === "Approved"),
    );
    s.fixtures = fixtures.filter((f) => f.season === s.id);
    if (s.kind === "League") s.table = table(s.entries, s.fixtures, s.rules);
    else {
      const last = s.fixtures.at(-1);
      if (
        last &&
        !s.fixtures.some((f) => f.status === "Under review") &&
        s.fixtures.filter((f) => f.round_no === last.round_no).length === 1
      )
        s.champion = s.entries.find((e) => e.id === winner(last))?.name;
    }
  }
  return seasons;
}
async function draw(save, s, entries, round = 1) {
  const pool = [...entries];
  if (s.kind === "League") {
    if (pool.length % 2) pool.push(null);
    for (let r = 1; r < pool.length; r++) {
      for (let k = 0; k < pool.length / 2; k++) {
        const home = pool[k],
          away = pool[pool.length - 1 - k];
        if (home && away)
          await save("season_fixtures", {
            season: s.id,
            round_no: r,
            slot: k + 1,
            home,
            away,
          });
      }
      pool.splice(1, 0, pool.pop());
    }
  } else {
    const slots = 2 ** (Math.ceil(Math.log2(pool.length)) - 1);
    for (let k = 0; k < slots; k++)
      await save("season_fixtures", {
        season: s.id,
        round_no: round,
        slot: k + 1,
        home: pool[k],
        away: pool[2 * slots - 1 - k] || null,
      });
  }
}
async function notify(all, identities, message) {
  await all(
    "insert into notifications(player,identity_id,message,topic) select player,id,$2,'Competitions' from sport_identities where id=any($1::uuid[])",
    identities,
    message,
  );
}
export async function competitionAction(
  { one, all, save, audit, check },
  me,
  i,
  action,
  d,
) {
  const admin = me.role === "admin";
  if (action === "competition.create") {
    check(admin);
    const sport = await one(
      "select * from sports where id=$1 and active",
      id.parse(d.sport),
    );
    const side_size = z.coerce.number().int().parse(d.size);
    check(
      sport && sport.side_sizes.includes(side_size) && policies[sport.name],
      "Choose a supported sport and format.",
    );
    const kind = z.enum(["League", "Tournament"]).parse(d.kind);
    const title = name.parse(d.title);
    let comp = await one(
      "select * from competitions where sport=$1 and name=$2",
      sport.id,
      title,
    );
    if (!comp)
      comp = await save("competitions", {
        sport: sport.id,
        name: title,
        kind,
        side_size,
      });
    check(
      comp.kind === kind && comp.side_size === side_size,
      "Use the existing competition format or a new competition name.",
    );
    const first_day = z.iso.date().parse(d.first_day),
      last_day = z.iso.date().parse(d.last_day);
    check(
      last_day >= first_day &&
        last_day >= new Date(Date.now() + 14400000).toISOString().slice(0, 10),
      "Check the season dates.",
    );
    const season = await save("seasons", {
      competition: comp.id,
      city: z
        .string()
        .trim()
        .min(1)
        .max(160)
        .default("Ras Al Khaimah")
        .parse(d.city),
      name: name.parse(d.name),
      first_day,
      last_day,
      rules: JSON.stringify({ ...policies[sport.name], version: 1 }),
    });
    await audit({ season: season.id });
    return { id: season.id };
  }
  const s = await one(
    seasonsSQL + " where s.id=$1 for update of s",
    id.parse(d.season),
  );
  check(s && (admin || i?.sport === s.sport), "Choose a season in your sport.");
  const entries = await all(
    "select * from season_entries where season=$1 order by created_at",
    s.id,
  );
  const approved = entries.filter((e) => e.status === "Approved");
  const captain = async (club) =>
    await one(
      "select i.id from club_members m join sport_identities i on i.id=m.identity_id join profiles p on p.id=i.player where m.club=$1 and m.role='Captain' and m.left_at is null and i.sport=$2 and p.active and p.role='player' for update of m",
      club,
      s.sport,
    );
  const label = s.title + " · " + s.name;
  const log = { season: s.id };
  if (action === "competition.cancel") {
    check(admin && s.status === "Registration");
    await save("seasons", { status: "Cancelled" }, s.id);
  } else if (s.status === "Registration") {
    check(
      s.last_day >= new Date(Date.now() + 14400000).toISOString().slice(0, 10),
      "Registration has closed.",
    );
    if (action === "competition.enter") {
      check(i);
      const entry = {
        season: s.id,
        applicant: i.id,
        status: "Pending",
        name: me.name,
      };
      if (!s.rules.racket) {
        const club = await one(
          "select id,name from clubs where id=$1 and sport=$2",
          id.parse(d.club),
          s.sport,
        );
        check(
          club && (await captain(club.id))?.id === i.id,
          "Only the current captain can enter this team.",
        );
        entry.club = club.id;
        entry.name = club.name;
      } else {
        check(
          !entries.some(
            (e) =>
              ["Pending", "Approved", "Invited"].includes(e.status) &&
              [e.applicant, e.partner].includes(i.id),
          ),
          "Already entered or invited.",
        );
        if (s.side_size === 2) {
          const partner = await one(
            "select i.id,p.name from sport_identities i join profiles p on p.id=i.player where i.sport=$1 and i.player_code=$2 and p.active and p.role='player'",
            s.sport,
            z.string().trim().toUpperCase().parse(d.code),
          );
          check(
            partner &&
              partner.id !== i.id &&
              !entries.some(
                (e) =>
                  ["Approved", "Pending"].includes(e.status) &&
                  [e.applicant, e.partner].includes(partner.id),
              ),
            "Choose another eligible partner in your sport.",
          );
          entry.partner = partner.id;
          entry.status = "Invited";
          entry.name += " / " + partner.name;
          await notify(all, [partner.id], label + " · Doubles invitation");
        }
      }
      log.entry = (await save("season_entries", entry)).id;
    } else if (action === "competition.decide") {
      const e = entries.find((e) => e.id === d.entry);
      check(e);
      const status = z
        .enum(["Approved", "Pending", "Declined", "Withdrawn"])
        .parse(d.status);
      if (admin)
        check(
          e.status === "Pending" && ["Approved", "Declined"].includes(status),
        );
      else if (status === "Withdrawn")
        check(
          (e.club
            ? (await captain(e.club))?.id === i.id
            : [e.applicant, e.partner].includes(i.id)) &&
            ["Invited", "Pending", "Approved"].includes(e.status),
        );
      else
        check(
          e.partner === i.id &&
            e.status === "Invited" &&
            ["Pending", "Declined"].includes(status),
        );
      if (status === "Pending") {
        check(
          !entries.some(
            (x) =>
              ["Pending", "Approved"].includes(x.status) &&
              [x.applicant, x.partner].includes(i.id),
          ),
          "Already entered.",
        );
        await all(
          "update season_entries set status='Declined' where season=$1 and partner=$2 and status='Invited' and id<>$3",
          s.id,
          i.id,
          e.id,
        );
      }
      await save("season_entries", { status }, e.id);
      await notify(
        all,
        [e.applicant, e.partner].filter(Boolean),
        label + " · " + status,
      );
      Object.assign(log, { entry: e.id, status });
    } else {
      check(admin && action === "competition.start");
      check(
        approved.length >= 2 && approved.length <= 32,
        "Approve 2 to 32 entries.",
      );
      check(
        !entries.some((e) => e.status === "Pending"),
        "Review pending entries first.",
      );
      await all(
        "update season_entries set status='Declined' where season=$1 and status='Invited'",
        s.id,
      );
      await draw(
        save,
        s,
        approved.map((e) => e.id),
      );
      await save("seasons", { status: "Active" }, s.id);
      await seasonNews(all, s.id, label + " · Fixtures published");
    }
  } else {
    check(admin && s.status === "Active");
    const fixtures = await all(
      fixturesSQL + " where f.season=$1 order by f.round_no,f.slot",
      s.id,
    );
    if (action === "competition.advance") {
      const round = fixtures.at(-1)?.round_no;
      const last = fixtures.filter((f) => f.round_no === round);
      check(
        fixtures.length &&
          fixtures.every((f) =>
            s.kind === "League" ? f.status === "Completed" : winner(f),
          ),
        "Resolve every fixture before advancing.",
      );
      if (s.kind === "League" || last.length === 1)
        await save("seasons", { status: "Completed" }, s.id);
      else await draw(save, s, last.map(winner), round + 1);
      await seasonNews(
        all,
        s.id,
        label +
          (s.kind === "League" || last.length === 1
            ? " · Final standings published"
            : " · Next round drawn"),
      );
    } else {
      check(action === "competition.assign");
      const f = fixtures.find((f) => f.id === d.fixture);
      check(
        f &&
          ["Unscheduled", "Cancelled", "Rejected", "Expired"].includes(
            f.status,
          ),
        "Fixture already assigned.",
      );
      const starts = z.coerce.date().parse(d.starts),
        ends = new Date(
          +starts +
            60000 * z.coerce.number().int().min(15).max(360).parse(d.duration),
        );
      const local = (x) => new Date(+x + 14400000).toISOString().slice(0, 10);
      check(
        starts > Date.now() &&
          local(starts) >= s.first_day &&
          local(ends) <= s.last_day,
        "Schedule inside the season.",
      );
      const venue = id.parse(d.venue);
      check(
        await one(
          "select f.id from facilities f join venues v on v.id=f.venue where f.venue=$1 and f.sport=$2 and f.active and v.active and f.capacity>=$3",
          venue,
          s.sport,
          2 * s.side_size,
        ),
        "Select a compatible venue.",
      );
      const a = approved.find((e) => e.id === f.home),
        b = approved.find((e) => e.id === f.away);
      const proposer = a.club ? (await captain(a.club))?.id : a.applicant,
        responder = b.club ? (await captain(b.club))?.id : b.applicant;
      check(
        proposer && responder && proposer !== responder,
        "Distinct eligible entrants are required.",
      );
      const request = await save("challenges", {
        fixture: f.id,
        classification: "Competitive",
        host: a.club,
        guest: b.club,
        host_name: a.name,
        guest_name: b.name,
        proposer,
        responder,
        status: "Accepted",
        starts,
        ends,
        venue,
        sport: s.sport,
        side_size: s.side_size,
        price: z.coerce
          .number()
          .min(0)
          .max(999999)
          .multipleOf(0.01)
          .parse(d.price),
      });
      log.fixture = f.id;
      log.proposal = request.id;
      await notify(
        all,
        [proposer, responder],
        label + " · Fixture sent to venue",
      );
    }
  }
  await audit(log);
  return {};
}
